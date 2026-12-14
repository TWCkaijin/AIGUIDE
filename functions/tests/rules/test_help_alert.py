"""R-HELP 求助通報(TC-HELP-02～06；D-010、D-011 Q-30、D-086)。"""
from rules.help_alert import HelpBoard, build_help_alert, help_prompt, nearest_landmark
from rules.rbac import Account

UNIT_NURSE, UNIT_DESK = "UNIT_NURSING_STATION", "UNIT_SERVICE_DESK"


def test_tc_help_02_wheelchair_user_at_radiology(static, patients):
    a = build_help_alert(static, patients["陳志遠"], location=("station", "ST_RADIOLOGY")).to_dict()
    assert a["name"] == "陳志遠" and a["accessibility_need"] is True
    assert a["location_text"] == "放射檢查站"
    assert a["recipients"] == ["ALL_STAFF"]  # D-086
    assert a["age"] == 78 and a["sex"] == "男"
    assert a["orders"] == [{"id": "EXAM_CXR", "name": "胸部 X 光"}]


def test_tc_help_03_unknown_location(static, patients):
    a = build_help_alert(static, patients["林曉安"], location=None).to_dict()
    assert a["location_text"] == "位置待確認" and a["location"] is None and a["landmark"] is None


def test_tc_help_04_fields_for_staff(static, patients):
    """D-086：無障礙需求一律附上；附年齡、性別、醫囑名稱、行程進度；不附完整對話。"""
    a = build_help_alert(static, patients["林曉安"], location=("station", "ST_BLOOD_DRAW")).to_dict()
    assert a["accessibility_need"] is False
    assert a["age"] == 34 and a["sex"] == "女"
    assert a["orders"] == [{"id": "EXAM_BLOOD", "name": "抽血檢查"}]
    assert a["progress"] == {"confirmed": False, "done": 0, "total": 0, "next_station": None}
    for k in ("dialog", "conversation", "mock_id"):
        assert k not in a
    assert set(a) == {"name", "age", "sex", "orders", "accessibility_need", "progress",
                      "location", "location_text", "recipients", "landmark"}


def test_no_orders_is_empty_list(static, patients):
    a = build_help_alert(static, patients["黃宜蓁"], location=None).to_dict()
    assert a["orders"] == []


def test_unknown_order_falls_back_to_id(static, patients):
    p = {**patients["林曉安"], "orders": ["EXAM_UNKNOWN"]}
    assert build_help_alert(static, p, location=None).to_dict()["orders"] == [{"id": "EXAM_UNKNOWN", "name": "EXAM_UNKNOWN"}]


def test_progress_from_itinerary(static, patients):
    steps = [{"station_name": "掛號櫃台", "done": True}, {"station_name": "抽血站", "done": False},
             {"station_name": "門診區", "done": False}]
    a = build_help_alert(static, patients["林曉安"], location=None, itinerary=steps).to_dict()
    assert a["progress"] == {"confirmed": True, "done": 1, "total": 3, "next_station": "抽血站"}
    all_done = [{**x, "done": True} for x in steps]
    b = build_help_alert(static, patients["林曉安"], location=None, itinerary=all_done).to_dict()
    assert b["progress"] == {"confirmed": True, "done": 3, "total": 3, "next_station": None}


def test_segment_location_text(static, patients):
    a = build_help_alert(static, patients["林曉安"], location=("segment", "N2_CLINIC", "N2_CORRIDOR")).to_dict()
    assert a["location_text"] == "門診區→二樓中央走廊"


def test_tc_help_05_suggest_help_only_shows_button():
    board = HelpBoard()
    prompt = help_prompt({"suggest_help": True})
    assert prompt == {"show_button": True}
    assert board.alerts == []  # 不自動送出通報
    assert help_prompt({"suggest_help": False}) == {"show_button": False}


def test_tc_help_06_nearest_landmark(static):
    lm = nearest_landmark(static, "N1_RADIOLOGY", accessibility_need=True)
    assert lm.id == "LM_CLOCK"
    assert lm.route_node_ids == ("N1_RADIOLOGY", "N1_CORRIDOR_E", "N1_LOBBY", "N1_LANDMARK_CLOCK")
    assert lm.length_m == 45


def test_landmark_in_alert(static, patients):
    a = build_help_alert(static, patients["陳志遠"], location=("station", "ST_RADIOLOGY")).to_dict()
    assert a["landmark"]["id"] == "LM_CLOCK"


def test_landmark_equal_distance_uses_id_order(raw):
    from rules.static_data import StaticData
    for lm in raw["stations"]["landmarks"]:
        lm["node_id"] = "N1_LOBBY"  # 兩個地標同一個節點，距離相同
    s = StaticData.from_raw(raw, version="v1")
    assert nearest_landmark(s, "N1_ENTRANCE", accessibility_need=False).id == "LM_CLOCK"


def test_no_reachable_landmark_returns_none(raw):
    from rules.static_data import StaticData
    for e in raw["map"]["edges"]:
        e["open"] = False
    assert nearest_landmark(StaticData.from_raw(raw, version="v1"), "N1_RADIOLOGY", accessibility_need=False) is None


def test_board_visible_to_all_staff(static, patients):
    """D-086：四種員工角色都看得到；不認得的角色看不到。"""
    board = HelpBoard()
    alert = build_help_alert(static, patients["林曉安"], location=None)
    board.submit(alert)
    for acc in (Account("N1", "nursing_station"), Account("S1", "service_desk"),
                Account("D1", "department", department="檢驗科"), Account("A1", "nursing_admin")):
        assert board.visible_to(acc) == [alert]
    assert board.visible_to(Account("X", "patient")) == []


# ---- D-061：10 秒內沒有續報就消失(TC-HELP-10～11) ----
class _Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


def _alert(static, patients, name="林曉安"):
    return build_help_alert(static, patients[name], location=None)


def test_tc_help_10_expires_after_ttl(static, patients):
    from rules.rbac import Account
    clock = _Clock()
    board = HelpBoard(ttl=10, clock=clock)
    ns = Account("E30572", "nursing_station", None, frozenset())
    board.submit(_alert(static, patients), user_id="U1")
    clock.t = 9.9
    assert len(board.visible_to(ns)) == 1
    clock.t = 10.1
    assert board.visible_to(ns) == []


def test_tc_help_11_refresh_same_user_single_alert(static, patients):
    from rules.rbac import Account
    clock = _Clock()
    board = HelpBoard(ttl=10, clock=clock)
    ns = Account("E30572", "nursing_station", None, frozenset())
    board.submit(_alert(static, patients), user_id="U1")
    board.submit(_alert(static, patients, "陳志遠"), user_id="U2")
    clock.t = 8
    board.submit(_alert(static, patients), user_id="U1")
    clock.t = 17
    assert [a.name for a in board.visible_to(ns)] == ["林曉安"]  # U1 續報過，U2 已過期
    assert board.remaining("U1") == 1.0
    clock.t = 19
    assert board.visible_to(ns) == []
