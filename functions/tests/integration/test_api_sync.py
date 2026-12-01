"""D-068：就醫進度以 Firestore(store)為準；服務台代填的結果病人看得到(TC-SYNC-01～03)。"""
START = "N1_REGISTRATION"


def _state(env):
    return env.client.application.config["STATE_GETTER"]()


def _publish(env, mock_ids, name="林曉安"):
    h = env.patient(name, mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START}).get_json()
    assert r["status"] == "published"
    return h, vid, r


def test_tc_sync_03_no_plan_yet(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.get(f"/api/visits/{vid}/current-plan", headers=h)
    assert r.status_code == 200 and r.get_json()["status"] == "none"


def test_tc_sync_01_state_survives_losing_memory(env, mock_ids):
    h, vid, plan = _publish(env, mock_ids)
    _state(env).visits.clear()  # 模擬換到另一個函式執行個體
    cur = env.client.get(f"/api/visits/{vid}/current-plan", headers=h).get_json()
    assert cur["status"] == "published" and cur["plan_id"] == plan["plan_id"]
    assert cur["next_station"] == plan["next_station"]
    _state(env).visits.clear()
    assert env.client.get("/api/me", headers=h).get_json()["itinerary"]  # 今日行程仍在
    _state(env).visits.clear()
    r = env.client.post(f"/api/visits/{vid}/complete", headers=h, json={})
    assert r.status_code == 200
    _state(env).visits.clear()
    items = env.client.get("/api/me", headers=h).get_json()["itinerary"]
    assert any(i["done"] for i in items)


def test_tc_sync_02_proxy_plan_visible_to_patient(env, mock_ids):
    patient = env.patient("吳俊宏", mock_ids)
    vid = env.client.post("/api/visits", headers=patient).get_json()["visit_id"]
    assert env.client.get(f"/api/visits/{vid}/current-plan", headers=patient).get_json()["status"] == "none"
    desk = env.staff("E30619")
    r = env.client.post(f"/api/visits/{vid}/proxy-plan", headers=desk,
                        json={"text": "我要抽血", "start_node": START})
    assert r.status_code == 200 and r.get_json()["status"] == "published"
    _state(env).visits.clear()
    cur = env.client.get(f"/api/visits/{vid}/current-plan", headers=patient).get_json()
    assert cur["status"] == "published" and cur["plan_id"] == r.get_json()["plan_id"]
    assert env.client.get("/api/me", headers=patient).get_json()["itinerary"]


def test_current_plan_other_patient_forbidden(env, mock_ids):
    _, vid, _ = _publish(env, mock_ids)
    other = env.patient("陳志遠", mock_ids)
    assert env.client.get(f"/api/visits/{vid}/current-plan", headers=other).status_code == 403
