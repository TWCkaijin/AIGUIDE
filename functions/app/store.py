"""資料庫存取：集合路徑為 "visits" 或 "notifications/{uid}/items" 這樣的字串(design.md 第 7.3 節)。

所有寫入都經過後端(Admin SDK)；MemoryStore 供測試與沒有 Emulator 時使用，
FirestoreStore 供 Emulator 與正式環境使用。
"""
from __future__ import annotations

import copy


class MemoryStore:
    def __init__(self):
        self._docs: dict[str, dict[str, dict]] = {}

    def set(self, collection: str, doc_id: str, data: dict) -> None:
        self._docs.setdefault(collection, {})[doc_id] = copy.deepcopy(data)

    def get(self, collection: str, doc_id: str) -> dict | None:
        doc = self._docs.get(collection, {}).get(doc_id)
        return copy.deepcopy(doc)

    def list(self, collection: str) -> list[dict]:
        return [copy.deepcopy(d) for _, d in sorted(self._docs.get(collection, {}).items())]

    def list_with_ids(self, collection: str) -> list[tuple[str, dict]]:
        return [(i, copy.deepcopy(d)) for i, d in sorted(self._docs.get(collection, {}).items())]


class FirestoreStore:
    def __init__(self, client=None):
        self._client = client  # 沒給就延後到第一次使用才建立：部署時分析程式碼不一定有憑證

    @property
    def _db(self):
        if self._client is None:
            from firebase_admin import firestore
            self._client = firestore.client()
        return self._client

    def set(self, collection: str, doc_id: str, data: dict) -> None:
        self._db.collection(collection).document(doc_id).set(data)

    def get(self, collection: str, doc_id: str) -> dict | None:
        snap = self._db.collection(collection).document(doc_id).get()
        return snap.to_dict() if snap.exists else None

    def list(self, collection: str) -> list[dict]:
        return [s.to_dict() for s in self._db.collection(collection).order_by("__name__").stream()]

    def list_with_ids(self, collection: str) -> list[tuple[str, dict]]:
        return [(s.id, s.to_dict()) for s in self._db.collection(collection).order_by("__name__").stream()]
