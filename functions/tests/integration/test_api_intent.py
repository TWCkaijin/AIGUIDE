"""D-069：need_intent 回覆(TC-INTENT-02、03)。"""
START = "N1_REGISTRATION"


def _visit(env, mock_ids, name="吳俊宏"):
    h = env.patient(name, mock_ids)
    return h, env.client.post("/api/visits", headers=h).get_json()["visit_id"]


def test_tc_intent_02_vague_text_asks_for_intent(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我剛到醫院，請帶我去下一站"})
    body = r.get_json()
    assert r.status_code == 200 and body["status"] == "need_intent"
    assert "請告訴我" in body["message"] and len(body["suggestions"]) >= 5
    assert env.planner.calls == []
    assert env.client.get(f"/api/visits/{vid}", headers=h).get_json()["today_text"] is None
    assert env.client.get("/api/me", headers=h).get_json()["itinerary"] == []
    # 點選建議等同輸入該句，之後正常規劃
    r2 = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": body["suggestions"][0]})
    assert r2.get_json()["status"] == "published"


def test_tc_intent_03_not_blocked_when_plan_exists(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START})
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "請帶我去下一站"}).get_json()
    assert r["status"] != "need_intent"


def test_tc_intent_03_proxy_also_asks(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    desk = env.staff("E30619")
    r = env.client.post(f"/api/visits/{vid}/proxy-plan", headers=desk, json={"text": "你好"}).get_json()
    assert r["status"] == "need_intent" and r.get("patient_name")
    assert env.planner.calls == []
