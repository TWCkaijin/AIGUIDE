"""求助 API(TC-API-13；AC-26.2、AC-26.4)。"""


def test_tc_api_13_help_alert_visibility(env, mock_ids):
    h = env.patient("陳志遠", mock_ids)
    r = env.client.post("/api/help", headers=h,
                        json={"location": {"kind": "station", "station_id": "ST_CLINIC"}})
    assert r.status_code == 201
    # D-086：四種員工角色都看得到，並附年齡、性別、醫囑名稱、行程進度
    for account in ("E30572", "E30619", "E20884", "E10231"):
        r = env.client.get("/api/staff/help-alerts", headers=env.staff(account))
        assert r.status_code == 200
        alerts = r.get_json()["alerts"]
        assert len(alerts) == 1 and alerts[0]["name"] == "陳志遠"
        assert alerts[0]["accessibility_need"] is True
        assert alerts[0]["age"] == 78 and alerts[0]["sex"] == "男"
        assert alerts[0]["orders"] == [{"id": "EXAM_CXR", "name": "胸部 X 光"}]
        assert alerts[0]["progress"]["confirmed"] is False
    # 部門人員也能標記已處理
    aid = alerts[0]["id"]
    assert env.client.post(f"/api/staff/help-alerts/{aid}/resolve", headers=env.staff("E20884")).status_code == 200
    assert env.client.get("/api/staff/help-alerts", headers=env.staff("E30572")).get_json()["alerts"] == []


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


def test_help_alert_progress_after_confirmed_plan(env, mock_ids):
    """D-086：行程確認後，通報附已完成幾站／共幾站與下一站。"""
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": "N1_REGISTRATION"})
    me = env.client.get("/api/me", headers=h).get_json()["itinerary"]
    assert env.client.post("/api/help", headers=h, json={}).status_code == 201
    alert = env.client.get("/api/staff/help-alerts", headers=env.staff("E30572")).get_json()["alerts"][0]
    assert alert["progress"] == {"confirmed": True, "done": 0, "total": len(me),
                                 "next_station": me[0]["station_name"]}
