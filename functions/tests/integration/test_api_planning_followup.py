"""D-070：反問及後續規劃在病人端、服務台與備援流程中的狀態。"""
from ai.claude_client import AiPlanResponse
from tests.integration.conftest import good_output


def question(text):
    return AiPlanResponse({"next_station_id": "", "route_node_ids": [], "explanation": text,
                           "walk_minutes_estimate": None, "total_minutes_estimate": None,
                           "out_of_scope": False, "suggest_help": False}, "end_turn")


def test_tc_clr_01_invalid_questions_rejected(make_env, mock_ids):
    uid = mock_ids["吳俊宏"]
    env = make_env([question("  "), question(f"{uid} 想辦什麼事？"), question("請問是要前往抽血站嗎？"),
                    question("您想辦什麼事？")])
    h = env.patient("吳俊宏", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    body = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天要看診"}).get_json()
    attempts = env.store.get("ai_plans", body["plan_id"])["attempts"]
    assert attempts[0]["errors"] == ["must.clarify_question_empty"]
    assert attempts[1]["errors"] == ["not.forbidden_string"]
    assert attempts[2]["errors"] == ["not.station_name_outside_route:抽血站"]
    assert body["status"] == "need_clarification"


def test_tc_clr_03_proxy_followup_after_reload(make_env, mock_ids):
    seen = []

    def reply(plan_input):
        seen.append(plan_input.today_text)
        return good_output(plan_input)

    env = make_env([question("您要看哪一科？"), reply])
    patient = env.patient("吳俊宏", mock_ids)
    desk = env.staff("E30619")
    vid = env.client.post("/api/visits", headers=patient).get_json()["visit_id"]
    url = f"/api/visits/{vid}/proxy-plan"
    result = env.client.post(url, headers=desk, json={"text": "我今天要看診"}).get_json()
    assert result["status"] == "need_clarification" and result["patient_name"] == "吳俊宏"
    assert env.store.get("ai_plans", result["plan_id"])["status"] == result["status"]
    assert env.store.get("guide_sessions", f"GS-{vid}") is None
    visit = env.store.get("visits", vid)
    assert visit["clarifying"] and not visit["confirmed"]
    assert visit["last_station"] is None and visit["last_plan"] is None

    env.client.application.config["STATE_GETTER"]().visits.clear()
    followup = env.client.post(url, headers=desk, json={"text": "您好，是內科"}).get_json()
    assert followup["status"] == "published"
    assert seen == ["我今天要看診\n（AI 剛才問：您要看哪一科？）\n您好，是內科"]  # D-075
    assert not env.store.get("visits", vid)["clarifying"]


def test_tc_clr_04_recover_after_registration_plan_rejected(make_env, mock_ids):
    def early_blood_draw(plan_input):
        assert plan_input.candidates == ("ST_CLINIC",)
        output = good_output(plan_input)
        output.data["next_station_id"] = "ST_BLOOD_DRAW"
        return output

    env = make_env([good_output, *([early_blood_draw] * 4), good_output])
    h = env.patient("吳俊宏", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    base = f"/api/visits/{vid}"
    first = env.client.post(f"{base}/plan", headers=h, json={"text": "我今天要看診"}).get_json()
    assert first["next_station"]["id"] == "ST_REGISTRATION"
    fallback = env.client.post(f"{base}/complete", headers=h).get_json()
    assert fallback["status"] == "fallback" and fallback["fallback"]["kind"] == "retries_exhausted"
    attempts = env.store.get("ai_plans", fallback["plan_id"])["attempts"]
    assert len(attempts) == 4
    assert all("must.next_station_not_candidate:ST_BLOOD_DRAW" in a["errors"] for a in attempts)
    assert env.client.get(f"{base}/current-plan", headers=h).get_json() == fallback
    again = env.client.post(f"{base}/complete", headers=h)
    assert again.status_code == 400
    assert again.get_json()["error"] == "目前沒有可以完成的下一站，請重新告訴我您要做什麼"
    retry = env.client.post(f"{base}/plan", headers=h, json={"text": "我要看內科"}).get_json()
    assert retry["status"] == "published" and retry["next_station"]["id"] == "ST_CLINIC"
