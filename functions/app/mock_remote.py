"""D-055：模擬資料(mock_data_draft/*.json)存在 Firestore 集合 mock_data，供正式環境讀回。

文件識別碼＝檔名，欄位 content＝JSON 字串(地圖座標含巢狀陣列，Firestore 不能直接存)。
"""
from __future__ import annotations

import json
from pathlib import Path

COLLECTION = "mock_data"
REQUIRED = ("hospital_map.json", "stations.json", "flow_dependencies.json", "exam_items.json",
            "patients.json", "accounts.json")


def export_to_store(directory, store) -> int:
    d = Path(directory)
    count = 0
    for p in sorted(d.glob("*.json")):
        text = p.read_text(encoding="utf-8")
        json.loads(text)  # 不是合法 JSON 就直接報錯
        store.set(COLLECTION, p.name, {"content": text})
        count += 1
    return count


def materialize_from_store(store, target) -> Path:
    docs = {}
    for name in REQUIRED + ("queue.json",):
        doc = store.get(COLLECTION, name)
        if doc is not None:
            docs[name] = doc["content"]
    if not docs:
        raise RuntimeError(f"Firestore 沒有集合 {COLLECTION}，請先執行 scripts/seed_mock_data.py")
    missing = [n for n in REQUIRED if n not in docs]
    if missing:
        raise RuntimeError(f"集合 {COLLECTION} 缺少必要檔案：{', '.join(missing)}")
    out = Path(target)
    out.mkdir(parents=True, exist_ok=True)
    for name, text in docs.items():
        (out / name).write_text(text, encoding="utf-8")
    return out
