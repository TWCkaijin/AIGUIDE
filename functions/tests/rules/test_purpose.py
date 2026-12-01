"""D-062：就醫目的(一般門診／兵役體檢)與流程規則(TC-PUR-01～03)。"""
import copy

import pytest

from rules.candidates import applies, next_candidates
from rules.purpose import detect_purpose
from rules.static_data import StaticData


def test_tc_pur_01_detect_purpose():
    for t in ("我今天想要做兵役體檢", "役男體檢要去哪", "徵兵檢查", "來做兵役檢查"):
        assert detect_purpose(t) == "military", t
    for t in ("我要抽血", "做健康檢查", "我是A50", ""):
        assert detect_purpose(t) == "regular", t


def test_applies_purpose_rules():
    assert applies("always", [], "military") and applies("always", [], "regular")
    assert applies("purpose:military", [], "military") and not applies("purpose:military", [], "regular")
    assert applies("purpose:regular", [], "regular") and not applies("purpose:regular", [], "military")
    assert applies("order:EXAM_BLOOD", ["EXAM_BLOOD"])  # 舊呼叫方式仍可用(預設 regular)


def _static(raw):
    if not any(s["id"] == "STEP_MILITARY_EXAM" for s in raw["flow"]["steps"]):
        pytest.skip("資料沒有兵役體檢步驟(D-062)")
    return StaticData.from_raw(copy.deepcopy(raw), version="v1")


def test_tc_pur_02_candidates_by_purpose(raw):
    st = _static(raw)
    mil = next_candidates(st, orders=[], completed=set(), purpose="military")
    assert mil.stations == frozenset({"ST_MILITARY_EXAM"})
    reg = next_candidates(st, orders=[], completed=set(), purpose="regular")
    assert "ST_MILITARY_EXAM" not in reg.stations and "ST_REGISTRATION" in reg.stations
    done = next_candidates(st, orders=[], completed={"STEP_MILITARY_EXAM"}, purpose="military")
    assert done.stations == frozenset()


def test_tc_pur_03_dependency_check_uses_purpose(raw):
    from rules.dependency_check import check_dependencies
    st = _static(raw)
    assert check_dependencies(st, "ST_MILITARY_EXAM", orders=[], completed=set(), purpose="military").ok
    assert not check_dependencies(st, "ST_MILITARY_EXAM", orders=[], completed=set(), purpose="regular").ok
    assert not check_dependencies(st, "ST_CLINIC", orders=[], completed=set(), purpose="military").ok
