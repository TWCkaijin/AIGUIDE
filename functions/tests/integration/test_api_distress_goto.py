"""D-072、D-073 的 API(TC-DIS-02、TC-GO-02、TC-GO-03)。"""
START = "N1_REGISTRATION"


def _visit(env, mock_ids, name="林曉安"):
    h = env.patient(name, mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    return h, vid


def _plan(env, h, vid, text, **extra):
    return env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": text, **extra}).get_json()


def test_tc_dis_02_need_help_without_ai(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    r = _plan(env, h, vid, "我跌倒了")
    assert r["status"] == "need_help" and "我需要求助" in r["message"]
    assert env.planner.calls == []
    assert env.client.get(f"/api/visits/{vid}", headers=h).get_json()["today_text"] in ("", None)


def test_tc_dis_02_during_plan_keeps_plan(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    first = _plan(env, h, vid, "抽血", start_node=START)
    assert first["status"] == "published"
    calls = len(env.planner.calls)
    r = _plan(env, h, vid, "我現在有點不舒服")
    assert r["status"] == "need_help" and len(env.planner.calls) == calls
    cur = env.client.get(f"/api/visits/{vid}/current-plan", headers=h).get_json()
    assert cur["next_station"]["id"] == first["next_station"]["id"]


def test_tc_go_02_direct_route_without_ai(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    r = _plan(env, h, vid, "我想去藥局", start_node="N1_ENTRANCE")
    assert r["status"] == "direct_route", r
    assert r["destination"]["name"] == "藥局"
    assert r["route_node_ids"][0] == "N1_ENTRANCE" and r["route_node_ids"][-1] == "N1_PHARMACY"
    assert r["distance_m"] > 0 and "藥局" in r["message"]
    assert env.planner.calls == []
    v = env.client.get(f"/api/visits/{vid}", headers=h).get_json()
    assert v["today_text"] in ("", None) and v["completed"] == []


def test_tc_go_02_keeps_existing_plan(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    first = _plan(env, h, vid, "抽血", start_node=START)
    r = _plan(env, h, vid, "我想去藥局")
    assert r["status"] == "direct_route" and r["route_node_ids"][0] == START
    cur = env.client.get(f"/api/visits/{vid}/current-plan", headers=h).get_json()
    assert cur["next_station"]["id"] == first["next_station"]["id"]


def test_tc_go_03_already_there(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    r = _plan(env, h, vid, "我想去藥局", start_node="N1_PHARMACY")
    assert r["status"] == "direct_route" and "已經在" in r["message"] and r["route_node_ids"] == ["N1_PHARMACY"]


def test_tc_go_02_flow_text_not_hijacked(env, mock_ids):
    h, vid = _visit(env, mock_ids)
    r = _plan(env, h, vid, "我想去藥局領藥", start_node=START)
    assert r["status"] != "direct_route"
