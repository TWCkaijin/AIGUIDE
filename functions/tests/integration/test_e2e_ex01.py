"""階段 10.1：以模擬病人跑完 TC-EX-01 全流程(登入→規劃→站點完成→再規劃)。

AI 以腳本化的假客戶端扮演(沒有真實金鑰)：先選「領藥」(違規)，再選「抽血」。
"""
from dataclasses import replace

from ai.claude_client import AiPlanResponse
from tests.integration.conftest import MOCK_DIR
from rules.service_desk import _shortest_paths
from rules.static_data import StaticData, load_raw

CLINIC = "N2_CLINIC"
SEEN: list = []  # 每次 AI 收到的候選


def _pick(station_id):
    static = StaticData.from_raw(load_raw(MOCK_DIR), version="v1")

    def step(plan_input):
        SEEN.append(tuple(plan_input.candidates))
        target = static.station_nodes[station_id]
        _, prev = _shortest_paths(static, plan_input.current_node, plan_input.patient["accessibility_need"])
        path = [target]
        while path[-1] != plan_input.current_node:
            path.append(prev[path[-1]])
        return AiPlanResponse({
            "next_station_id": station_id, "route_node_ids": list(reversed(path)),
            "explanation": "請依路線前往。", "walk_minutes_estimate": 2, "total_minutes_estimate": 30,
            "out_of_scope": False, "suggest_help": False}, "end_turn")
    return step


def test_tc_ex_01_full_flow(make_env, mock_ids):
    SEEN.clear()
    env = make_env([_pick("ST_PHARMACY"), _pick("ST_BLOOD_DRAW"), _pick("ST_REPORT_WAITING")])
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    state = env.client.application.config["STATE_GETTER"]()
    state.visits[vid].complete_step("STEP_REGISTRATION", 1.0)
    state.visits[vid].complete_step("STEP_CONSULT", 2.0)
    state.mirror_visit(vid)  # D-068：進度以 store 為準

    # 第 1～3 步：AI 先選「領藥」被擋下並記錄一筆錯誤，重新產生後選「抽血」發布
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "看診後抽血", "start_node": CLINIC})
    body = r.get_json()
    assert body["status"] == "published"
    assert body["next_station"] == {"id": "ST_BLOOD_DRAW", "name": "抽血站"}
    assert body["route_node_ids"][0] == CLINIC and body["route_node_ids"][-1] == "N2_BLOOD_DRAW"
    plan = env.store.get("ai_plans", body["plan_id"])
    assert [a.get("outcome") for a in plan["attempts"]][-1] == "published"
    assert len(plan["attempts"]) == 2 and plan["attempts"][0]["errors"]
    me = env.client.get("/api/me", headers=h).get_json()
    assert [s["done"] for s in me["itinerary"]] == [True, True, False, False, False, False]

    # 第 4 步：抽血完成後引導至報告等候區，候選仍沒有「領藥」
    state.visits[vid].complete_step("STEP_BLOOD_DRAW", 3.0)
    state.mirror_visit(vid)
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "看診後抽血"})
    body = r.get_json()
    assert body["status"] == "published" and body["next_station"]["name"] == "報告等候區"
    assert SEEN[0] == ("ST_BILLING", "ST_BLOOD_DRAW")  # 第 1 步候選恰為抽血、批價
    assert all("ST_PHARMACY" not in c for c in SEEN)
