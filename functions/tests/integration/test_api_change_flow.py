"""變更流程與醫囑推送 API(TC-API-14～16；D-009、D-012、D-013、D-016)。"""
PATCH = {"edges": {"E19": {"open": False}}}


def _submit(env, who, department="檢驗科", patch=PATCH):
    return env.client.post("/api/staff/data-changes", headers=env.staff(who),
                           json={"department": department, "patch": patch})


def test_tc_api_14_review_flow(env):
    r = _submit(env, "STAFF-DEPT-LAB")
    assert r.status_code == 201
    rid = r.get_json()["request_id"]
    r = env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("STAFF-ADMIN-02"))
    assert r.status_code == 200
    assert r.get_json() == {"data_version": "v2", "settings_version": "s1"}


def test_tc_api_14_self_approval_refused(env):
    rid = _submit(env, "STAFF-ADMIN-01").get_json()["request_id"]
    r = env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("STAFF-ADMIN-01"))
    assert r.status_code == 403


def test_tc_api_14_settings_change(env):
    r = env.client.post("/api/staff/settings-changes", headers=env.staff("STAFF-ADMIN-01"),
                        json={"changes": {"checker_mode": "both"}})
    assert r.status_code == 201
    rid = r.get_json()["request_id"]
    r = env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("STAFF-ADMIN-02"))
    assert r.get_json() == {"data_version": "v1", "settings_version": "s2"}


def test_tc_api_15_other_department_and_reason(env):
    assert _submit(env, "STAFF-DEPT-LAB", department="放射科").status_code == 403
    rid = _submit(env, "STAFF-DEPT-LAB").get_json()["request_id"]
    admin = env.staff("STAFF-ADMIN-02")
    for body in ({}, {"reason": "  "}):
        r = env.client.post(f"/api/staff/requests/{rid}/reject", headers=admin, json=body)
        assert r.status_code == 400
    r = env.client.post(f"/api/staff/requests/{rid}/reject", headers=admin, json={"reason": "路段資料有誤"})
    assert r.status_code == 200


def test_tc_api_16_push_orders(env, mock_ids):
    patient = env.patient("黃宜蓁", mock_ids)
    vid = env.client.post("/api/visits", headers=patient).get_json()["visit_id"]
    body = {"visit_id": vid, "exam_ids": ["EXAM_BLOOD"]}
    r = env.client.post("/api/staff/push-orders", headers=env.staff("STAFF-ADMIN-02"), json=body)
    assert r.status_code == 403
    r = env.client.post("/api/staff/push-orders", headers=env.staff("STAFF-ADMIN-01"), json=body)
    assert r.status_code == 200
    notes = env.store.list(f"notifications/{mock_ids['黃宜蓁']}/items")
    assert [n["text"] for n in notes] == ["今日行程已更新，請確認下一站"]


def test_tc_api_19_self_approval_message(env):
    r = env.client.post("/api/staff/settings-changes", headers=env.staff("STAFF-ADMIN-01"),
                        json={"changes": {"checker_mode": "both"}})
    rid = r.get_json()["request_id"]
    r = env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("STAFF-ADMIN-01"))
    assert r.status_code == 403
    assert r.get_json()["error"] == "不能審核自己送出的申請"
