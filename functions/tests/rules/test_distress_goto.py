"""D-072 不適偵測、D-073 直接前往(TC-DIS-01、TC-GO-01、TC-GO-03)。"""
from rules.distress import DISTRESS_TEXT, is_distress
from rules.go_to import direct_route, find_destination


def test_tc_dis_01_keywords():
    for t in ("我跌倒了", "我現在有點不舒服", "胸痛", "我快昏倒了", "好想吐", "頭暈"):
        assert is_distress(t), t
    for t in ("我要抽血", "我想去藥局", "我是A50", "", None):
        assert not is_distress(t), t
    assert "我需要求助" in DISTRESS_TEXT and "診斷" not in DISTRESS_TEXT


def test_tc_go_01_find_destination(static):
    n, name = find_destination(static, "我想去藥局")
    assert name == "藥局"
    assert find_destination(static, "帶我去一樓電梯廳")[1] == "一樓電梯廳"
    assert find_destination(static, "我想去藥局領藥") is None  # 還有就醫意圖詞
    assert find_destination(static, "我要看診") is None
    assert find_destination(static, "藥局在哪") is None  # 沒有前往動詞，不猜
    assert find_destination(static, "") is None


def test_tc_go_01_longest_name(static):
    # 「一樓服務台」與「一樓」類名稱同時出現時取最長者
    got = find_destination(static, "我想去一樓服務台")
    assert got is not None and got[1] == "一樓服務台"


def test_tc_go_03_route(static):
    r = direct_route(static, "N1_ENTRANCE", "N1_PHARMACY", accessibility_need=False)
    assert r.route[0] == "N1_ENTRANCE" and r.route[-1] == "N1_PHARMACY" and r.distance_m > 0
    same = direct_route(static, "N1_PHARMACY", "N1_PHARMACY", accessibility_need=False)
    assert same.same_place
    acc = direct_route(static, "N1_ENTRANCE", "N2_CLINIC", accessibility_need=True)
    for a, b in zip(acc.route, acc.route[1:]):
        assert static.edge_between(a, b).accessible
