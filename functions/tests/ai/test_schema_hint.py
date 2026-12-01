"""TC-AICALL-10(D-047)：輸出格式的 explanation 欄位要告訴 AI「只能提到下一站與路線經過的地點」。"""
from ai.claude_client import PLAN_OUTPUT_SCHEMA


def test_tc_aicall_10_explanation_has_scope_hint():
    desc = PLAN_OUTPUT_SCHEMA["properties"]["explanation"].get("description", "")
    assert "下一站" in desc and "路線" in desc and "其他" in desc


def test_tc_aicall_10_schema_otherwise_unchanged():
    assert PLAN_OUTPUT_SCHEMA["additionalProperties"] is False
    assert PLAN_OUTPUT_SCHEMA["properties"]["explanation"]["type"] == "string"
    assert set(PLAN_OUTPUT_SCHEMA["required"]) == set(PLAN_OUTPUT_SCHEMA["properties"])
