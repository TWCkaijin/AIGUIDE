"""D-067：透過規劃、兩種完成入口和查詢 API 驗證 TC-ADM-04～08。"""
from types import SimpleNamespace

import pytest


def publish(env, mock_ids, name="黃宜蓁", purpose="我今天要看診", start_node=None):
    headers = env.patient(name, mock_ids)
    vid = env.client.post("/api/visits", headers=headers).get_json()["visit_id"]
    body = env.client.post(f"/api/visits/{vid}/plan", headers=headers,
                           json={"text": purpose, "start_node": start_node}).get_json()
    assert body["status"] == "published", body
    return headers, vid, body["next_station"]


def register(env, headers, vid, station):
    return env.client.post(f"/api/staff/visits/{vid}/station-complete", headers=headers,
                           json={"station_id": station})


def test_tc_adm_04_metrics_empty_and_permissions(env, mock_ids):
    # 建立但尚未確認的就醫不進入任一指標。
    env.client.post("/api/visits", headers=env.patient("黃宜蓁", mock_ids))
    res = env.client.get("/api/staff/metrics", headers=env.staff("E10231"))
    assert res.status_code == 200
    assert res.get_json() == {"indicator_a": [], "indicator_b": {
        "rate_percent": None, "numerator": 0, "denominator": 0, "missing_log_count": 0}}
    for acct in ("E20317", "E30572", "E30619"):
        assert env.client.get("/api/staff/metrics", headers=env.staff(acct)).status_code == 403


def test_tc_adm_05_patient_and_staff_segment_averages(env, mock_ids, monkeypatch):
    import app
    clock = [100.]
    monkeypatch.setattr(app, "time", SimpleNamespace(time=lambda: clock[0]))
    admin = env.staff("E10231")
    first, vid, station = publish(env, mock_ids, start_node="N1_SERVICE_DESK")
    clock[0] = 120.
    new_plan = env.client.post(f"/api/visits/{vid}/complete", headers=first).get_json()
    assert new_plan["status"] == "published"
    clock[0] = 150.
    assert register(env, admin, vid, new_plan["next_station"]["id"]).status_code == 200
    # 第二位有不同就醫目的，第一段路徑相同；應合併平均而非平均兩個目的的百分比。
    clock[0] = 200.
    _, second_vid, second = publish(env, mock_ids, "張嘉文", "我要打疫苗", "N1_SERVICE_DESK")
    assert second == station
    clock[0] = 240.
    assert register(env, admin, second_vid, second["id"]).status_code == 200
    metrics = env.client.get("/api/staff/metrics", headers=admin).get_json()
    segments = {(row["from"], row["to"]): row for row in metrics["indicator_a"]}
    shared = segments["SD_1F", "ST_REGISTRATION"]
    assert shared == {"from": "SD_1F", "from_name": "一樓服務台", "to": station["id"],
                      "to_name": station["name"], "avg_seconds": 30, "valid": 2, "missing": 0, "aborted": 0}
    assert segments["ST_REGISTRATION", "ST_CLINIC"]["avg_seconds"] == 30
    assert metrics["indicator_b"] == {"numerator": 3, "denominator": 8, "rate_percent": 37.5, "missing_log_count": 5}


def test_tc_adm_05_replaced_plan_and_unstarted_station_segment(env, mock_ids):
    patient, vid, station = publish(env, mock_ids)
    admin = env.staff("E10231")
    # 同一就醫重新發布會中止上一段；未發布後續路線時，站務完成的路段缺開始時間。
    env.client.post(f"/api/visits/{vid}/replan", headers=patient, json={"supplement": "請再規劃"})
    assert register(env, admin, vid, station["id"]).status_code == 200
    assert register(env, admin, vid, "ST_CLINIC").status_code == 200
    metrics = env.client.get("/api/staff/metrics", headers=admin).get_json()
    segments = {(r["from"], r["to"]): r for r in metrics["indicator_a"]}
    first = segments["N1_ENTRANCE", station["id"]]
    assert first["from_name"] and first["valid"] == 1 and first["aborted"] == 1
    later = segments[station["id"], "ST_CLINIC"]
    assert later["valid"] == 0 and later["missing"] == 1 and later["avg_seconds"] is None


def test_tc_adm_06_confirmed_visits_and_idempotent_registration(env, mock_ids):
    other = env.patient("陳志遠", mock_ids)
    env.client.post("/api/visits", headers=other)
    patient, vid, station = publish(env, mock_ids, "陳柏翰", "我來做兵役體檢")
    staff = env.staff("E20884")
    listing = env.client.get("/api/staff/visits", headers=staff)
    assert listing.status_code == 200
    assert listing.get_json()["visits"] == [{"visit_id": vid, "patient_name": "陳柏翰", "purpose": "military",
                                            "next_station": station, "completed": 0, "total": 1}]
    success = register(env, staff, vid, station["id"])
    assert success.status_code == 200 and success.get_json()["ok"] is True
    before = env.store.get("visits", vid)
    assert len(before["log"]) == 1
    again = register(env, staff, vid, station["id"])
    assert again.status_code == 409 and again.get_json()["reason"] == "already_done"
    assert env.store.get("visits", vid) == before
    assert env.client.get("/api/me", headers=patient).get_json()["itinerary"][0]["done"]
    row = env.client.get("/api/staff/visits", headers=staff).get_json()["visits"][0]
    assert row["completed"] == row["total"] == 1 and row["next_station"] is None


def test_tc_adm_06_multiple_ready_steps_at_one_station(env, mock_ids):
    _, vid, _ = publish(env, mock_ids, "林曉安")
    admin = env.staff("E10231")
    pushed = env.client.post("/api/staff/push-orders", headers=admin,
                             json={"visit_id": vid, "exam_ids": ["EXAM_URINE"]})
    assert pushed.get_json()["changed"]
    for station in ("ST_REGISTRATION", "ST_CLINIC", "ST_BLOOD_DRAW"):
        assert register(env, admin, vid, station).status_code == 200
    log = {entry["step"]: entry["at"] for entry in env.store.get("visits", vid)["log"]}
    assert log["STEP_BLOOD_DRAW"] == log["STEP_URINE"]


@pytest.mark.parametrize("station,reason", [("SD_1F", "wrong_station"), ("ST_CLINIC", "prerequisite_missing")])
def test_tc_adm_07_rejected_check_has_no_side_effects(env, mock_ids, station, reason):
    _, vid, _ = publish(env, mock_ids)
    staff = env.staff("E10231")
    before_doc = env.store.get("visits", vid)
    before_metrics = env.client.get("/api/staff/metrics", headers=staff).get_json()
    before_audit = env.store.list("audit_log")
    res = register(env, staff, vid, station)
    assert res.status_code == 409
    assert res.get_json()["ok"] is False and res.get_json()["reason"] == reason and res.get_json()["message"]
    assert env.store.get("visits", vid) == before_doc and env.store.list("audit_log") == before_audit
    assert env.client.get("/api/staff/metrics", headers=staff).get_json() == before_metrics


@pytest.mark.parametrize("account", ["E20317", "E30572", "E30619", "E10231"])
def test_tc_adm_08_staff_and_patient_permissions(env, mock_ids, account):
    patient, vid, station = publish(env, mock_ids)
    assert env.client.get("/api/staff/visits", headers=patient).status_code == 403
    assert register(env, patient, vid, station["id"]).status_code == 403
    staff = env.staff(account)
    assert env.client.get("/api/staff/visits", headers=staff).status_code == 200
    assert register(env, staff, vid, station["id"]).status_code == 200


def test_tc_adm_04_06_unpublished_replan_keeps_confirmed_itinerary(make_env, mock_ids):
    from tests.integration.conftest import good_output, out_of_scope_output
    env = make_env([good_output, out_of_scope_output])
    patient, vid, target = publish(env, mock_ids)
    result = env.client.post(f"/api/visits/{vid}/replan", headers=patient, json={"supplement": "我想打疫苗"})
    assert result.get_json()["status"] != "published"
    staff = env.staff("E10231")
    row = env.client.get("/api/staff/visits", headers=staff).get_json()["visits"][0]
    assert row["purpose"] == "regular" and row["next_station"] == target
    assert register(env, staff, vid, target["id"]).status_code == 200
    assert env.store.get("visits", vid)["log"][0]["step"] == "STEP_REGISTRATION"
