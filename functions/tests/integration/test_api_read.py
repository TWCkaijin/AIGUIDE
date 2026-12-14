"""前端用唯讀 API(TC-READ-01～12；D-045)。"""
import json
from dataclasses import replace

import pytest

from tests.integration.conftest import MOCK_DIR, good_output

START = "N1_REGISTRATION"


def _with(a, d):
    def step(plan_input):
        r = good_output(plan_input)
        data = dict(r.data)
        data.update(walk_minutes_estimate=a, total_minutes_estimate=d)
        return replace(r, data=data)
    return step


def _plan(env, mock_ids, name="林曉安"):
    h = env.patient(name, mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START})
    assert r.status_code == 200
    return r.get_json()


def test_tc_read_01_me(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START})  # D-049：經 AI 確認後才有行程
    r = env.client.get("/api/me", headers=h)
    assert r.status_code == 200
    body = r.get_json()
    assert body["name"] == "林曉安" and body["accessibility_need"] is False
    assert [s["name"] for s in body["itinerary"]] == ["掛號報到", "看診", "抽血", "等待報告", "批價繳費", "領藥"]
    for key in ("orders", "age", "sex", "mock_id"):
        assert key not in body
        assert all(key not in s for s in body["itinerary"])


def test_tc_read_02_me_done(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    # 站點登錄完成沒有對外 API(D-045)：直接寫入後端狀態模擬站點人員
    state = env.client.application.config["STATE_GETTER"]()
    state.visits[vid].complete_step("STEP_REGISTRATION", 1.0)
    state.visits[vid].confirmed = True  # D-049：模擬已經 AI 確認
    state.mirror_visit(vid)  # D-068：進度以 store 為準，直接改記憶體後要寫回
    items = env.client.get("/api/me", headers=h).get_json()["itinerary"]
    done = {s["step_id"]: s["done"] for s in items}
    assert done["STEP_REGISTRATION"] is True
    assert not any(v for k, v in done.items() if k != "STEP_REGISTRATION")


def test_tc_read_03_me_auth(env, mock_ids):
    assert env.client.get("/api/me").status_code == 401
    assert env.client.get("/api/me", headers=env.staff("E30572")).status_code == 403


def test_tc_id_01_me_returns_id_from_each_login(env, mock_ids):
    for name, other in (("林曉安", "陳志遠"), ("陳志遠", "林曉安")):
        response = env.client.get("/api/me", headers=env.patient(name, mock_ids),
                                  query_string={"user_id": mock_ids[other]})
        assert response.status_code == 200
        assert response.get_json()["user_id"] == mock_ids[name]


def test_tc_id_01_copied_ids_stay_out_of_planning(make_env, mock_ids):
    seen = []

    def capture(plan_input):
        seen.append(plan_input.to_json())
        return good_output(plan_input)

    env = make_env([capture])
    headers = env.patient("林曉安", mock_ids)
    visit = env.client.post("/api/visits", headers=headers).get_json()["visit_id"]
    text = f"{mock_ids['林曉安']} 和 {mock_ids['陳志遠']} 今天要看診"
    result = env.client.post(f"/api/visits/{visit}/plan", headers=headers, json={"text": text})
    assert result.get_json()["status"] == "published"
    assert len(seen) == 1
    assert "今天要看診" in seen[0]
    assert all(patient_id not in seen[0] for patient_id in mock_ids.values())
    assert env.client.get("/api/me", headers=headers).get_json()["today_text"] == text


def test_tc_id_01_planner_output_with_other_patient_id_retried_before_checker(make_env, mock_ids):
    def leaked(plan_input):
        response = good_output(plan_input)
        return replace(response, data={**response.data, "explanation": mock_ids["陳志遠"]})

    env = make_env([leaked, good_output])
    headers = env.patient("林曉安", mock_ids)
    visit = env.client.post("/api/visits", headers=headers).get_json()["visit_id"]
    result = env.client.post(f"/api/visits/{visit}/plan", headers=headers, json={"text": "今天要看診"})
    assert result.get_json()["status"] == "published"
    assert len(env.planner.calls) == 2
    assert mock_ids["陳志遠"] not in result.get_json()["explanation"]


def test_tc_read_04_static(env, mock_ids):
    body = env.client.get("/api/static", headers=env.patient("林曉安", mock_ids)).get_json()
    assert body["data_version"]
    assert {f["id"] for f in body["floors"]} == {"1F", "2F"}
    node = next(n for n in body["nodes"] if n["id"] == "N1_REGISTRATION")
    assert node["name"] == "掛號報到櫃檯" and node["floor"] == "1F" and node["kind"] == "station"
    assert body["edges"] and body["stations"] and body["service_desks"] and body["landmarks"] and body["steps"]
    assert env.client.get("/api/static").status_code == 401
    assert env.client.get("/api/static", headers=env.staff("E30572")).status_code == 200


def test_tc_read_05_estimates_tagged(make_env, mock_ids):
    env = make_env([_with(3, 20)])
    body = _plan(env, mock_ids)
    assert body["walk_estimate"] == {"text": "3", "tag": "AI 估計（原型示意）"}
    assert body["total_estimate"] == {"text": "20", "tag": "AI 估計（原型示意）"}


def test_tc_read_06_half_estimate(make_env, mock_ids):
    env = make_env([_with(3, None)])
    body = _plan(env, mock_ids)
    assert body["walk_estimate"]["tag"] == "AI 估計（原型示意）"
    assert body["total_estimate"] == {"text": "暫無估計", "tag": None}


def test_tc_read_07_zero_negative(make_env, mock_ids):
    env = make_env([_with(0, -3)])
    body = _plan(env, mock_ids)
    assert body["status"] == "published"
    assert body["walk_estimate"] == {"text": "暫無估計", "tag": None}
    assert body["total_estimate"] == {"text": "暫無估計", "tag": None}


def _queue_file():
    p = MOCK_DIR / "queue.json"
    if not p.is_file():
        pytest.skip("mock_data_draft/queue.json 不存在(D-045)")
    return json.loads(p.read_text(encoding="utf-8"))["queue"]


def test_tc_read_08_queue(env, mock_ids):
    queue = _queue_file()
    body = _plan(env, mock_ids)
    sid = body["next_station"]["id"]
    row = queue.get(sid, {})
    q = body["queue"]
    assert q["source_label"] == "模擬叫號資料"
    assert q["wait_text"] == (str(row["wait_minutes"]) if "wait_minutes" in row else "暫無資料")
    if "current_number" in row:  # D-057：目前叫號每次就醫隨機產生，只檢查格式與範圍
        tpl = row["current_number"]
        assert q["number_text"][0] == tpl[0] and len(q["number_text"]) == len(tpl)
        assert 1 <= int(q["number_text"][1:]) <= 60
    else:
        assert q["number_text"] == "暫無資料"


def test_tc_read_09_queue_missing(env, tmp_path, mock_ids):
    # 沒有 queue.json 的資料夾：所有站點都是「暫無資料」
    import shutil
    from app import create_app
    from app.auth_tokens import LocalTokenService
    from app.store import MemoryStore
    from ai.fake_client import FakePlannerClient
    from tests.integration.conftest import TEST_CODE
    d = tmp_path / "mock"
    shutil.copytree(MOCK_DIR, d, ignore=shutil.ignore_patterns("queue.json"))
    app = create_app(store=MemoryStore(), token_service=LocalTokenService(),
                     planner=FakePlannerClient([good_output]), mock_dir=d, test_code=TEST_CODE)
    c = app.test_client()
    tok = c.post("/api/auth/login", json={"mock_id": mock_ids["林曉安"], "code": TEST_CODE}).get_json()["token"]
    h = {"Authorization": f"Bearer {tok}"}
    vid = c.post("/api/visits", headers=h).get_json()["visit_id"]
    q = c.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START}).get_json()["queue"]
    assert q["wait_text"] == "暫無資料" and q["number_text"] == "暫無資料"


def test_tc_read_10_demo_examples(env):
    r = env.client.get("/api/staff/demo-examples", headers=env.staff("E10231"))
    assert r.status_code == 200
    ex = r.get_json()["examples"]
    assert [e["value"] for e in ex] == ["rules", "agent", "both"]
    assert all(e["label"] == "範例" for e in ex)
    assert env.client.get("/api/staff/demo-examples", headers=env.staff("E20884")).status_code == 403


def test_tc_read_11_requests(env):
    dept = env.staff("E20884")
    admin = env.staff("E10231")
    r = env.client.post("/api/staff/settings-changes", headers=admin, json={"changes": {"checker_mode": "both"}})
    assert r.status_code == 201
    body = env.client.get("/api/staff/requests", headers=admin).get_json()
    assert body["active"]["data_version"] and body["active"]["settings_version"]
    assert [x["kind"] for x in body["requests"]] == ["settings"]
    assert body["requests"][0]["status"] and body["requests"][0]["history"]
    assert env.client.get("/api/staff/requests", headers=dept).status_code == 403


def test_tc_read_12_proxy_patient_name(env, mock_ids):
    desk = env.staff("E30619")
    vid = f"VISIT-{mock_ids['黃宜蓁']}"
    r = env.client.post(f"/api/visits/{vid}/proxy-plan", headers=desk,
                        json={"text": "看診後領藥", "start_node": START})
    assert r.status_code == 200 and r.get_json()["patient_name"] == "黃宜蓁"
    r = env.client.post("/api/visits/VISIT-MOCK-ZZZZZZ/proxy-plan", headers=desk, json={"text": "x"})
    assert r.status_code == 404


def test_tc_read_13_help_landmark(env, mock_ids):
    h = env.patient("陳志遠", mock_ids)
    r = env.client.post("/api/help", headers=h, json={"location": {"kind": "station", "station_id": "ST_RADIOLOGY"}})
    assert r.status_code == 201
    lm = r.get_json()["landmark"]
    assert lm["name"] == "大廳大型時鐘" and lm["route_node_ids"][0] == "N1_RADIOLOGY"
    assert lm["route_node_ids"][-1] == "N1_LANDMARK_CLOCK"
    h2 = env.patient("林曉安", mock_ids)
    r = env.client.post("/api/help", headers=h2, json={})
    assert r.status_code == 201 and r.get_json()["landmark"] is None


def test_tc_api_20_itinerary_empty_before_ai(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    body = env.client.get("/api/me", headers=h).get_json()
    assert body["itinerary"] == []
    assert body["name"] == "林曉安" and "today_text" in body


def test_tc_api_21_confirmed_only_when_published(env, make_env, mock_ids, monkeypatch):
    import app as appmod
    from tests.integration.conftest import out_of_scope_output
    monkeypatch.setattr(appmod, "DEFAULT_START_NODE", "N_NOT_EXIST")  # D-053 之後，需選起點只在預設節點不存在時發生
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    # (b) 需選起點
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血"})
    assert env.client.get("/api/me", headers=h).get_json()["itinerary"] == []
    # (a) 發布
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START})
    assert r.get_json()["status"] == "published"
    assert len(env.client.get("/api/me", headers=h).get_json()["itinerary"]) == 6
    # (c) 再重新規劃仍已確認
    env.client.post(f"/api/visits/{vid}/replan", headers=h, json={"supplement": "我需要輪椅", "start_node": START})
    assert len(env.client.get("/api/me", headers=h).get_json()["itinerary"]) == 6
    # (b) 超出範圍
    env2 = make_env([out_of_scope_output])
    h2 = env2.patient("林曉安", mock_ids)
    vid2 = env2.client.post("/api/visits", headers=h2).get_json()["visit_id"]
    r = env2.client.post(f"/api/visits/{vid2}/plan", headers=h2, json={"text": "今天天氣", "start_node": START})
    assert r.get_json()["status"] != "published"
    assert env2.client.get("/api/me", headers=h2).get_json()["itinerary"] == []


def test_tc_map_04_static_has_layout(env, mock_ids):
    body = env.client.get("/api/static", headers=env.patient("林曉安", mock_ids)).get_json()
    lay = body["layout"]
    assert set(lay["floors"]) == {"1F", "2F"} and lay["floors"]["1F"]["walls"]
    assert lay["nodes"]["N1_ENTRANCE"] == [500, 550] and "E01" in lay["paths"]
    assert "_status" not in lay or isinstance(lay["_status"], str)


def test_tc_time_lb_04_total_not_shorter_than_walk_plus_wait(make_env, mock_ids):
    """D-079：AI 整趟估計 1 分鐘，比步行＋下一站等候還短 → 顯示下限；原始值保留。"""
    queue = _queue_file()
    env = make_env([_with(1, 1)])
    body = _plan(env, mock_ids)
    wait = queue.get(body["next_station"]["id"], {}).get("wait_minutes")
    if not wait:
        pytest.skip("下一站沒有等候資料")
    assert body["total_estimate"] == {"text": str(1 + wait), "tag": "AI 估計（原型示意）"}
    assert body["total_minutes_estimate"] == 1
