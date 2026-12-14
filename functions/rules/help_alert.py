"""R-HELP：求助通報(FR-23；D-010、D-011 Q-30、D-086)。

- 通報含模擬姓名、年齡、性別、醫囑(檢查項目名稱)、無障礙需求(一律附上)、今日行程進度、
  目前站點或導引路段(未掌握時標示「位置待確認」)；不含完整對話；所有員工角色都看得到(D-086)。
- LLM 的 suggest_help 只用來彈出按鈕，不自動送出通報；通報只在使用者按下按鈕後建立。
- 同時引導前往最近的顯眼地標：路徑最短，需無障礙者只算無障礙路段，等長依地標識別碼排序。
"""
from __future__ import annotations

import time
from collections.abc import Mapping
from dataclasses import dataclass

from rules.rbac import ROLES, Account
from rules.service_desk import _shortest_paths
from rules.static_data import StaticData

LOCATION_UNKNOWN_TEXT = "位置待確認"
ALL_STAFF = "ALL_STAFF"
RECIPIENTS = (ALL_STAFF,)  # D-086：四種員工角色都收到


@dataclass(frozen=True)
class LandmarkGuide:
    id: str
    name: str
    route_node_ids: tuple[str, ...]
    length_m: int


@dataclass(frozen=True)
class HelpAlert:
    name: str
    accessibility_need: bool
    location: dict | None
    location_text: str
    recipients: tuple[str, ...]
    landmark: LandmarkGuide | None
    age: int | None = None
    sex: str | None = None
    orders: tuple[tuple[str, str], ...] = ()
    progress: tuple[bool, int, int, str | None] = (False, 0, 0, None)  # 已確認、已完成、總站數、下一站

    def to_dict(self) -> dict:
        confirmed, done, total, next_station = self.progress
        return {
            "name": self.name,
            "age": self.age,
            "sex": self.sex,
            "orders": [{"id": i, "name": n} for i, n in self.orders],
            "accessibility_need": self.accessibility_need,  # D-086：一律附上
            "progress": {"confirmed": confirmed, "done": done, "total": total, "next_station": next_station},
            "location": self.location,
            "location_text": self.location_text,
            "recipients": list(self.recipients),
            "landmark": None if self.landmark is None else {
                "id": self.landmark.id, "name": self.landmark.name,
                "route_node_ids": list(self.landmark.route_node_ids), "length_m": self.landmark.length_m},
        }


def nearest_landmark(static: StaticData, node: str, *, accessibility_need: bool) -> LandmarkGuide | None:
    if node not in static.node_names:
        return None
    dist, prev = _shortest_paths(static, node, accessibility_need)
    reachable = [lm for lm in static.landmarks if lm.node_id in dist]
    if not reachable:
        return None
    best = min(reachable, key=lambda lm: (dist[lm.node_id], lm.id))
    path = [best.node_id]
    while path[-1] != node:
        path.append(prev[path[-1]])
    return LandmarkGuide(best.id, best.name, tuple(reversed(path)), dist[best.node_id])


def itinerary_progress(itinerary) -> tuple[bool, int, int, str | None]:
    """itinerary：None(行程尚未確認)或依序的步驟 [{station_name, done}]。下一站＝第一個未完成步驟。"""
    if itinerary is None:
        return (False, 0, 0, None)
    steps = list(itinerary)
    pending = [s["station_name"] for s in steps if not s["done"]]
    return (True, len(steps) - len(pending), len(steps), pending[0] if pending else None)


def build_help_alert(static: StaticData, patient: Mapping, *, location, itinerary=None) -> HelpAlert:
    """location：None(位置不明)、("station", 站點 id) 或 ("segment", 起點節點, 終點節點)。
    itinerary：已確認的今日行程步驟(見 itinerary_progress)；None 表示尚未確認。"""
    need = bool(patient.get("accessibility_need", False))  # D-030
    loc_dict, text, node = None, LOCATION_UNKNOWN_TEXT, None
    if location is not None and location[0] == "station":
        node = static.station_nodes[location[1]]
        loc_dict = {"kind": "station", "station_id": location[1]}
        text = static.station_names[location[1]]
    elif location is not None and location[0] == "segment":
        node = location[1]
        loc_dict = {"kind": "segment", "from": location[1], "to": location[2]}
        text = f"{static.node_names[location[1]]}→{static.node_names[location[2]]}"
    landmark = nearest_landmark(static, node, accessibility_need=need) if node else None
    orders = tuple((o, static.exam_names.get(o, o)) for o in patient.get("orders", ()))
    return HelpAlert(patient["name"], need, loc_dict, text, RECIPIENTS, landmark,
                     age=patient.get("age"), sex=patient.get("sex"), orders=orders,
                     progress=itinerary_progress(itinerary))


def help_prompt(plan_output: Mapping) -> dict:
    """AI 回 suggest_help 時只決定是否彈出按鈕，不輸出任何判斷文字，也不建立通報(AC-23.4)。"""
    return {"show_button": bool(plan_output.get("suggest_help", False))}


class HelpBoard:
    """D-061：同一位病人只有一則通報；10 秒內沒有續報就消失。"""

    def __init__(self, *, ttl: float = 10, clock=time.time):
        self.ttl_seconds, self._clock = ttl, clock
        self._items: dict = {}  # 鍵：病人識別(沒給就用流水號) → [通報, 最後續報時間]
        self._seq = 0

    @property
    def alerts(self) -> list[HelpAlert]:
        self._purge(self.now())
        return [a for a, _ in self._items.values()]

    def now(self) -> float:
        """與通報到期時間使用同一時鐘的 epoch 秒數。"""
        return float(self._clock())

    def _purge(self, now: float) -> None:
        self._items = {k: v for k, v in self._items.items() if now - v[1] <= self.ttl_seconds}

    def submit(self, alert: HelpAlert, user_id=None) -> None:
        if user_id is None:
            self._seq += 1
            user_id = f"_anon{self._seq}"
        self._items[user_id] = [alert, self.now()]

    def remaining(self, user_id) -> float:
        item = self._items.get(user_id)
        return 0.0 if item is None else max(0.0, self.ttl_seconds - (self.now() - item[1]))

    def remove(self, user_id) -> None:
        self._items.pop(user_id, None)

    def visible_to(self, account: Account) -> list[HelpAlert]:
        return [a for a, _ in self.visible_items(account)]

    def visible_items(self, account: Account) -> list[tuple[HelpAlert, float]]:
        """回傳 (通報, 剩餘秒數)。"""
        return [(alert, remaining) for _, alert, remaining in self.visible_entries(account)]

    def visible_entries(self, account: Account, *, now: float | None = None) -> list[tuple[str, HelpAlert, float]]:
        if now is None:
            now = self.now()
        self._purge(now)
        if account.role not in ROLES:  # D-086：四種員工角色都看得到全部通報
            return []
        return [(uid, a, max(0.0, self.ttl_seconds - (now - t))) for uid, (a, t) in self._items.items()]
