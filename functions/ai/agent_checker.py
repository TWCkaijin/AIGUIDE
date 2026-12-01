"""A-CHECK：專用 Agent 檢查者(AC-03.5、AC-03.6；D-008、D-039、D-044)。

只比對規劃輸出是否違反流程依賴；收到規劃輸出、流程依賴表、醫囑代碼與已完成步驟，
不含病人姓名等資料。逾時或回應無法解讀，視為「拿不到檢查結果」(CheckUnavailable)。
"""
from __future__ import annotations

import json
from collections.abc import Callable, Collection, Iterable

from ai.claude_client import AiError, call_model, make_request
from rules.plan_pipeline import CheckUnavailable, CheckVerdict

CHECK_OUTPUT_SCHEMA: dict = {
    "type": "object",
    "properties": {"ok": {"type": "boolean"}, "reason": {"type": "string"}},
    "required": ["ok", "reason"],
    "additionalProperties": False,
}


def make_agent_checker(sdk, *, system_prompt: str, flow: dict | None, orders: Iterable[str],
                       completed: Collection[str], timeout_seconds: float = 30,
                       max_tokens: int = 2000, model: str | None = None,
                       effort: str | None = None) -> Callable[[dict], CheckVerdict]:
    orders, completed = list(orders), sorted(completed)

    def check(output: dict) -> CheckVerdict:
        content = json.dumps({"output": output, "flow": flow, "orders": orders, "completed": completed},
                             ensure_ascii=False, sort_keys=True)
        request = make_request(system_prompt=system_prompt, content=content, schema=CHECK_OUTPUT_SCHEMA,
                               max_tokens=max_tokens, timeout_seconds=timeout_seconds, model=model, effort=effort)
        try:
            text, stop_reason = call_model(sdk, request)
        except AiError as e:
            raise CheckUnavailable(str(e)) from e
        if stop_reason in ("refusal", "max_tokens") or text is None:
            raise CheckUnavailable(f"檢查者沒有給出結果：{stop_reason}")
        try:
            data = json.loads(text)
        except json.JSONDecodeError as e:
            raise CheckUnavailable("檢查者回應不是合法 JSON") from e
        if not isinstance(data, dict) or not isinstance(data.get("ok"), bool):
            raise CheckUnavailable("檢查者回應缺少 ok 欄位")
        return CheckVerdict(data["ok"], str(data.get("reason", "")))

    return check
