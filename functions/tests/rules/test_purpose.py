"""D-062、D-064：就醫目的與流程規則(TC-PUR-01～03、TC-FLOW-01)。"""
import copy

import pytest

from rules.candidates import applies, next_candidates
from rules.purpose import PURPOSES, detect_purpose
from rules.static_data import StaticData


def test_tc_flow_01_detect_purpose():
    cases = {
        "military": ("我今天想要做兵役體檢", "役男體檢要去哪", "徵兵檢查"),
        "checkup": ("我今天要做健康檢查", "來做自費健檢", "預約了健檢"),
        "vaccine": ("我要打流感疫苗", "來打預防針", "預防接種"),
        "certificate": ("我要開診斷證明", "想申請證明書"),
        "refill": ("我來領慢性病連續處方箋", "拿慢箋的藥", "我只領藥"),
        "morgue": ("太平間在哪裡", "我要去看遺體", "家屬來往生室"),
        "regular": ("我要抽血", "我是A50", "看完診後要領藥", ""),
    }
    for purpose, texts in cases.items():
        for t in texts:
            assert detect_purpose(t) == purpose, t
    assert set(PURPOSES) == set(cases)
    assert detect_purpose("兵役體檢前先做健康檢查") == "military"  # 先符合者為準
    assert detect_purpose("太平間 兵役") == "morgue"  # D-071：太平間排在最前


def test_applies_purpose_rules():
    assert applies("always", [], "military") and applies("always", [], "regular")
    assert applies("purpose:military", [], "military") and not applies("purpose:military", [], "regular")
    assert applies("purpose:regular", [], "regular") and not applies("purpose:regular", [], "vaccine")
    assert applies("order:EXAM_BLOOD", ["EXAM_BLOOD"])  # 舊呼叫方式仍可用(預設 regular)


def _static(raw, need="STEP_MILITARY_EXAM"):
    if not any(s["id"] == need for s in raw["flow"]["steps"]):
        pytest.skip(f"資料沒有 {need}(D-062、D-064)")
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


def test_tc_flow_02_checkup_order_and_report_gate(raw):
    st = _static(raw, "STEP_CK_REPORT")
    c0 = next_candidates(st, orders=[], completed=set(), purpose="checkup")
    assert c0.stations == frozenset({"ST_CHECKUP_DESK"})
    c1 = next_candidates(st, orders=[], completed={"STEP_CK_REG"}, purpose="checkup")
    assert len(c1.stations) == 4 and "ST_CHECKUP_DESK" not in c1.stations  # 四項檢查順序不限
    c2 = next_candidates(st, orders=[], completed={"STEP_CK_REG", "STEP_CK_BLOOD", "STEP_CK_ECG", "STEP_CK_US"},
                         purpose="checkup")
    assert c2.stations == frozenset({"ST_RADIOLOGY"})  # 報告解說要等四項都完成
    c3 = next_candidates(st, orders=[], completed={"STEP_CK_REG", "STEP_CK_BLOOD", "STEP_CK_ECG", "STEP_CK_US",
                                                   "STEP_CK_XRAY"}, purpose="checkup")
    assert c3.stations == frozenset({"ST_CHECKUP_DESK"})


def test_tc_morgue_02_candidates_by_purpose(raw):
    st = _static(raw, "STEP_MORGUE")
    m = next_candidates(st, orders=[], completed=set(), purpose="morgue")
    assert m.stations == frozenset({"ST_MORGUE"})
    reg = next_candidates(st, orders=[], completed=set(), purpose="regular")
    assert "ST_MORGUE" not in reg.stations
    assert next_candidates(st, orders=[], completed={"STEP_MORGUE"}, purpose="morgue").stations == frozenset()


def test_tc_morgue_04_not_in_suggestions():
    from rules.intent import INTENT_SUGGESTIONS
    assert all(detect_purpose(s) != "morgue" for s in INTENT_SUGGESTIONS)
