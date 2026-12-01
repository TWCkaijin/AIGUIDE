"""D-060：模擬資料上傳成正規的 Firestore 集合，並能組回原本的檔案(TC-MOCK-01～03、TC-DEP-01～02)。"""
import json
import re

import pytest

from app import create_app
from app.mock_remote import COLLECTIONS, REQUIRED, export_to_store, materialize_from_store
from app.store import MemoryStore
from tests.integration.conftest import MOCK_DIR, TEST_CODE

FAKE_WORDS = re.compile(r"模擬|草稿|測試|範例|情境")


@pytest.fixture(scope="module")
def seeded():
    if not (MOCK_DIR / "accounts.json").is_file():
        pytest.skip("mock_data_draft/ 不存在")
    store = MemoryStore()
    export_to_store(MOCK_DIR, store)
    return store


def _walk(v, path=""):
    yield path, v
    if isinstance(v, dict):
        for k, x in v.items():
            yield from _walk(x, f"{path}.{k}")
    elif isinstance(v, list):
        for i, x in enumerate(v):
            yield from _walk(x, f"{path}[{i}]")


def _clean(v):
    """去掉說明用的底線欄位(本機檔案可能還有)。"""
    if isinstance(v, dict):
        return {k: _clean(x) for k, x in v.items() if not k.startswith("_")}
    if isinstance(v, list):
        return [_clean(x) for x in v]
    return v


def test_tc_mock_01_collections_and_flat_documents(seeded):
    for name in ("floors", "nodes", "edges", "stations", "landmarks", "steps", "exams", "departments",
                 "staff", "patients", "queue", "config"):
        assert name in COLLECTIONS and seeded.list(name), name
    assert seeded.get("config", "hospital")["name"]
    assert seeded.get("nodes", "N1_ENTRANCE")["floor"] == "1F"
    assert {"x", "y"} <= set(seeded.get("nodes", "N1_ENTRANCE"))
    for coll in COLLECTIONS:
        for doc in seeded.list(coll):
            assert "content" not in doc
            for p, v in _walk(doc):
                if isinstance(v, list):
                    assert not any(isinstance(x, list) for x in v), f"{coll}{p} 有巢狀陣列"


def test_tc_mock_02_no_fake_markers(seeded):
    for coll in COLLECTIONS:
        for doc in seeded.list(coll):
            for p, v in _walk(doc):
                key = p.rsplit(".", 1)[-1]
                assert not key.startswith("_"), f"{coll}{p}"
                if isinstance(v, str) and key != "mock_id":
                    assert not FAKE_WORDS.search(v), f"{coll}{p} = {v}"


def test_tc_mock_03_roundtrip_equals_files(seeded, tmp_path):
    out = materialize_from_store(seeded, tmp_path / "m")
    for name in REQUIRED + ("queue.json",):
        a = json.loads((out / name).read_text(encoding="utf-8"))
        b = _clean(json.loads((MOCK_DIR / name).read_text(encoding="utf-8")))
        assert a == b, name


def test_tc_dep_01_app_boots_from_collections(seeded, tmp_path):
    app = create_app(store=seeded, mock_dir=tmp_path / "does-not-exist", test_code=TEST_CODE)
    c = app.test_client()
    assert c.get("/api/health").status_code == 200
    pid = seeded.list("patients")[0]["mock_id"]
    assert c.post("/api/auth/login", json={"mock_id": pid, "code": TEST_CODE}).status_code == 200


def test_tc_dep_02_missing_collection_is_an_error(tmp_path):
    with pytest.raises(RuntimeError, match="Firestore"):
        materialize_from_store(MemoryStore(), tmp_path / "m")
    store = MemoryStore()
    store.set("patients", "MOCK-AAAAAA", {"mock_id": "MOCK-AAAAAA", "name": "林小明", "order": 0})
    with pytest.raises(RuntimeError, match="staff"):
        materialize_from_store(store, tmp_path / "m2")
