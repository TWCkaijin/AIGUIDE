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


def _visit(env, mock_ids, name="吳俊宏"):
    h = env.patient(name, mock_ids)
    return h, env.client.post("/api/visits", headers=h).get_json()["visit_id"]


def test_tc_clr_05_no_clarify_for_clear_purpose(make_env, mock_ids):
    env = make_env([_clarify, good_output])
    h, vid = _visit(env, mock_ids)
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我要開診斷證明"}).get_json()
    assert r["status"] == "published" and len(env.planner.calls) == 2


def test_tc_clr_06_question_included_and_no_repeat(make_env, mock_ids):
    seen = []

    def second(pi):
        seen.append(pi.today_text)
        return good_output(pi)

    env = make_env([_clarify, second])
    h, vid = _visit(env, mock_ids)
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天要看診"})
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天要看診"})
    assert QUESTION in seen[0]
    assert seen[0].count("我今天要看診") == 1


def test_tc_clr_07_suggestions_exclude_said(make_env, mock_ids):
    env = make_env([_clarify])
    h, vid = _visit(env, mock_ids)
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天要看診"}).get_json()
    assert r["status"] == "need_clarification" and "我今天要看診" not in r["suggestions"] and r["suggestions"]


def test_tc_new_01_reset_archives_and_clears(make_env, mock_ids):
    env = make_env()
    h, vid = _visit(env, mock_ids, "林曉安")
    first = env.client.post(f"/api/visits/{vid}/plan", headers=h,
                            json={"text": "抽血", "start_node": "N1_REGISTRATION"}).get_json()
    assert first["status"] == "published"
    old = env.store.get("visits", vid)
    r = env.client.post(f"/api/visits/{vid}/reset", headers=h)
    assert r.status_code == 200
    archived = [d for d in env.store.list("visit_archive") if d.get("visit_id") == vid]
    assert archived and archived[0]["today_text"] == old["today_text"]
    new = env.store.get("visits", vid)
    assert new["today_text"] is None and not new["confirmed"] and new["last_plan"] is None and new["log"] == []
    assert new["orders"] == old["orders"]
    assert env.client.get(f"/api/visits/{vid}/current-plan", headers=h).get_json()["status"] == "none"
    assert env.client.get("/api/me", headers=h).get_json()["itinerary"] == []


def test_tc_new_01_reset_only_own_visit(make_env, mock_ids):
    env = make_env()
    _, vid = _visit(env, mock_ids, "林曉安")
    other = env.patient("吳俊宏", mock_ids)
    assert env.client.post(f"/api/visits/{vid}/reset", headers=other).status_code == 403
