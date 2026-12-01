"""求助 API(TC-API-13；AC-26.2、AC-26.4)。"""


def test_tc_api_13_help_alert_visibility(env, mock_ids):
    h = env.patient("陳志遠", mock_ids)
    r = env.client.post("/api/help", headers=h,
                        json={"location": {"kind": "station", "station_id": "ST_CLINIC"}})
    assert r.status_code == 201
    for account in ("E30572", "E30619"):
        r = env.client.get("/api/staff/help-alerts", headers=env.staff(account))
        assert r.status_code == 200
        alerts = r.get_json()["alerts"]
        assert len(alerts) == 1 and alerts[0]["name"] == "陳志遠"
        assert alerts[0]["accessibility_need"] is True
        assert "age" not in alerts[0] and "orders" not in alerts[0]
    r = env.client.get("/api/staff/help-alerts", headers=env.staff("E20884"))
    assert r.status_code == 403


def test_help_unknown_location(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    assert env.client.post("/api/help", headers=h, json={}).status_code == 201
    alerts = env.client.get("/api/staff/help-alerts", headers=env.staff("E30572")).get_json()["alerts"]
    assert alerts[0]["location_text"] == "位置待確認"


def test_tc_help_13_server_clock_and_alert_expiry(env, mock_ids):
    from rules.help_alert import HelpBoard

    now = 1_800_000_000.0
    state = env.client.application.config["STATE_GETTER"]()
    state.help_board = HelpBoard(clock=lambda: now)
    staff = env.staff("E30572")

    def snapshot():
        response = env.client.get("/api/staff/help-alerts", headers=staff)
        assert response.status_code == 200
        return response.get_json()

    empty = snapshot()
    assert empty["alerts"] == []
    assert empty["server_time"] == now
    assert empty["ttl_seconds"] == 10

    deadlines = {}
    for name in ("林曉安", "陳志遠"):
        patient = env.patient(name, mock_ids)
        response = env.client.post("/api/help", headers=patient, json={})
        assert response.status_code == 201
        deadlines[response.get_json()["alert_id"]] = now + empty["ttl_seconds"]
        now += 2.25

    data = snapshot()
    assert data["server_time"] == now
    assert {row["id"]: row["expires_at"] for row in data["alerts"]} == deadlines
    for row in data["alerts"]:
        assert row["expires_at"] == data["server_time"] + row["remaining_seconds"]
