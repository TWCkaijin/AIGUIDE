"""D-057：病人號碼等候估算與隨機叫號；D-058：抵達用語(TC-Q-01～03、TC-DONE-02 的規則部分)。"""
import random
import re

from rules.queue_mock import MockQueue
from rules.queue_wait import estimate_wait, is_arrival_phrase, parse_ticket


def test_parse_ticket_variants():
    assert parse_ticket("我是A50，我大概要等多久") == ("A", 50)
    assert parse_ticket("a-050") == ("A", 50)
    assert parse_ticket("我的號碼 B 7") == ("B", 7)
    assert parse_ticket("我今天要抽血") is None
    assert parse_ticket("第2站") is None


def test_estimate_wait_ok():
    r = estimate_wait("A031", ("A", 50), per_person=3)
    assert r.ok and r.ahead == 19 and r.minutes == 57
    assert "模擬叫號資料" in r.text and "A031" in r.text and "19" in r.text and "57" in r.text


def test_estimate_wait_passed_and_mismatch_and_nodata():
    assert not estimate_wait("A031", ("A", 20), per_person=3).ok
    assert "過號" in estimate_wait("A031", ("A", 20), per_person=3).text
    assert "號別" in estimate_wait("A031", ("B", 50), per_person=3).text
    assert "沒有叫號資料" in estimate_wait(None, ("A", 50), per_person=3).text


def test_estimate_wait_next_in_line():
    r = estimate_wait("A031", ("A", 31), per_person=3)
    assert r.ok and r.ahead == 0 and r.minutes == 0


def test_tc_q_03_roll_numbers_random_same_format():
    q = MockQueue({"S1": {"current_number": "A021"}, "S2": {"wait_minutes": 5}, "S3": {"current_number": "B7"}})
    seen = set()
    for seed in range(30):
        rolled = q.roll(random.Random(seed))
        assert set(rolled) == {"S1", "S3"}
        assert re.fullmatch(r"A\d{3}", rolled["S1"]) and 1 <= int(rolled["S1"][1:]) <= 60
        assert re.fullmatch(r"B\d{1}", rolled["S3"])  # 位數取樣板(B7 → 1 位)；範圍仍限 1～9 內
        seen.add(rolled["S1"])
    assert len(seen) > 5


def test_display_uses_override():
    q = MockQueue({"S1": {"wait_minutes": 5, "current_number": "A021"}})
    assert q.display("S1", current_number="A044").number_text == "A044"
    assert q.display("S1").number_text == "A021"


def test_arrival_phrases():
    for t in ("我到了", "已經到了", "我已抵達", "抽完血了", "看完診了", "完成了", "已完成"):
        assert is_arrival_phrase(t), t
    for t in ("我要抽血", "我是A50，要等多久", "到哪裡抽血", "請帶我去下一站"):
        assert not is_arrival_phrase(t), t
