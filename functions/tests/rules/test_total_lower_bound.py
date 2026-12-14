"""D-079：整趟估計不得小於步行＋等候(TC-TIME-LB-01～03)。"""
import pytest

from rules.queue_mock import MockQueue, format_total_estimate


@pytest.mark.parametrize("total, walk, wait, text", [
    (1, 1, 20, "21"),        # TC-TIME-LB-01 太短 → 下限
    (30, 1, 20, "30"),       # 夠長 → 照 AI
    (21, 1, 20, "21"),       # 剛好等於
    (1, 1.3, 20, "21.3"),    # 小數一位
    (5, None, 20, "20"),     # TC-TIME-LB-02 只有等候
    (2, 3, None, "3"),       # 只有步行
    (2, 0, None, "2"),       # 步行 ≤0 不計入、沒有等候 → 照 AI
    (2, None, None, "2"),    # 兩者都沒有 → 照 AI
])
def test_lower_bound(total, walk, wait, text):
    d = format_total_estimate(total, walk_minutes=walk, wait_minutes=wait)
    assert (d.text, d.tag) == (text, "AI 估計（原型示意）")


@pytest.mark.parametrize("total", [None, 0, -5])
def test_tc_time_lb_03_no_estimate(total):
    d = format_total_estimate(total, walk_minutes=1, wait_minutes=20)
    assert (d.text, d.tag) == ("暫無估計", None)


def test_wait_minutes_numeric():
    q = MockQueue({"A": {"wait_minutes": 12}, "B": {"current_number": "A01"}})
    assert q.wait_minutes("A") == 12
    assert q.wait_minutes("B") is None
    assert q.wait_minutes("Z") is None
