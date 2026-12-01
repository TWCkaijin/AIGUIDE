"""規劃、補充、代填 API(TC-API-06～12；D-031～D-035、AC-27、AC-28)。"""
START = "N1_REGISTRATION"


def _start(env, mock_ids, name="林曉安"):
    h = env.patient(name, mock_ids)
    r = env.client.post("/api/visits", headers=h)
    assert r.status_code in (200, 201)
    return h, r.get_json()["visit_id"]


def _plan(env, h, vid, text, **extra):
    return env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": text, **extra})


def test_tc_api_06_blank_text_not_planned(env, mock_ids):
    h, vid = _start(env, mock_ids)
    for text in ("", "   ", "\n \t\n", None):
        r = _plan(env, h, vid, text, start_node=START)
        assert r.status_code == 400
    assert env.planner.calls == []


def test_tc_api_07_text_is_trimmed(env, mock_ids):
    h, vid = _start(env, mock_ids)
    seen = []
    env.planner._steps = [lambda pi: (seen.append(pi.today_text), __import__(
        "tests.integration.conftest", fromlist=["good_output"]).good_output(pi))[1]]
    r = _plan(env, h, vid, " 抽血 ", start_node=START)
    assert r.status_code == 200
    assert r.get_json()["status"] == "published"
    assert seen == ["抽血"]


def test_tc_api_08_no_start_defaults_to_entrance(env, mock_ids):
    """D-053(取代舊「沒有起點就請使用者選擇」)：預設起點為一樓正門。"""
    h, vid = _start(env, mock_ids)
    seen = []
    env.planner._steps = [lambda pi: (seen.append(pi.current_node), __import__(
        "tests.integration.conftest", fromlist=["good_output"]).good_output(pi))[1]]
    r = _plan(env, h, vid, "抽血")
    assert r.status_code == 200
    assert r.get_json()["status"] != "needs_start_selection"
    assert seen == ["N1_ENTRANCE"]  # TC-API-22


def test_tc_api_23_entrance_missing_asks_user(env, mock_ids, monkeypatch):
    import app as appmod
    monkeypatch.setattr(appmod, "DEFAULT_START_NODE", "N_NOT_EXIST")
    h, vid = _start(env, mock_ids)
    r = _plan(env, h, vid, "抽血")
    assert r.get_json()["status"] == "needs_start_selection"
    assert env.planner.calls == []


def test_tc_api_09_other_patients_visit(env, mock_ids):
    _, vid_a = _start(env, mock_ids, "林曉安")
    h_b = env.patient("陳志遠", mock_ids)
    r = _plan(env, h_b, vid_a, "抽血", start_node=START)
    assert r.status_code == 403
    assert env.planner.calls == []


def test_tc_api_10_proxy_plan(env, mock_ids):
    desk, patient = env.staff("STAFF-SD-01"), env.patient("黃宜蓁", mock_ids)
    vid = f"VISIT-{mock_ids['黃宜蓁']}"
    for blank in ("", "  "):
        r = env.client.post(f"/api/visits/{vid}/proxy-plan", headers=desk,
                            json={"text": blank, "start_node": START})
        assert r.status_code == 400
    assert env.planner.calls == []
    r = env.client.post(f"/api/visits/{vid}/proxy-plan", headers=desk,
                        json={"text": "看診後領藥", "start_node": START})
    assert r.status_code == 200 and r.get_json()["status"] == "published"
    mine = env.client.get(f"/api/visits/{vid}", headers=patient)
    assert mine.status_code == 200 and mine.get_json()["today_text"] == "看診後領藥"
    # 非服務台角色不能代填
    nurse = env.staff("STAFF-NS-01")
    r = env.client.post(f"/api/visits/{vid}/proxy-plan", headers=nurse, json={"text": "抽血", "start_node": START})
    assert r.status_code == 403


def test_tc_api_11_replan_supplement(env, mock_ids):
    h, vid = _start(env, mock_ids)
    assert _plan(env, h, vid, "抽血", start_node=START).status_code == 200
    calls = len(env.planner.calls)
    r = env.client.post(f"/api/visits/{vid}/replan", headers=h, json={"supplement": "   ", "start_node": START})
    assert r.status_code == 400 and len(env.planner.calls) == calls
    seen = []
    from tests.integration.conftest import good_output
    env.planner._steps = [lambda pi: (seen.append(pi.today_text), good_output(pi))[1]]
    r = env.client.post(f"/api/visits/{vid}/replan", headers=h,
                        json={"supplement": "想先去廁所", "start_node": START})
    assert r.status_code == 200 and r.get_json()["status"] == "published"
    assert seen == ["抽血\n想先去廁所"]


def test_tc_api_12_out_of_scope_supplement(env, mock_ids):
    from tests.integration.conftest import good_output, out_of_scope_output
    env.planner._steps = [good_output, out_of_scope_output]
    h, vid = _start(env, mock_ids)
    assert _plan(env, h, vid, "抽血", start_node=START).status_code == 200
    r = env.client.post(f"/api/visits/{vid}/replan", headers=h,
                        json={"supplement": "我是不是發燒了", "start_node": START})
    body = r.get_json()
    assert body["status"] == "out_of_scope"
    assert "服務台" in body["fallback"]["text"]
    assert "next_station" not in body


def _set_checker_mode(env, mode):
    rid = env.client.post("/api/staff/settings-changes", headers=env.staff("STAFF-ADMIN-01"),
                          json={"changes": {"checker_mode": mode}}).get_json()["request_id"]
    r = env.client.post(f"/api/staff/requests/{rid}/approve", headers=env.staff("STAFF-ADMIN-02"))
    assert r.status_code == 200


def test_agent_mode_without_key_does_not_publish(env, mock_ids):
    """檢查者模式為「只用專用 Agent」但沒有金鑰：拿不到檢查結果，不發布，重試用完後轉服務台(AC-03.6)。"""
    _set_checker_mode(env, "agent")
    h, vid = _start(env, mock_ids)
    r = _plan(env, h, vid, "抽血", start_node=START)
    body = r.get_json()
    assert r.status_code == 200 and body["status"] == "fallback"
    assert body["fallback"]["kind"] == "retries_exhausted"
    assert len(env.planner.calls) == 4  # 第一次＋重試 3 次(D-011)
