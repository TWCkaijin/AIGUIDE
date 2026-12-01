"""地圖示意座標、走廊折線與牆壁的檢查(D-050)。純幾何，只檢查資料彼此對得上，不判斷內容是否像真實醫院。"""
from __future__ import annotations

MIN_NODE_DISTANCE = 40


def _orient(a, b, c) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def _on_segment(a, b, p) -> bool:
    return min(a[0], b[0]) <= p[0] <= max(a[0], b[0]) and min(a[1], b[1]) <= p[1] <= max(a[1], b[1])


def segments_touch(p1, p2, q1, q2) -> bool:
    """兩線段相交或相碰(含端點、共線重疊)。"""
    d1, d2 = _orient(q1, q2, p1), _orient(q1, q2, p2)
    d3, d4 = _orient(p1, p2, q1), _orient(p1, p2, q2)
    if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and ((d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)):
        return True
    return ((d1 == 0 and _on_segment(q1, q2, p1)) or (d2 == 0 and _on_segment(q1, q2, p2))
            or (d3 == 0 and _on_segment(p1, p2, q1)) or (d4 == 0 and _on_segment(p1, p2, q2)))


def validate_layout(m: dict) -> list[str]:
    lay = m.get("layout")
    if lay is None:
        return ["沒有 layout"]
    errs: list[str] = []
    floors = lay.get("floors", {})
    nodes = {n["id"]: n for n in m["nodes"]}
    pos = lay.get("nodes", {})
    for nid, n in nodes.items():
        if nid not in pos:
            errs.append(f"節點 {nid} 沒有座標")
            continue
        f = floors.get(n["floor"])
        x, y = pos[nid]
        if f is None or not (0 <= x <= f["width"] and 0 <= y <= f["height"]):
            errs.append(f"節點 {nid} 的座標不在畫布內")
    by_floor: dict[str, list[str]] = {}
    for nid, n in nodes.items():
        if nid in pos:
            by_floor.setdefault(n["floor"], []).append(nid)
    for ids in by_floor.values():
        for i, a in enumerate(ids):
            for b in ids[i + 1:]:
                dx, dy = pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]
                if (dx * dx + dy * dy) ** 0.5 < MIN_NODE_DISTANCE:
                    errs.append(f"節點 {a} 與 {b} 距離小於 {MIN_NODE_DISTANCE}")
    paths = lay.get("paths", {})
    for e in m["edges"]:
        eid = e["id"]
        a, b = nodes[e["from"]], nodes[e["to"]]
        if e.get("vertical") or a["floor"] != b["floor"]:
            if eid in paths:
                errs.append(f"跨樓層路段 {eid} 不應有折線")
            continue
        p = paths.get(eid)
        if not p or len(p) < 2:
            errs.append(f"同層路段 {eid} 沒有折線")
            continue
        if list(p[0]) != list(pos.get(e["from"], [])) or list(p[-1]) != list(pos.get(e["to"], [])):
            errs.append(f"路段 {eid} 折線的起點或終點與節點座標不同")
        walls = floors.get(a["floor"], {}).get("walls", [])
        for s, t in zip(p, p[1:]):
            if any(segments_touch(s, t, (w[0], w[1]), (w[2], w[3])) for w in walls):
                errs.append(f"路段 {eid} 的折線穿過牆")
                break
    return errs
