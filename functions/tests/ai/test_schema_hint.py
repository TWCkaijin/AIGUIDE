"""TC-AICALL-10(D-047)：輸出格式的 explanation 欄位要告訴 AI「只能提到下一站與路線經過的地點」。"""
from ai.claude_client import PLAN_OUTPUT_SCHEMA


def test_tc_aicall_10_explanation_has_scope_hint():
    desc = PLAN_OUTPUT_SCHEMA["properties"]["explanation"].get("description", "")
    assert "下一站" in desc and "路線" in desc and "其他" in desc


def test_tc_aicall_10_schema_otherwise_unchanged():
    assert PLAN_OUTPUT_SCHEMA["additionalProperties"] is False
    assert PLAN_OUTPUT_SCHEMA["properties"]["explanation"]["type"] == "string"
    assert set(PLAN_OUTPUT_SCHEMA["required"]) == set(PLAN_OUTPUT_SCHEMA["properties"])


def _desc(field):
    p = PLAN_OUTPUT_SCHEMA["properties"][field]
    return p.get("description", "")


def test_tc_aicall_11_time_hints():
    """D-048：說明不寫時間；時間欄位寫明單位與路段長度的意思；不得規定步行速度。"""
    import re

    ex = _desc("explanation")
    assert "時間" in ex and "分鐘" in ex and "walk_minutes_estimate" in ex
    for f in ("walk_minutes_estimate", "total_minutes_estimate"):
        d = _desc(f)
        assert "分鐘" in d and "不是公尺" in d
    walk = _desc("walk_minutes_estimate")
    assert "edges" in walk and "公尺" in walk
    assert not re.search(r"每分鐘|公尺/分|m/min|\d+\s*公尺\s*[/每]", walk + _desc("total_minutes_estimate"))


def test_tc_aicall_12_edges_still_sent_with_length():
    """D-048：路段長度確實有送給 AI(欄位順序不變)。"""
    import json
    from rules.plan_pipeline import PlanInput

    inp = PlanInput(patient={}, today_text="x", candidates=("A",), current_node="N1",
                    floor_map={"nodes": {"N1": "甲"}, "edges": [["N1", "N2", 20, True, True]]})
    edge = json.loads(inp.to_json())["floor_map"]["edges"][0]
    assert edge == ["N1", "N2", 20, True, True]


def test_tc_clr_04_next_station_description():
    props = PLAN_OUTPUT_SCHEMA["properties"]
    desc = props["next_station_id"].get("description", "")
    assert "candidates" in desc and "醫囑" in desc and "空字串" in desc
    assert set(props) == {"next_station_id", "route_node_ids", "explanation", "walk_minutes_estimate",
                          "total_minutes_estimate", "out_of_scope", "suggest_help"}


def test_tc_morgue_05_out_of_scope_description():
    props = PLAN_OUTPUT_SCHEMA["properties"]
    desc = props["out_of_scope"].get("description", "")
    assert "院內某個地點" in desc and "candidates" in desc
    assert len(props) == 7


def test_tc_clr_05_description_no_clarify_when_purpose_clear():
    desc = PLAN_OUTPUT_SCHEMA["properties"]["next_station_id"]["description"]
    assert "不要反問" in desc and "診斷證明" in desc
