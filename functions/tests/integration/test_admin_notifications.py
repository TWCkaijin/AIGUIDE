"""D-067：依已發布路線推送、病人關閉通知及護理行政紀錄。"""
from rules.notify import ROUTE_CHANGED_TEXT


def plan(env, headers, text="我來看診", start=None):
    vid = env.client.post("/api/visits", headers=headers).get_json()["visit_id"]
    body = {"text": text}
    if start:
        body["start_node"] = start
    result = env.client.post(f"/api/visits/{vid}/plan", headers=headers, json=body).get_json()
    assert result["status"] == "published"
    return vid, result


def submit(env, patch):
    response = env.client.post("/api/staff/data-changes", headers=env.staff("E20317"),
                               json={"department": "門診部", "patch": patch})
    assert response.status_code == 201
    return response.get_json()["request_id"]


def approve(env, rid):
    result = env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("E10231"))
    assert result.status_code == 200
    return result.get_json()["data_version"]


def inbox(env, patient):
    response = env.client.get("/api/me/notifications", headers=patient)
    assert response.status_code == 200
    return response.get_json()["notifications"]


def test_tc_adm_09_approved_change_affects_only_current_route(env, mock_ids):
    patient = env.patient("林曉安", mock_ids)
    unaffected = env.patient("黃宜蓁", mock_ids)
    vid, first = plan(env, patient)
    static = env.client.application.config["STATE_GETTER"]().versions.static()
    route = first["route_node_ids"]
    edge = static.edge_between(*route[:2])
    plan(env, unaffected, start=static.station_nodes[first["next_station"]["id"]])
    unconfirmed = env.patient("陳志遠", mock_ids)
    env.client.post("/api/visits", headers=unconfirmed)

    rid = submit(env, {"edges": {edge.id: {"open": False}}})
    assert env.store.list(f"notifications/{mock_ids['林曉安']}/items") == []
    version = approve(env, rid)
    notes = env.store.list(f"notifications/{mock_ids['林曉安']}/items")
    assert len(notes) == 1
    assert (notes[0]["version"], notes[0]["session_id"], notes[0]["text"]) == (
        version, f"GS-{vid}", ROUTE_CHANGED_TEXT)
    assert notes[0]["kind"] == "route_changed"
    assert not inbox(env, unaffected) and not inbox(env, unconfirmed)
    mirror = env.store.get("visits", vid)
    assert mirror["route_node_ids"] == route and mirror["purpose"] == "regular"

    assert env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("E10231")).status_code == 400
    assert len(inbox(env, patient)) == 1
    # 後續版本只有文字修正，即使上一次的路段仍封閉，也不應再通知。
    approve(env, submit(env, {"stations": {first["next_station"]["id"]: {"name": "測試更名"}}}))
    assert len(inbox(env, patient)) == 1


def test_tc_adm_09_no_route_checks_next_station_and_finished_visit_is_skipped(env, mock_ids):
    patient = env.patient("林曉安", mock_ids)
    vid, first = plan(env, patient)
    state = env.client.application.config["STATE_GETTER"]()
    state.visits[vid].route_node_ids = ()
    done = env.patient("陳萬福", mock_ids)
    other_vid, _ = plan(env, done, text="我要領慢性病連續處方箋")
    for _ in range(2):
        res = env.client.post(f"/api/visits/{other_vid}/complete", headers=done)
    assert res.get_json()["status"] == "all_done"

    approve(env, submit(env, {"stations": {first["next_station"]["id"]: {"node_id": "N1_LOBBY"}}}))
    assert len(inbox(env, patient)) == 1
    assert not inbox(env, done)


def test_tc_adm_10_patient_dismiss_is_private_and_staff_history_is_preserved(env, mock_ids):
    patient = env.patient("黃宜蓁", mock_ids)
    vid = env.client.post("/api/visits", headers=patient).get_json()["visit_id"]
    admin = env.staff("E10231")
    result = env.client.post("/api/staff/push-orders", headers=admin,
                             json={"visit_id": vid, "exam_ids": ["EXAM_BLOOD"]})
    assert result.status_code == 200
    note, = inbox(env, patient)
    assert set(note) <= {"id", "kind", "text", "created_at"}
    assert (note["kind"], note["text"]) == ("schedule_updated", "今日行程已更新，請確認下一站")
    path = f"/api/me/notifications/{note['id']}/dismiss"
    other = env.patient("林曉安", mock_ids)
    assert env.client.post(path, headers=other).status_code == 404
    assert inbox(env, patient) == [note]
    for _ in range(2):
        assert env.client.post(path, headers=patient).status_code == 200
        assert not inbox(env, patient)
    stored, = env.store.list(f"notifications/{mock_ids['黃宜蓁']}/items")
    assert stored["dismissed"] is True
    history = env.client.get("/api/staff/notifications", headers=admin)
    assert history.status_code == 200
    item, = history.get_json()["notifications"]
    assert item["id"] == note["id"] and item["patient_name"] == "黃宜蓁"
    assert env.client.get("/api/staff/notifications", headers=env.staff("E30572")).status_code == 403
    assert env.client.get("/api/staff/notifications", headers=patient).status_code == 403
    assert env.client.get("/api/me/notifications", headers=admin).status_code == 403


def test_tc_adm_09_a_plan_already_using_the_new_version_needs_no_notification(env, mock_ids):
    # 核准後、影響比對取得就醫鎖之前，病人可能已拿到新版導引。
    state = env.client.application.config["STATE_GETTER"]()
    old = state.versions.static()
    approve(env, submit(env, {"stations": {"ST_BILLING": {"node_id": "N1_LOBBY"}}}))
    new = state.versions.static()
    patient = env.patient("林曉安", mock_ids)
    plan(env, patient)
    state.notify_route_changes(old, new)
    assert inbox(env, patient) == []


def test_tc_adm_09_route_version_records_the_map_used_to_generate_it(make_env, mock_ids):
    from tests.integration.conftest import good_output

    def update_while_planning(data):
        # 規劃工作尚未返回時新版已生效；延後的就醫影響判定仍須看到舊路線的資料版本。
        versions = env.client.application.config["STATE_GETTER"]().versions
        rid = versions.submit_data_change("送件者", {"edges": {"E19": {"open": False}}})
        versions.approve(rid, "簽核者")
        return good_output(data)

    env = make_env([update_while_planning])
    vid, result = plan(env, env.patient("林曉安", mock_ids))
    assert env.store.get("ai_plans", result["plan_id"])["data_version"] == "v1"
    assert env.store.get("guide_sessions", f"GS-{vid}")["data_version"] == "v1"
    assert env.store.get("visits", vid)["route_data_version"] == "v1"


def test_tc_adm_09_missing_accessibility_is_treated_as_no_need(env, mock_ids):
    patient = env.patient("林曉安", mock_ids)
    _, result = plan(env, patient)
    state = env.client.application.config["STATE_GETTER"]()
    del state.patients[mock_ids["林曉安"]]["accessibility_need"]
    edge = state.versions.static().edge_between(*result["route_node_ids"][:2])
    for patch, expected_count in [({"accessible": False}, 0), ({"open": False}, 1)]:
        rid = submit(env, {"edges": {edge.id: patch}})
        approve(env, rid)
        assert len(inbox(env, patient)) == expected_count
        entries = env.client.get("/api/staff/audit", headers=env.staff("E10231")).get_json()["entries"]
        assert any(row["action"] == "approve" and row["target"] == rid for row in entries)
