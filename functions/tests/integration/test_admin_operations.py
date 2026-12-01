"""D-067 通報處理、操作紀錄與最少揭露。"""


def test_tc_adm_11_resolve_then_renew(env, mock_ids):
    patient = env.patient("林曉安", mock_ids)
    nurse, desk = env.staff("E30572"), env.staff("E30619")
    base = "/api/staff/help-alerts"
    help_id = env.client.post("/api/help", headers=patient, json={}).json["alert_id"]
    assert env.client.post("/api/help", headers=patient, json={}).json["alert_id"] == help_id
    active = env.client.get(base, headers=nurse).json
    assert active["alerts"][0]["id"] == help_id and "resolved" not in active
    for forbidden in (env.staff("E20317"), env.staff("E10231"), patient):
        assert env.client.post(f"{base}/{help_id}/resolve", headers=forbidden).status_code == 403
    assert env.client.post(f"{base}/{help_id}/resolve", headers=nurse).status_code == 200
    history = env.client.get(base + "?include=resolved", headers=desk).json
    assert history["alerts"] == []
    resolved, = history["resolved"]
    assert resolved["id"] == help_id and resolved["name"] == "林曉安"
    assert resolved["resolved_by"] == "E30572" and resolved["resolved_at"]
    assert env.store.get("help_alerts", help_id)["resolved_at"] == resolved["resolved_at"]
    new_id = env.client.post("/api/help", headers=patient, json={}).json["alert_id"]
    assert new_id != help_id
    assert env.client.post(f"{base}/{help_id}/resolve", headers=desk).status_code in (404, 409)
    current = env.client.get(base + "?include=resolved", headers=desk).json
    assert [a["id"] for a in current["alerts"]] == [new_id]
    assert current["resolved"] == [resolved]


def test_tc_adm_11_history_keeps_latest_twenty(env, mock_ids):
    patient, desk = env.patient("林曉安", mock_ids), env.staff("E30619")
    ids = []
    for _ in range(21):
        aid = env.client.post("/api/help", headers=patient, json={}).json["alert_id"]
        assert env.client.post(f"/api/staff/help-alerts/{aid}/resolve", headers=desk).status_code == 200
        ids.append(aid)
    resolved = env.client.get("/api/staff/help-alerts?include=resolved", headers=desk).json["resolved"]
    assert [row["id"] for row in resolved] == ids[:-21:-1]


def test_tc_adm_12_every_successful_action_is_audited_without_payload(env, mock_ids):
    patient, nurse = env.patient("林曉安", mock_ids), env.staff("E30572")
    admin, reviewer = env.staff("E10231"), env.staff("E10458")
    dept = env.staff("E20884")
    assert env.client.get("/api/staff/audit", headers=admin).json == {"entries": []}
    assert env.client.get("/api/staff/audit", headers=dept).status_code == 403
    assert env.client.get("/api/staff/audit", headers=patient).status_code == 403

    data = env.client.post("/api/staff/data-changes", headers=dept,
                           json={"department": "檢驗科", "patch": {"edges": {}}}).json["request_id"]
    setting = env.client.post("/api/staff/settings-changes", headers=admin,
                              json={"changes": {"prompts": {"checker": "不宜列入稽核的內容"}}}).json["request_id"]
    assert env.client.post(f"/api/staff/requests/{setting}/approve", headers=admin).status_code == 403
    assert env.client.post(f"/api/staff/requests/{setting}/approve", headers=reviewer).status_code == 200
    assert env.client.post(f"/api/staff/requests/{data}/reject", headers=reviewer,
                           json={"reason": "不宜列入稽核的內容"}).status_code == 200
    vid = env.client.post("/api/visits", headers=patient).json["visit_id"]
    plan = env.client.post(f"/api/visits/{vid}/plan", headers=patient, json={"text": "一般門診"}).json
    station = plan["next_station"]["id"]
    assert env.client.post(f"/api/staff/visits/{vid}/station-complete", headers=dept,
                           json={"station_id": station}).status_code == 200
    aid = env.client.post("/api/help", headers=patient, json={}).json["alert_id"]
    assert env.client.post(f"/api/staff/help-alerts/{aid}/resolve", headers=nurse).status_code == 200
    entries = env.client.get("/api/staff/audit", headers=admin).json["entries"]
    assert [(e["action"], e["actor"], e["target"]) for e in reversed(entries)] == [
        ("submit_data", "E20884", data), ("submit_settings", "E10231", setting),
        ("approve", "E10458", setting), ("reject", "E10458", data),
        ("station_complete", "E20884", vid), ("resolve_help", "E30572", aid)]
    assert entries[0]["actor_name"] == "吳佩珊"
    assert all(set(e) == {"at", "actor", "actor_name", "action", "target", "detail"} for e in entries)
    assert [e["at"] for e in entries] == sorted((e["at"] for e in entries), reverse=True)
    assert "不宜列入稽核" not in str(entries) and "一般門診" not in str(entries)
    assert all(e in entries for e in env.store.list("audit_log"))
    assert len(env.store.list("audit_log")) == len(entries)


def test_tc_adm_12_list_returns_latest_hundred(env):
    admin = env.staff("E10231")
    ids = [env.client.post("/api/staff/settings-changes", headers=admin,
                           json={"changes": {"retry_limit": 1}}).json["request_id"] for _ in range(101)]
    entries = env.client.get("/api/staff/audit", headers=admin).json["entries"]
    assert [e["target"] for e in entries] == ids[:-101:-1]
    assert len(env.store.list("audit_log")) == 101


def test_tc_adm_12_submitter_cannot_review_own_request_by_rejecting(env):
    admin = env.staff("E10231")
    change = env.client.post("/api/staff/settings-changes", headers=admin,
                             json={"changes": {"retry_limit": 1}}).json["request_id"]
    assert env.client.post(f"/api/staff/requests/{change}/reject", headers=admin,
                           json={"reason": "送件人嘗試駁回"}).status_code == 403
    assert env.store.get("change_requests", change)["status"] == "pending"
    assert [e["action"] for e in env.store.list("audit_log")] == ["submit_settings"]


def test_tc_adm_11_new_instance_does_not_overwrite_previous_help_history(make_env, mock_ids):
    # 鏡射資料庫的生命週期長於函式執行個體。
    first = make_env()
    patient = first.patient("林曉安", mock_ids)
    old_id = first.client.post("/api/help", headers=patient, json={}).json["alert_id"]
    assert first.client.post(f"/api/staff/help-alerts/{old_id}/resolve", headers=first.staff("E30572")).status_code == 200
    history = first.store.get("help_alerts", old_id)

    second = make_env()
    second.client.application.config["STATE_GETTER"]().store = first.store
    new_id = second.client.post("/api/help", headers=second.patient("林曉安", mock_ids), json={}).json["alert_id"]
    assert new_id != old_id
    assert first.store.get("help_alerts", old_id) == history
