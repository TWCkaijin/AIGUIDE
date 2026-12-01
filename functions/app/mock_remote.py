"""D-060：模擬資料(mock_data_draft/*.json)與 Firestore 正規集合的對應。

- 一個實體一份文件、一個欄位一個值；Firestore 不允許巢狀陣列，所以牆壁與折線座標存成物件。
- 說明用的底線欄位(_status、_basis…)不上傳；來源說明放 _meta/provenance。
- 啟動時由集合組回原本的檔案形狀，規則程式不必改。
"""
from __future__ import annotations

import json
from pathlib import Path

COLLECTIONS = ("floors", "nodes", "edges", "stations", "landmarks", "steps", "exams", "departments",
               "staff", "patients", "queue", "config")
REQUIRED = ("hospital_map.json", "stations.json", "flow_dependencies.json", "exam_items.json",
            "patients.json", "accounts.json")
_NEEDED_COLLECTIONS = ("floors", "nodes", "edges", "stations", "steps", "exams", "staff", "patients")
_CONFIG_LISTS = {"waiting_area_mapping": "waiting_areas", "alert_units": "alert_units",
                 "metric_segments": "metric_segments"}
_PROVENANCE = ("本資料為虛構的模擬資料，用於原型示範；內容與任何真實人員、院所無關。"
               "來源與待核對事項見專案 mock_data_draft/README.md、REVIEW.md、SOURCES.md。")


def _clean(v):
    if isinstance(v, dict):
        return {k: _clean(x) for k, x in v.items() if not k.startswith("_")}
    if isinstance(v, list):
        return [_clean(x) for x in v]
    return v


def _read(directory: Path, name: str):
    p = directory / name
    return _clean(json.loads(p.read_text(encoding="utf-8"))) if p.is_file() else None


def _put_list(store, coll: str, items, key: str = "id", keep_key: bool = False) -> int:
    for i, item in enumerate(items or []):
        doc = {k: v for k, v in item.items() if keep_key or k != key}
        store.set(coll, item[key], {**doc, "order": i})
    return len(items or [])


def export_to_store(directory, store) -> int:
    d = Path(directory)
    count = 0
    m = _read(d, "hospital_map.json") or {}
    lay = m.get("layout") or {}
    store.set("config", "hospital", {"name": m.get("hospital_name", "")})
    for i, f in enumerate(m.get("floors", [])):
        doc = {"name": f["name"], "order": i}
        sizes = (lay.get("floors") or {}).get(f["id"])
        if sizes:
            doc.update(width=sizes["width"], height=sizes["height"],
                       walls=[{"x1": w[0], "y1": w[1], "x2": w[2], "y2": w[3]} for w in sizes["walls"]])
        store.set("floors", f["id"], doc)
        count += 1
    for i, n in enumerate(m.get("nodes", [])):
        doc = {k: v for k, v in n.items() if k != "id"}
        if n["id"] in (lay.get("nodes") or {}):
            x, y = lay["nodes"][n["id"]]
            doc.update(x=x, y=y)
        store.set("nodes", n["id"], {**doc, "order": i})
        count += 1
    for i, e in enumerate(m.get("edges", [])):
        doc = {k: v for k, v in e.items() if k != "id"}
        if e["id"] in (lay.get("paths") or {}):
            doc["path"] = [{"x": p[0], "y": p[1]} for p in lay["paths"][e["id"]]]
        store.set("edges", e["id"], {**doc, "order": i})
        count += 1

    s = _read(d, "stations.json") or {}
    count += _put_list(store, "stations", s.get("stations"))
    count += _put_list(store, "landmarks", s.get("landmarks"))
    for key, name in _CONFIG_LISTS.items():
        if key in s:
            store.set("config", name, {"items": s[key]})
    count += _put_list(store, "steps", (_read(d, "flow_dependencies.json") or {}).get("steps"))
    count += _put_list(store, "exams", (_read(d, "exam_items.json") or {}).get("exam_items"))
    acc = _read(d, "accounts.json") or {}
    count += _put_list(store, "departments", acc.get("departments"))
    count += _put_list(store, "staff", acc.get("accounts"))
    count += _put_list(store, "patients", (_read(d, "patients.json") or {}).get("patients"), key="mock_id",
                       keep_key=True)
    q = (_read(d, "queue.json") or {}).get("queue") or {}
    for i, (sid, row) in enumerate(q.items()):
        store.set("queue", sid, {**row, "order": i})
        count += 1
    store.set("_meta", "provenance", {"note": _PROVENANCE})
    return count


def materialize_from_store(store, target) -> Path:
    if not any(store.list(c) for c in _NEEDED_COLLECTIONS):
        raise RuntimeError("Firestore 沒有模擬資料集合，請先執行 scripts/seed_mock_data.py")
    missing = [c for c in _NEEDED_COLLECTIONS if not store.list(c)]
    if missing:
        raise RuntimeError(f"Firestore 缺少必要集合：{', '.join(missing)}")

    out = Path(target)
    out.mkdir(parents=True, exist_ok=True)

    def entities(coll):
        rows = store.list_with_ids(coll)
        rows.sort(key=lambda r: r[1].get("order", 0))
        return [(i, {k: v for k, v in doc.items() if k != "order"}) for i, doc in rows]

    def write(name, data):
        (out / name).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    floors, nodes, edges = entities("floors"), entities("nodes"), entities("edges")
    hmap: dict = {"hospital_name": (store.get("config", "hospital") or {}).get("name", ""),
                  "floors": [{"id": i, "name": f["name"]} for i, f in floors],
                  "nodes": [{"id": i, **{k: v for k, v in n.items() if k not in ("x", "y")}} for i, n in nodes],
                  "edges": [{"id": i, **{k: v for k, v in e.items() if k != "path"}} for i, e in edges]}
    if any("x" in n for _, n in nodes):
        hmap["layout"] = {
            "floors": {i: {"width": f["width"], "height": f["height"],
                           "walls": [[w["x1"], w["y1"], w["x2"], w["y2"]] for w in f["walls"]]}
                       for i, f in floors if "walls" in f},
            "nodes": {i: [n["x"], n["y"]] for i, n in nodes if "x" in n},
            "paths": {i: [[p["x"], p["y"]] for p in e["path"]] for i, e in edges if "path" in e},
        }
    write("hospital_map.json", hmap)

    def with_id(coll, id_key="id"):
        return [{id_key: i, **doc} for i, doc in entities(coll)]

    stations: dict = {"stations": with_id("stations"), "landmarks": with_id("landmarks")}
    for key, name in _CONFIG_LISTS.items():
        doc = store.get("config", name)
        if doc is not None:
            stations[key] = doc["items"]
    write("stations.json", stations)
    write("flow_dependencies.json", {"steps": with_id("steps")})
    write("exam_items.json", {"exam_items": with_id("exams")})
    write("accounts.json", {"departments": with_id("departments"), "accounts": with_id("staff")})
    write("patients.json", {"patients": [doc for _, doc in entities("patients")]})
    if store.list("queue"):
        write("queue.json", {"queue": {i: doc for i, doc in entities("queue")}})
    return out
