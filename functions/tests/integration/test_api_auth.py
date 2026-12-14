"""登入 API(TC-API-01～05；D-043、AC-10)。"""


def test_tc_api_01_patient_login(env, mock_ids, test_code):
    r = env.client.post("/api/auth/login", json={"mock_id": mock_ids["林曉安"], "code": test_code})
    assert r.status_code == 200
    body = r.get_json()
    assert body["token"] and body["role"] == "patient"


def test_tc_api_02_wrong_code(env, mock_ids):
    r = env.client.post("/api/auth/login", json={"mock_id": mock_ids["林曉安"], "code": "wrong"})
    assert r.status_code == 401
    assert r.get_json()["error"] == "驗證碼錯誤，請再試一次"
    assert "token" not in r.get_json()


def test_tc_api_03_staff_login_tabs(env, test_code):
    expected = {
        "E10231": ["求助通報", "部門資訊", "部門更新審核", "模型設定", "模型設定簽核", "版本紀錄", "指標", "站點登錄", "通知紀錄", "操作紀錄"],
        "E20884": ["求助通報", "部門資訊", "站點登錄"],
        "E30572": ["求助通報", "站點登錄"],
        "E30619": ["求助通報", "代填今日事務", "站點登錄"],
    }
    for account_id, tabs in expected.items():
        r = env.client.post("/api/staff/login", json={"account_id": account_id, "code": test_code})
        assert r.status_code == 200, account_id
        assert r.get_json()["tabs"] == tabs and r.get_json()["token"]
    r = env.client.post("/api/staff/login", json={"account_id": "E20884", "code": test_code})
    assert r.get_json()["department"] == "檢驗科"  # 前端部門資訊分頁固定本部門(D-045)


def test_tc_api_04_staff_login_rejected(env, test_code):
    for body in ({"account_id": "STAFF-NOPE", "code": test_code},
                 {"account_id": "E10231", "code": "wrong"},
                 {"account_id": "E10231"}):
        r = env.client.post("/api/staff/login", json=body)
        assert r.status_code == 401
        assert "token" not in r.get_json()


def test_tc_api_05_missing_or_bad_token(env):
    assert env.client.post("/api/visits").status_code == 401
    bad = {"Authorization": "Bearer not-a-real-token"}
    assert env.client.post("/api/visits", headers=bad).status_code == 401
    assert env.client.get("/api/staff/help-alerts", headers=bad).status_code == 401
    assert env.client.get("/api/health").status_code == 200  # 健康檢查不需憑證


def test_role_kind_is_enforced(env, mock_ids):
    patient = env.patient("林曉安", mock_ids)
    assert env.client.get("/api/staff/help-alerts", headers=patient).status_code == 403
    assert env.client.post("/api/visits", headers=env.staff("E10231")).status_code == 403
