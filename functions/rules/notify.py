"""R-NOTIFY：站內通知(D-013、D-015、AC-14.3、AC-20.5)。

- 醫囑推送使行程變更：只通知該次就醫的使用者，文案固定，不列出醫囑內容。
- 路線或站點變動：同一導引工作階段、同一發布版本只推送一次。
"""
from __future__ import annotations

from dataclasses import dataclass, field, replace
from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

SCHEDULE_UPDATED_TEXT = "今日行程已更新，請確認下一站"  # D-013
# 路線變動通知的文案，規格沒有指定；暫沿用 D-013 的文案，D-041。
ROUTE_CHANGED_TEXT = SCHEDULE_UPDATED_TEXT


@dataclass(frozen=True)
class Notification:
    user_id: str
    kind: str  # schedule_updated / route_changed
    text: str
    session_id: str | None = None
    version: str | None = None
    id: str = field(default_factory=lambda: uuid4().hex)
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    dismissed: bool = False

    def patient_view(self) -> dict:
        return {"id": self.id, "kind": self.kind, "text": self.text, "created_at": self.created_at}


class NotificationCenter:
    def __init__(self):
        self._items: dict[str, Notification] = {}
        self._sent_keys: set[tuple[str, str]] = set()
        self._lock = Lock()

    def send_schedule_updated(self, user_id: str) -> Notification:
        n = Notification(user_id, "schedule_updated", SCHEDULE_UPDATED_TEXT)
        with self._lock:
            self._items[n.id] = n
        return n

    def send_route_changed(self, user_id: str, session_id: str, version: str) -> Notification | None:
        key = (session_id, version)
        with self._lock:
            if key in self._sent_keys:
                return None
            n = Notification(user_id, "route_changed", ROUTE_CHANGED_TEXT, session_id, version)
            self._items[n.id] = n
            self._sent_keys.add(key)
            return n

    def items_for(self, user_id: str) -> list[Notification]:
        return [n for n in self.all_items() if n.user_id == user_id]

    def all_items(self) -> list[Notification]:
        with self._lock:
            return list(self._items.values())

    def dismiss(self, user_id: str, notification_id: str) -> None:
        with self._lock:
            n = self._items.get(notification_id)
            if n is None or n.user_id != user_id:
                raise KeyError(notification_id)
            self._items[n.id] = replace(n, dismissed=True)
