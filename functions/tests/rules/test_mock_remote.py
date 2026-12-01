"""D-055：模擬資料上傳到 Firestore 並讀回(TC-DEP-01～02)。"""
import json

import pytest

from app import create_app
from app.mock_remote import REQUIRED, export_to_store, materialize_from_store
from app.store import MemoryStore
from tests.integration.conftest import MOCK_DIR, TEST_CODE  # noqa: F401


def test_tc_dep_01_roundtrip_and_app_boots(tmp_path):
    if not (MOCK_DIR / "accounts.json").is_file():
        pytest.skip("mock_data_draft/ 不存在")
    store = MemoryStore()
    n = export_to_store(MOCK_DIR, store)
    assert n >= len(REQUIRED)
    out = materialize_from_store(store, tmp_path / "m")
    for name in REQUIRED:
        assert json.loads((out / name).read_text(encoding="utf-8")) == json.loads((MOCK_DIR / name).read_text(encoding="utf-8"))
    app = create_app(store=store, mock_dir=tmp_path / "does-not-exist", test_code=TEST_CODE)
    assert app.test_client().get("/api/health").status_code == 200
    ids = [p["mock_id"] for p in json.loads((MOCK_DIR / "patients.json").read_text(encoding="utf-8"))["patients"]]
    r = app.test_client().post("/api/auth/login", json={"mock_id": ids[0], "code": TEST_CODE})
    assert r.status_code == 200


def test_tc_dep_02_missing_collection_is_an_error(tmp_path):
    with pytest.raises(RuntimeError, match="mock_data"):
        materialize_from_store(MemoryStore(), tmp_path / "m")
    store = MemoryStore()
    store.set("mock_data", "patients.json", {"content": "{}"})
    with pytest.raises(RuntimeError, match="accounts.json"):
        materialize_from_store(store, tmp_path / "m2")
