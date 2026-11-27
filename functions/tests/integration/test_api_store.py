"""資料庫鏡射(TC-API-17；design.md 第 7.3 節、D-006)與 Hosting 煙霧測試(TC-API-18)。"""
import os

import pytest

START = "N1_REGISTRATION"


def test_tc_api_17_documents_written(env, mock_ids):
    h = env.patient("林曉安", mock_ids)
    vid = env.client.post("/api/visits", headers=h).get_json()["visit_id"]
    r = env.client.post(f"/api/visits/{vid}/plan", headers=h, json={"text": "抽血", "start_node": START})
    assert r.status_code == 200
    visit = env.store.get("visits", vid)
    assert visit["user_id"] == mock_ids["林曉安"] and visit["today_text"] == "抽血"
    plans = env.store.list("ai_plans")
    assert len(plans) == 1 and plans[0]["status"] == "published" and plans[0]["plan_input_digest"]
    sessions = env.store.list("guide_sessions")
    assert len(sessions) == 1 and sessions[0]["data_version"] == "v1"
    # 存下的 AI 輸入只有白名單欄位
    assert set(plans[0]["patient"]) <= {"name", "age", "sex", "orders", "accessibility_need"}


@pytest.mark.skipif(not os.environ.get("HOSTING_URL"), reason="未設定 HOSTING_URL(需在 Emulator 執行)")
def test_tc_api_18_hosting_smoke():
    import urllib.request
    base = os.environ["HOSTING_URL"].rstrip("/")
    with urllib.request.urlopen(f"{base}/api/health") as r:
        assert r.status == 200


@pytest.mark.skipif(not os.environ.get("FIRESTORE_EMULATOR_HOST"), reason="未在 Firestore Emulator 下執行")
def test_tc_api_17_firestore_store_roundtrip(mock_ids):
    """同一套 API 換成 FirestoreStore，文件確實寫進 Emulator。"""
    from google.cloud import firestore

    from ai.fake_client import FakePlannerClient
    from app import create_app
    from app.auth_tokens import LocalTokenService
    from app.store import FirestoreStore
    from tests.integration.conftest import MOCK_DIR, TEST_CODE, good_output

    store = FirestoreStore(firestore.Client(project="demo-aiguide"))
    app = create_app(store=store, token_service=LocalTokenService(), planner=FakePlannerClient([good_output]),
                     mock_dir=MOCK_DIR, test_code=TEST_CODE)
    c = app.test_client()
    token = c.post("/api/auth/login", json={"mock_id": mock_ids["林曉安"], "code": TEST_CODE}).get_json()["token"]
    h = {"Authorization": f"Bearer {token}"}
    vid = c.post("/api/visits", headers=h).get_json()["visit_id"]
    assert c.post(f"/api/visits/{vid}/plan", headers=h,
                  json={"text": "抽血", "start_node": START}).status_code == 200
    assert store.get("visits", vid)["today_text"] == "抽血"
    assert any(p["visit_id"] == vid for p in store.list("ai_plans"))
