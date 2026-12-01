"""階段 8 整合測試共用夾具：Flask 測試客戶端＋記憶體資料庫＋假的 AI 客戶端(D-043)。"""
import json
from pathlib import Path

import pytest

from ai.claude_client import AiPlanResponse
from ai.fake_client import FakePlannerClient
from rules.service_desk import _shortest_paths
from rules.static_data import StaticData, load_raw

MOCK_DIR = Path(__file__).resolve().parents[3] / "mock_data_draft"
TEST_CODE = "TEST-CODE-ONLY"  # 測試專用，不是真實的固定測試碼


@pytest.fixture(scope="session", autouse=True)
def _need_mock_dir():
    if not (MOCK_DIR / "accounts.json").is_file():
        pytest.skip("mock_data_draft/ 不存在或缺 accounts.json(D-037、D-042)")


@pytest.fixture(autouse=True)
def _no_real_api_key(monkeypatch):
    """整合測試一律視為「沒有金鑰」：不論本機環境變數或 .secret.local 有沒有，結果都一樣，也不會誤打真實 API。"""
    import app as app_module

    real = app_module._read_secret
    monkeypatch.setattr(app_module, "_read_secret", lambda name: None if name == "ANTHROPIC_API_KEY" else real(name))


@pytest.fixture(scope="session")
def mock_ids():
    data = json.loads((MOCK_DIR / "patients.json").read_text(encoding="utf-8"))
    return {p["name"]: p["mock_id"] for p in data["patients"]}


def good_output(plan_input) -> AiPlanResponse:
    """依輸入產生合法的導引：挑第一個候選站點，走最短路線。"""
    static = StaticData.from_raw(load_raw(MOCK_DIR), version="v1")
    station = plan_input.candidates[0]
    target = static.station_nodes[station]
    _, prev = _shortest_paths(static, plan_input.current_node, plan_input.patient["accessibility_need"])
    path = [target]
    while path[-1] != plan_input.current_node:
        path.append(prev[path[-1]])
    return AiPlanResponse({
        "next_station_id": station, "route_node_ids": list(reversed(path)),
        "explanation": "請依路線前往下一站。", "walk_minutes_estimate": 3, "total_minutes_estimate": 20,
        "out_of_scope": False, "suggest_help": False}, "end_turn")


def out_of_scope_output(plan_input) -> AiPlanResponse:
    return AiPlanResponse({
        "next_station_id": "", "route_node_ids": [], "explanation": "", "walk_minutes_estimate": None,
        "total_minutes_estimate": None, "out_of_scope": True, "suggest_help": False}, "end_turn")


class Env:
    def __init__(self, client, planner, store, tokens):
        self.client, self.planner, self.store, self.tokens = client, planner, store, tokens

    def patient(self, name, mock_ids):
        r = self.client.post("/api/auth/login", json={"mock_id": mock_ids[name], "code": TEST_CODE})
        assert r.status_code == 200, r.get_json()
        return {"Authorization": f"Bearer {r.get_json()['token']}"}

    def staff(self, account_id):
        r = self.client.post("/api/staff/login", json={"account_id": account_id, "code": TEST_CODE})
        assert r.status_code == 200, r.get_json()
        return {"Authorization": f"Bearer {r.get_json()['token']}"}


@pytest.fixture
def make_env():
    from app import create_app
    from app.auth_tokens import LocalTokenService
    from app.store import MemoryStore

    def build(steps=None):
        planner = FakePlannerClient(steps if steps is not None else [good_output] * 5)
        store, tokens = MemoryStore(), LocalTokenService()
        app = create_app(store=store, token_service=tokens, planner=planner, mock_dir=MOCK_DIR,
                         test_code=TEST_CODE)
        return Env(app.test_client(), planner, store, tokens)
    return build


@pytest.fixture
def env(make_env):
    return make_env()


@pytest.fixture
def test_code():
    return TEST_CODE
