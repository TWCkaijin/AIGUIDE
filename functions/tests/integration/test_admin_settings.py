"""D-067 生效設定與雙人簽核（TC-ADM-01、02）。"""
from pathlib import Path

import pytest


SETTINGS = "/api/staff/settings"
SUBMIT = "/api/staff/settings-changes"
STEP = {"id": "A", "name": "測試步驟", "station": "ST_REGISTRATION", "requires": [], "when": "always"}


def test_tc_adm_01_reads_effective_settings_and_prompt_text(env):
    admin = env.staff("E10231")
    r = env.client.get(SETTINGS, headers=admin)
    assert r.status_code == 200
    data = r.get_json()
    assert data["settings_version"] == "s1"
    settings = data["settings"]
    assert set(settings) == {"model", "effort", "checker_mode", "retry_limit", "call_timeout_seconds",
                             "max_tokens", "total_wait_cap_seconds", "tools", "prompts", "flow"}
    assert settings["flow"]["steps"] == env.client.get("/api/static", headers=admin).get_json()["steps"]
    prompts = Path(__file__).resolve().parents[2] / "prompts"
    assert settings["prompts"] == {
        name: (prompts / f"{name}.system.md").read_text(encoding="utf-8") for name in ["planner", "checker"]}
    assert settings["tools"]["mock_queue"] is True
    assert set(data["protected"]) == {"route_check", "whitelist", "scope_permission"}
    for uid in ("E20317", "E30572", "E30619"):
        assert env.client.get(SETTINGS, headers=env.staff(uid)).status_code == 403


def test_tc_adm_02_combined_changes_apply_only_after_other_admin_approves(env):
    admin = env.staff("E10231")
    original = env.client.get(SETTINGS, headers=admin).get_json()
    changes = {"prompts": {"planner": "測試規劃文字"}, "tools": {"mock_queue": False},
               "flow": {"steps": [STEP, {**STEP, "id": "B", "requires": ["A"], "when": "order:EXAM_BLOOD"}]}}
    sent = env.client.post(SUBMIT, json={"changes": changes}, headers=admin)
    assert sent.status_code == 201
    rid = sent.get_json()["request_id"]
    assert env.client.get(SETTINGS, headers=admin).get_json() == original
    approve = f"/api/staff/requests/{rid}/approve"
    assert env.client.post(approve, headers=admin).status_code == 403
    assert env.client.post(approve, headers=env.staff("E10458")).status_code == 200
    data = env.client.get(SETTINGS, headers=admin).get_json()
    assert data["settings_version"] == "s2"
    settings = data["settings"]
    assert settings["prompts"] == {**original["settings"]["prompts"], **changes["prompts"]}
    assert settings["tools"] == {**original["settings"]["tools"], **changes["tools"]}
    assert settings["flow"] == changes["flow"]


@pytest.mark.parametrize(("flow", "reason"), [
    (None, "steps"), ({"steps": {}}, "steps"), ({"steps": [None]}, "步驟"),
    ({"steps": [{**STEP, "name": ""}]}, "name"),
    ({"steps": [STEP, STEP]}, "重複"), ({"steps": [{**STEP, "requires": "A"}]}, "requires"),
    ({"steps": [{**STEP, "requires": ["不存在"]}]}, "前置"),
    ({"steps": [{**STEP, "requires": ["B"]}, {**STEP, "id": "B", "requires": ["A"]}]}, "循環"),
    ({"steps": [{**STEP, "station": "不存在"}]}, "站點"),
    ({"steps": [{**STEP, "when": "purpose:unknown"}]}, "when"),
    ({"steps": [{**STEP, "when": "order:unknown"}]}, "when"),
])
def test_tc_adm_02_rejects_invalid_flow_before_submission(env, flow, reason):
    admin = env.staff("E10231")
    r = env.client.post(SUBMIT, json={"changes": {"flow": flow}}, headers=admin)
    assert r.status_code == 400
    assert reason in r.get_json()["error"]
    assert not env.client.get("/api/staff/requests", headers=admin).get_json()["requests"]


@pytest.mark.parametrize("changes", [
    {"prompts": {}}, {"prompts": []}, {"prompts": {"planner": "  "}}, {"prompts": {"checker": 42}},
    {"prompts": {"other": "內容"}}, {"tools": {"mock_queue": "false"}}, {"tools": []},
    *[{"tools": {key: False}} for key in ("route_check", "whitelist", "scope_permission")],
])
def test_tc_adm_02_rejects_invalid_prompts_and_tools(env, changes):
    admin = env.staff("E10231")
    r = env.client.post(SUBMIT, json={"changes": changes}, headers=admin)
    assert r.status_code == 400
    assert r.get_json()["error"]


@pytest.mark.parametrize("extra_level", ["flow", "step"])
def test_tc_adm_02_reject_unknown_flow_fields(env, extra_level):
    staff = env.staff("E10231")
    flow = env.client.get("/api/staff/settings", headers=staff).json["settings"]["flow"]
    target = flow if extra_level == "flow" else flow["steps"][0]
    target["unknown_field"] = "測試"
    response = env.client.post("/api/staff/settings-changes", headers=staff, json={"changes": {"flow": flow}})
    assert response.status_code == 400
    assert response.json["error"]
