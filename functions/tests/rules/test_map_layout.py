"""地圖示意座標與牆壁檢查(TC-MAP-01～03；D-050)。純幾何，與路線規則無關。"""
import json
from pathlib import Path

import pytest

from rules.map_layout import validate_layout

MOCK = Path(__file__).resolve().parents[3] / "mock_data_draft" / "hospital_map.json"

BASE = {
    "floors": [{"id": "1F", "name": "一樓"}, {"id": "2F", "name": "二樓"}],
    "nodes": [{"id": "A", "floor": "1F"}, {"id": "B", "floor": "1F"}, {"id": "C", "floor": "2F"}],
    "edges": [{"id": "E1", "from": "A", "to": "B"}, {"id": "E2", "from": "B", "to": "C", "vertical": True}],
    "layout": {
        "floors": {"1F": {"width": 400, "height": 300, "walls": [[200, 0, 200, 100], [200, 200, 200, 300]]},
                   "2F": {"width": 400, "height": 300, "walls": []}},
        "nodes": {"A": [100, 150], "B": [300, 150], "C": [100, 150]},
        "paths": {"E1": [[100, 150], [300, 150]]},
    },
}


def _copy(**changes):
    d = json.loads(json.dumps(BASE))
    for k, v in changes.items():
        d["layout"][k] = v
    return d


def test_tc_map_01_valid_layout_has_no_errors():
    assert validate_layout(BASE) == []


def test_tc_map_01_path_endpoints_and_vertical():
    bad = _copy(paths={"E1": [[100, 150], [250, 150]]})
    assert any("E1" in e and "終點" in e for e in validate_layout(bad))
    missing = _copy(paths={})
    assert any("E1" in e and "沒有" in e for e in validate_layout(missing))
    vertical = _copy(paths={"E1": BASE["layout"]["paths"]["E1"], "E2": [[300, 150], [100, 150]]})
    assert any("E2" in e for e in validate_layout(vertical))


def test_tc_map_02_path_crossing_wall_is_error():
    bad = _copy(paths={"E1": [[100, 150], [100, 50], [300, 50], [300, 150]]})
    assert any("E1" in e and "牆" in e for e in validate_layout(bad))


def test_tc_map_03_node_outside_or_too_close():
    out = _copy(nodes={"A": [100, 150], "B": [450, 150], "C": [100, 150]})
    assert any("B" in e and "畫布" in e for e in validate_layout(out))
    close = _copy(nodes={"A": [100, 150], "B": [120, 150], "C": [100, 150]},
                  paths={"E1": [[100, 150], [120, 150]]})
    assert any("距離" in e for e in validate_layout(close))


@pytest.mark.skipif(not MOCK.is_file(), reason="mock_data_draft/ 不存在(D-024)")
def test_tc_map_01_03_mock_data_draft():
    m = json.loads(MOCK.read_text(encoding="utf-8"))
    if "layout" not in m:
        pytest.fail("hospital_map.json 缺 layout(D-050)")
    assert validate_layout(m) == []


@pytest.mark.skipif(not MOCK.is_file(), reason="mock_data_draft/ 不存在(D-024)")
def test_tc_morgue_03_map_has_morgue():
    m = json.loads(MOCK.read_text(encoding="utf-8"))
    if not any(n["id"] == "N1_MORGUE" for n in m["nodes"]):
        pytest.skip("資料沒有 N1_MORGUE(D-071)")
    node = next(n for n in m["nodes"] if n["id"] == "N1_MORGUE")
    assert node["floor"] == "1F" and node["name"] == "太平間"
    e = next(e for e in m["edges"] if e["id"] == "E29")
    assert {e["from"], e["to"]} == {"N1_CORRIDOR_E", "N1_MORGUE"}
    assert validate_layout(m) == []
