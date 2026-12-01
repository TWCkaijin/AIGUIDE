"""D-064：各就醫流程從頭走到尾(TC-FLOW-02～06)。每一站都由使用者確認完成(D-058)，AI 以腳本化假客戶端代替。"""
import json

import pytest

from tests.integration.conftest import MOCK_DIR, good_output

TEXTS = {
    "checkup": ("林芷涵", "我今天要做自費健康檢查", ["ST_CHECKUP_DESK", "*4", "ST_CHECKUP_DESK"]),
    "vaccine": ("張嘉文", "我要打流感疫苗", ["ST_REGISTRATION", "ST_BILLING", "ST_VACCINE", "ST_VACCINE_OBS"]),
    "certificate": ("黃淑貞", "我要開診斷證明", ["ST_REGISTRATION", "ST_RECORDS", "ST_BILLING"]),
    "refill": ("陳萬福", "我來領慢性病連續處方箋", ["ST_BILLING", "ST_PHARMACY"]),
}


def _need(step_id):
    steps = json.loads((MOCK_DIR / "flow_dependencies.json").read_text(encoding="utf-8"))["steps"]
    if not any(s["id"] == step_id for s in steps):
        pytest.skip(f"資料沒有 {step_id}(D-064)")


@pytest.mark.parametrize("purpose", list(TEXTS))
def test_tc_flow_full_walkthrough(make_env, mock_ids, purpose):
    _need({"checkup": "STEP_CK_REPORT", "vaccine": "STEP_VAC_OBS", "certificate": "STEP_CERT_BILLING",
           "refill": "STEP_RF_PHARMACY"}[purpose])
    name, text, expected = TEXTS[purpose]
    env = make_env([good_output] * 12)
    h = env.patient(name, mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": text}).get_json()
    seen = []
    while r["status"] == "published":
        seen.append(r["next_station"]["id"])
        r = env.client.post(f"/api/visits/{vid}/complete", headers=h, json={}).get_json()
    assert r["status"] == "all_done", (seen, r)
    if purpose == "checkup":
        assert seen[0] == seen[-1] == "ST_CHECKUP_DESK" and len(seen) == 6
        assert set(seen[1:5]) == {"ST_BLOOD_DRAW", "ST_ECG", "ST_ULTRASOUND", "ST_RADIOLOGY"}
    else:
        assert seen == expected
    items = env.client.get("/api/me", headers=h).get_json()["itinerary"]
    assert items and all(i["done"] for i in items)


def test_tc_flow_06_regular_with_new_exams(make_env, mock_ids):
    _need("STEP_ECG")
    env = make_env([good_output] * 12)
    h = env.patient("蕭宇軒", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "我今天來看診"})
    items = [i["step_id"] for i in env.client.get("/api/me", headers=h).get_json()["itinerary"]]
    for sid in ("STEP_REGISTRATION", "STEP_CONSULT", "STEP_ECG", "STEP_ULTRASOUND", "STEP_URINE",
                "STEP_BILLING", "STEP_PHARMACY"):
        assert sid in items, sid
    assert not any(s.startswith(("STEP_CK_", "STEP_VAC_", "STEP_CERT_", "STEP_RF_")) for s in items)
