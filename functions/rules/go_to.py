"""D-073：「我想去 XXX」直接指引，由規則程式處理(規則 4)，不呼叫 AI、不改就醫進度。

只比對地圖上有的名稱(站點名稱、節點名稱)，不猜別名。
"""
from __future__ import annotations

import re
from dataclasses import dataclass

from rules.intent import INTENT_WORDS
from rules.service_desk import _shortest_paths
from rules.static_data import StaticData

_GO = "想去|要去|想到|要到|帶我去|帶我到|前往|怎麼去|去|到"


@dataclass(frozen=True)
class DirectRoute:
    route: tuple[str, ...]
    distance_m: int
    same_place: bool = False
    reachable: bool = True


def find_destination(static: StaticData, text: str | None) -> tuple[str, str] | None:
    """回傳 (節點 ID, 地點名稱)；沒有「前往動詞＋地圖地點」或還有就醫意圖詞就回 None。"""
    t = (text or "").strip()
    if not t:
        return None
    names: dict[str, str] = {name: node for node, name in static.node_names.items()}
    for sid, name in static.station_names.items():
        node = static.station_nodes.get(sid)
        if node:
            names.setdefault(name, node)
    for name in sorted(names, key=len, reverse=True):
        m = re.search(rf"(?:{_GO})\s*{re.escape(name)}", t)
        if not m:
            continue
        rest = t[:m.start()] + t[m.end():]
        if any(w in rest for w in INTENT_WORDS):
            return None
        return names[name], name
    return None


def direct_route(static: StaticData, start: str, dest: str, *, accessibility_need: bool) -> DirectRoute:
    if start == dest:
        return DirectRoute((dest,), 0, same_place=True)
    dist, prev = _shortest_paths(static, start, accessibility_need)
    if dest not in dist:
        return DirectRoute((), 0, reachable=False)
    path = [dest]
    while path[-1] != start:
        path.append(prev[path[-1]])
    return DirectRoute(tuple(reversed(path)), dist[dest])
