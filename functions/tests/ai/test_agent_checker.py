"""A-CHECK 專用 Agent 檢查者(TC-CHK-02～04、TC-AGENT-01～03；D-008、D-039、D-044)。"""
import json
from types import SimpleNamespace

import anthropic
import httpx
import pytest

from ai.agent_checker import CHECK_OUTPUT_SCHEMA, make_agent_checker
from rules.output_guard import GuardContext
from rules.plan_pipeline import CheckUnavailable, CheckVerdict, PipelineSettings, PlanInput, run_plan
from tests.ai.test_planner import FakeSdk, REQ, good, make_input, reply
from ai.fake_client import FakePlannerClient

FLOW = {"steps": [{"id": "S_BILL", "station": "ST_BILLING", "requires": [], "when": "always"},
                  {"id": "S_MED", "station": "ST_PHARMACY", "requires": ["S_BILL"], "when": "always"}]}


def checker(sdk, **kw):
    return make_agent_checker(sdk, system_prompt="CHK", flow=FLOW, orders=["EXAM_BLOOD"], completed=["S_BILL"],
                              timeout_seconds=30, max_tokens=2000, **kw)


def test_tc_agent_01_pass_and_fail():
    ok = checker(FakeSdk(reply({"ok": True, "reason": ""})))(good())
    assert ok == CheckVerdict(True, "")
    bad = checker(FakeSdk(reply({"ok": False, "reason": "領藥依賴批價"})))(good())
    assert bad.ok is False and "領藥" in bad.reason


def test_tc_agent_02_request_content():
    sdk = FakeSdk(reply({"ok": True, "reason": ""}))
    checker(sdk)(good())
    kw = sdk.calls[0]
    assert kw["system"] == "CHK" and kw["output_config"]["format"]["schema"] is CHECK_OUTPUT_SCHEMA
    body = json.loads(kw["messages"][0]["content"])
    assert body["output"]["next_station_id"] == "ST_A" and body["flow"] == FLOW
    assert body["orders"] == ["EXAM_BLOOD"] and body["completed"] == ["S_BILL"]
    assert "林曉安" not in kw["messages"][0]["content"]
    for banned in ("temperature", "top_p", "top_k", "tools"):
        assert banned not in kw


@pytest.mark.parametrize("result", [
    reply(None, text="不是 JSON"),
    reply({"ok": "yes"}),
    reply({"reason": "缺 ok"}),
    reply(None, stop_reason="max_tokens", text='{"ok": tr'),
    SimpleNamespace(content=[], stop_reason="refusal", stop_details=None),
    anthropic.APITimeoutError(request=REQ),
    anthropic.APIConnectionError(request=REQ),
    anthropic.RateLimitError("x", response=httpx.Response(429, request=REQ), body=None),
])
def test_tc_agent_03_unreadable_is_unavailable(result):
    with pytest.raises(CheckUnavailable):
        checker(FakeSdk(result))(good())


CTX = GuardContext(candidates=frozenset({"ST_A"}), current_node="N1", station_nodes={"ST_A": "N2"},
                   node_names={"N1": "起點", "N2": "抽血站"})


def pipeline(agent_sdk, mode, rules_ok=True, planner_steps=None):
    planner = FakePlannerClient(planner_steps or [lambda pi: SimpleNamespace(data=good(), stop_reason="end_turn")])
    return run_plan(make_input(), client=planner, guard_ctx=CTX,
                    settings=PipelineSettings(checker_mode=mode, retry_limit=0),
                    rule_checker=lambda out: CheckVerdict(rules_ok, "" if rules_ok else "rules"),
                    agent_checker=checker(agent_sdk), desk_fallback=lambda kind: kind)


def test_tc_chk_02_both_mode_agent_rejects():
    sdk = FakeSdk(reply({"ok": False, "reason": "不通過"}))
    result = pipeline(sdk, "both")
    assert result.status == "fallback" and result.attempts[0]["failed_by"] == "agent"


def test_tc_chk_03_rules_fail_agent_not_called():
    sdk = FakeSdk()
    result = pipeline(sdk, "both", rules_ok=False)
    assert sdk.calls == [] and result.attempts[0]["failed_by"] == "rules"


def test_tc_chk_04_agent_timeout_not_published():
    sdk = FakeSdk(anthropic.APITimeoutError(request=REQ))
    result = pipeline(sdk, "agent")
    assert result.status == "fallback" and result.attempts[0]["failed_by"] == "agent_unavailable"
