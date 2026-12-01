"""D-070：AI 反問(TC-CLR-02、03)。"""
from ai.claude_client import AiPlanResponse
from tests.integration.conftest import good_output

QUESTION = "請問您今天要看哪一科？"


def _clarify(pi):
    return AiPlanResponse({"next_station_id": "", "route_node_ids": [], "explanation": QUESTION,
                           "walk_minutes_estimate": None, "total_minutes_estimate": None,
                           "out_of_scope": False, "suggest_help": False}, "end_turn")


def test_tc_clr_02_ai_asks_question(make_env, mock_ids):
    env = make_env([_clarify])
    h = env.patient("吳俊宏", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天要看診"}).get_json()
    assert r["status"] == "need_clarification" and r["message"] == QUESTION and r["suggestions"]
    assert env.client.get("/api/me", headers=h).get_json()["itinerary"] == []
    assert env.client.get(f"/api/visits/{vid}/current-plan", headers=h).get_json()["status"] == "none"


def test_tc_clr_03_followup_is_merged(make_env, mock_ids):
    seen = []

    def second(pi):
        seen.append(pi.today_text)
        return good_output(pi)

    env = make_env([_clarify, second])
    h = env.patient("吳俊宏", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天要看診"})
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我要看內科"}).get_json()
    assert r["status"] == "published"
    assert "我今天要看診" in seen[0] and "我要看內科" in seen[0]
