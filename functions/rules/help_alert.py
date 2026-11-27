"""R-HELP：求助通報(FR-23；D-010、D-011 Q-30)。

- 通報只含模擬姓名、必要時的無障礙需求、目前站點或導引路段(未掌握時標示「位置待確認」)；
  不含醫囑、年齡、性別與完整對話；送給護理站與服務台。
- LLM 的 suggest_help 只用來彈出按鈕，不自動送出通報；通報只在使用者按下按鈕後建立。
- 同時引導前往最近的顯眼地標：路徑最短，需無障礙者只算無障礙路段，等長依地標識別碼排序。
"""
from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from rules.rbac import Account
from rules.service_desk import _shortest_paths
from rules.static_data import StaticData

LOCATION_UNKNOWN_TEXT = "位置待確認"
UNIT_NURSING_STATION = "UNIT_NURSING_STATION"
UNIT_SERVICE_DESK = "UNIT_SERVICE_DESK"
RECIPIENTS = (UNIT_NURSING_STATION, UNIT_SERVICE_DESK)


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

    def to_dict(self) -> dict:
        d: dict = {
            "name": self.name,
            "location": self.location,
            "location_text": self.location_text,
            "recipients": list(self.recipients),
            "landmark": None if self.landmark is None else {
                "id": self.landmark.id, "name": self.landmark.name,
                "route_node_ids": list(self.landmark.route_node_ids), "length_m": self.landmark.length_m},
        }
        if self.accessibility_need:  # 有必要才附上(D-011 Q-30)
            d["accessibility_need"] = True
        return d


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


def build_help_alert(static: StaticData, patient: Mapping, *, location) -> HelpAlert:
    """location：None(位置不明)、("station", 站點 id) 或 ("segment", 起點節點, 終點節點)。"""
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
    return HelpAlert(patient["name"], need, loc_dict, text, RECIPIENTS, landmark)


def help_prompt(plan_output: Mapping) -> dict:
    """AI 回 suggest_help 時只決定是否彈出按鈕，不輸出任何判斷文字，也不建立通報(AC-23.4)。"""
    return {"show_button": bool(plan_output.get("suggest_help", False))}


class HelpBoard:
    def __init__(self):
        self.alerts: list[HelpAlert] = []

    def submit(self, alert: HelpAlert) -> None:
        self.alerts.append(alert)

    def visible_to(self, account: Account) -> list[HelpAlert]:
        unit = {"nursing_station": UNIT_NURSING_STATION, "service_desk": UNIT_SERVICE_DESK}.get(account.role)
        return [a for a in self.alerts if unit in a.recipients] if unit else []
