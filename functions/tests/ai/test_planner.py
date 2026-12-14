"""A-PLAN：Claude API 呼叫(TC-AICALL-01～08、TC-TIME-01／02／04、TC-SCOPE-01／03、TC-HELP-05；D-044)。

以假的 SDK 回應測試，不連網。
"""
import json
import os
from types import SimpleNamespace

import anthropic
import httpx
import pytest

from ai.claude_client import (
    MODEL_ID, PLAN_OUTPUT_SCHEMA, AiPlanResponse, AiTimeout, AiUnavailable, ClaudePlannerClient,
)
from rules.help_alert import help_prompt
from rules.output_guard import PLAN_FIELDS, GuardContext
from rules.plan_pipeline import CheckVerdict, PipelineSettings, PlanInput, run_plan

REQ = httpx.Request("POST", "https://api.anthropic.com/v1/messages")


def good(**over):
    out = {"next_station_id": "ST_A", "route_node_ids": ["N1", "N2"], "explanation": "請前往下一站。",
           "walk_minutes_estimate": 3, "total_minutes_estimate": 20, "out_of_scope": False,
           "suggest_help": False}
    out.update(over)
    return out


def reply(data, stop_reason="end_turn", text=None):
    body = json.dumps(data, ensure_ascii=False) if text is None else text
    return SimpleNamespace(content=[SimpleNamespace(type="text", text=body)], stop_reason=stop_reason,
                           stop_details=None)


class FakeSdk:
    def __init__(self, *results):
        self._results = list(results)
        self.calls = []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        r = self._results.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


def make_input():
    return PlanInput(patient={"name": "林曉安", "age": 34, "sex": "女", "orders": [], "accessibility_need": False},
                     today_text="抽血", candidates=("ST_A",), current_node="N1",
                     floor_map={"nodes": {"N1": "起點", "N2": "抽血站"}, "edges": []})


CTX = GuardContext(candidates=frozenset({"ST_A"}), current_node="N1", station_nodes={"ST_A": "N2"},
                   node_names={"N1": "起點", "N2": "抽血站"})
OK_CHECK = lambda out: CheckVerdict(True)  # noqa: E731


def client_for(sdk):
    return ClaudePlannerClient("test-key", system_prompt="SYS", sdk_client=sdk)


def run(sdk, **settings):
    return run_plan(make_input(), client=client_for(sdk), guard_ctx=CTX, settings=PipelineSettings(**settings),
                    rule_checker=OK_CHECK, agent_checker=None, desk_fallback=lambda kind: kind)


def test_tc_aicall_01_request_shape():
    sdk = FakeSdk(reply(good()))
    client_for(sdk).plan(make_input(), timeout_seconds=30, max_tokens=16000)
    kw = sdk.calls[0]
    assert kw["model"] == MODEL_ID == "claude-sonnet-5-5"  # D-084
    assert kw["max_tokens"] == 16000 and kw["timeout"] == 30 and kw["system"] == "SYS"
    fmt = kw["output_config"]["format"]
    assert fmt["type"] == "json_schema" and fmt["schema"] is PLAN_OUTPUT_SCHEMA
    assert set(PLAN_OUTPUT_SCHEMA["properties"]) == set(PLAN_FIELDS) == set(PLAN_OUTPUT_SCHEMA["required"])
    assert PLAN_OUTPUT_SCHEMA["additionalProperties"] is False
    for banned in ("temperature", "top_p", "top_k", "tools", "tool_choice", "thinking"):
        assert banned not in kw
    assert json.loads(kw["messages"][0]["content"])["today_text"] == "抽血"


def test_sdk_does_not_retry_by_itself(monkeypatch):
    seen = {}

    class Spy:
        def __init__(self, **kw):
            seen.update(kw)
            self.messages = SimpleNamespace(create=lambda **k: reply(good()))
    monkeypatch.setattr(anthropic, "Anthropic", Spy)
    ClaudePlannerClient("test-key", system_prompt="SYS").plan(make_input(), timeout_seconds=30, max_tokens=10)
    assert seen["api_key"] == "test-key" and seen["max_retries"] == 0


def test_tc_aicall_02_and_time_01_02_estimates_preserved():
    resp = client_for(FakeSdk(reply(good(total_minutes_estimate=None)))).plan(
        make_input(), timeout_seconds=30, max_tokens=10)
    assert resp.stop_reason == "end_turn"
    assert resp.data["walk_minutes_estimate"] == 3 and resp.data["total_minutes_estimate"] is None


def test_tc_time_04_zero_or_negative_estimates_not_retried():
    for walk in (0, -3):
        sdk = FakeSdk(reply(good(walk_minutes_estimate=walk)))
        result = run(sdk)
        assert result.status == "published" and len(sdk.calls) == 1


def test_tc_aicall_03_truncated_is_retried():
    sdk = FakeSdk(reply(None, stop_reason="max_tokens", text='{"next_station_id": "ST'), reply(good()))
    result = run(sdk)
    assert result.status == "published" and len(sdk.calls) == 2
    assert result.attempts[0]["outcome"] == "rejected"


def test_tc_aicall_04_invalid_json_is_retried():
    sdk = FakeSdk(reply(None, text="這不是 JSON"), reply(good()))
    result = run(sdk)
    assert result.status == "published" and len(sdk.calls) == 2
    assert "format.invalid_json" in result.attempts[0]["errors"]


def test_tc_aicall_05_refusal_goes_straight_to_desk():
    sdk = FakeSdk(SimpleNamespace(content=[], stop_reason="refusal", stop_details=None))
    result = run(sdk)
    assert result.status == "fallback" and result.fallback == "ai_unavailable" and len(sdk.calls) == 1


def test_tc_aicall_06_timeout_counts_as_retry():
    sdk = FakeSdk(anthropic.APITimeoutError(request=REQ), reply(good()))
    result = run(sdk)
    assert result.status == "published" and len(sdk.calls) == 2
    assert result.attempts[0]["outcome"] == "timeout"
    with pytest.raises(AiTimeout):
        client_for(FakeSdk(anthropic.APITimeoutError(request=REQ))).plan(
            make_input(), timeout_seconds=1, max_tokens=10)


@pytest.mark.parametrize("exc", [
    anthropic.APIConnectionError(request=REQ),
    anthropic.AuthenticationError("bad key", response=httpx.Response(401, request=REQ), body=None),
    anthropic.RateLimitError("slow down", response=httpx.Response(429, request=REQ), body=None),
    anthropic.InternalServerError("oops", response=httpx.Response(500, request=REQ), body=None),
])
def test_tc_aicall_07_unavailable_goes_straight_to_desk(exc):
    sdk = FakeSdk(exc)
    with pytest.raises(AiUnavailable):
        client_for(sdk).plan(make_input(), timeout_seconds=30, max_tokens=10)
    sdk = FakeSdk(exc)
    result = run(sdk)
    assert result.status == "fallback" and result.fallback == "ai_unavailable" and len(sdk.calls) == 1


def test_tc_scope_01_and_03_out_of_scope_wins():
    for extra in ({}, {"next_station_id": "ST_A", "route_node_ids": ["N1", "N2"]}):
        sdk = FakeSdk(reply(good(out_of_scope=True, explanation="", **extra)))
        result = run(sdk)
        assert result.status == "out_of_scope" and len(sdk.calls) == 1


def test_tc_help_05_suggest_help_only_shows_button():
    assert help_prompt(good(suggest_help=True)) == {"show_button": True}
    assert help_prompt(good()) == {"show_button": False}


@pytest.mark.skipif(not os.environ.get("ANTHROPIC_API_KEY"), reason="未設定 ANTHROPIC_API_KEY，略過真實呼叫")
def test_tc_aicall_08_real_api_smoke():
    prompt = (os.path.dirname(__file__) + "/../../prompts/planner.system.md")
    client = ClaudePlannerClient.from_env(system_prompt=open(prompt, encoding="utf-8").read())
    resp = client.plan(make_input(), timeout_seconds=30, max_tokens=4000)
    assert isinstance(resp, AiPlanResponse) and resp.stop_reason in ("end_turn", "max_tokens", "refusal")
