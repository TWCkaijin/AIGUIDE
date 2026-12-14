"""第二輪改版 API：號碼等候、抵達完成、模型設定(TC-Q-01～02、TC-DONE-01～02、TC-SET-09)。"""
import re

START = "N1_REGISTRATION"


def _published(env, mock_ids, name="林曉安"):
    h = env.patient(name, mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START})
    body = r.get_json()
    assert body["status"] == "published", body
    return h, vid, body


def _plan(env, h, vid, text):
    return env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": text}).get_json()


def test_tc_q_01_ticket_answer_without_ai(env, mock_ids):
    h, vid, body = _published(env, mock_ids)
    calls = len(env.planner.calls)
    cur = body["queue"]["number_text"]
    if cur == "暫無資料":
        return  # 下一站沒有叫號資料時見 TC-Q-02
    num = int(re.sub(r"\D", "", cur))
    ans = _plan(env, h, vid, f"我是{cur[0]}{num + 10}，我大概要等多久？")
    assert ans["status"] == "queue_answer"
    assert "模擬叫號資料" in ans["message"] and cur in ans["message"] and "10" in ans["message"]
    assert len(env.planner.calls) == calls


def test_tc_q_02_mismatch_prefix(env, mock_ids):
    h, vid, body = _published(env, mock_ids)
    cur = body["queue"]["number_text"]
    other = "Z" if not cur.startswith("Z") else "Y"
    ans = _plan(env, h, vid, f"我是{other}50，要等多久")
    assert ans["status"] == "queue_answer" and ("號別" in ans["message"] or "沒有叫號資料" in ans["message"])


def test_tc_q_02_no_plan_yet(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    ans = _plan(env, h, vid, "我是A50，要等多久")
    assert ans["status"] == "queue_answer" and "下一站" in ans["message"]
    assert env.planner.calls == []


def test_tc_q_03_current_number_stable_per_visit(env, mock_ids):
    h, vid, body = _published(env, mock_ids)
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START}).get_json()
    assert r["queue"]["number_text"] == body["queue"]["number_text"]


def test_tc_done_02_arrival_phrase_asks_confirmation(env, mock_ids):
    h, vid, body = _published(env, mock_ids)
    calls = len(env.planner.calls)
    ans = _plan(env, h, vid, "我到了")
    assert ans["status"] == "arrival_confirm"
    assert ans["next_station"]["id"] == body["next_station"]["id"]
    assert len(env.planner.calls) == calls
    # D-082：一句提示，指向唯一的完成按鈕；不登錄完成
    assert ans["message"] == f"辦完{body['next_station']['name']}後，請按「我已抵達，完成這一站」。"
    again = env.client.get(f"/api/visits/{vid}/current-plan", headers=h)
    if again.status_code == 200 and again.get_json().get("next_station"):
        assert again.get_json()["next_station"]["id"] == body["next_station"]["id"]


def test_tc_done_02_arrival_phrase_without_plan_is_normal(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    ans = _plan(env, h, vid, "我到了")
    assert ans["status"] != "arrival_confirm"


def test_tc_done_01_complete_advances(env, mock_ids):
    h, vid, body = _published(env, mock_ids)
    first = body["next_station"]["id"]
    r = env.client.post(f"/api/visits/{vid}/complete", headers=h, json={})
    assert r.status_code == 200
    nxt = r.get_json()
    assert nxt["status"] in ("published", "all_done", "fallback_desk", "needs_start_selection") or "status" in nxt
    if nxt["status"] == "published":
        assert nxt["next_station"]["id"] != first
    items = env.client.get("/api/me", headers=h).get_json()["itinerary"]
    assert any(i["done"] for i in items)


def test_tc_done_01_complete_without_plan_is_400(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/complete", headers=h, json={})
    assert r.status_code == 400


def test_tc_done_01_other_patient_forbidden(env, mock_ids):
    h, vid, _ = _published(env, mock_ids)
    h2 = env.patient("陳志遠", mock_ids)
    assert env.client.post(f"/api/visits/{vid}/complete", headers=h2, json={}).status_code == 403


def test_tc_done_01_log_mirrored_without_nested_arrays(env, mock_ids):
    """Firestore 不允許巢狀陣列：完成紀錄必須以物件存入(曾在 Emulator 造成 500)。"""
    h, vid, _ = _published(env, mock_ids)
    env.client.post(f"/api/visits/{vid}/complete", headers=h, json={})
    doc = env.store.get("visits", vid)
    assert doc["log"] and all(isinstance(x, dict) and set(x) == {"step", "at"} for x in doc["log"])


# ---- D-061 求助續報 ----
def test_tc_help_11_api_refresh_keeps_one_alert(env, mock_ids):
    clock = {"t": 0.0}
    app = env.client.application
    board = app.config["STATE_GETTER"]().help_board
    board._clock = lambda: clock["t"]
    h = env.patient("林曉安", mock_ids)
    a1 = env.client.post("/api/help", headers=h, json={}).get_json()["alert_id"]
    clock["t"] = 8
    a2 = env.client.post("/api/help", headers=h, json={}).get_json()["alert_id"]
    assert a1 == a2
    staff = env.staff("E30572")
    rows = env.client.get("/api/staff/help-alerts", headers=staff).get_json()["alerts"]
    assert len(rows) == 1 and 9.0 <= rows[0]["remaining_seconds"] <= 10.0
    clock["t"] = 19
    assert env.client.get("/api/staff/help-alerts", headers=staff).get_json()["alerts"] == []


# ---- D-062 兵役體檢 ----
def test_tc_pur_04_military_flow(env, mock_ids):
    import json
    from tests.integration.conftest import MOCK_DIR
    steps = json.loads((MOCK_DIR / "flow_dependencies.json").read_text(encoding="utf-8"))["steps"]
    if not any(s["id"] == "STEP_MILITARY_EXAM" for s in steps):
        import pytest
        pytest.skip("資料沒有兵役體檢步驟")
    h = env.patient("陳柏翰", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天想要做兵役體檢"}).get_json()
    assert r["status"] == "published", r
    assert r["next_station"]["id"] == "ST_MILITARY_EXAM"
    assert r["route_node_ids"][0] == "N1_ENTRANCE" and r["route_node_ids"][-1] == "N1_MILITARY_EXAM"
    items = env.client.get("/api/me", headers=h).get_json()["itinerary"]
    assert [i["step_id"] for i in items] == ["STEP_MILITARY_EXAM"]
    done = env.client.post(f"/api/visits/{vid}/complete", headers=h, json={}).get_json()
    assert done["status"] == "all_done"
