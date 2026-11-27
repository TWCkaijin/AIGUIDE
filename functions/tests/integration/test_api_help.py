"""求助 API(TC-API-13；AC-26.2、AC-26.4)。"""


def test_tc_api_13_help_alert_visibility(env, mock_ids):
    h = env.patient("陳志遠", mock_ids)
    r = env.client.post("/api/help", headers=h,
                        json={"location": {"kind": "station", "station_id": "ST_CLINIC"}})
    assert r.status_code == 201
    for account in ("STAFF-NS-01", "STAFF-SD-01"):
        r = env.client.get("/api/staff/help-alerts", headers=env.staff(account))
        assert r.status_code == 200
        alerts = r.get_json()["alerts"]
        assert len(alerts) == 1 and alerts[0]["name"] == "陳志遠"
        assert alerts[0]["accessibility_need"] is True
        assert "age" not in alerts[0] and "orders" not in alerts[0]
    r = env.client.get("/api/staff/help-alerts", headers=env.staff("STAFF-DEPT-LAB"))
    assert r.status_code == 403


def test_help_unknown_location(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    assert env.client.post("/api/help", headers=h, json={}).status_code == 201
    alerts = env.client.get("/api/staff/help-alerts", headers=env.staff("STAFF-NS-01")).get_json()["alerts"]
    assert alerts[0]["location_text"] == "位置待確認"
