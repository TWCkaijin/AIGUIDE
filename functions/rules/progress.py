"""R-PROGRESS：就醫進度(FR-05、FR-14、FR-17；D-013、D-014、D-031、D-032)。"""
from __future__ import annotations

from collections.abc import Collection, Iterable
from dataclasses import dataclass
from threading import RLock

from rules.notify import NotificationCenter


class EmptyTodayText(ValueError):
    """今日事務為空白或只有空白字元，視為沒有輸入(D-031、D-032)。"""


class NoExamSelected(ValueError):
    pass


class UnknownExam(ValueError):
    """檢查項目不在預先登錄的清單內(AC-14.2)。"""


@dataclass(frozen=True)
class ProgressResult:
    changed: bool
    needs_replan: bool


class Visit:
    def __init__(self, *, patient_id: str, user_id: str, orders: Iterable[str] = (),
                 registered_exams: Collection[str] = ()):
        self.patient_id = patient_id
        self.user_id = user_id
        self.lock = RLock()  # 同一就醫的規劃與完成可由病人、站務同時送出。
        self.timings: list[dict] = []
        self._orders: list[str] = list(orders)
        self._registered = frozenset(registered_exams)
        self.log: list[tuple[str, float]] = []
        self.today_text: str | None = None
        self.confirmed = False  # D-049：AI 規劃成功發布後才為 True，今日行程才顯示
        self.clarifying = False  # D-070：等待補充就醫目的，保留上一句供下次規劃
        self.purpose = "regular"  # D-062：regular／military，由規則程式從今日事務判斷
        self.last_station: str | None = None  # D-057/D-058：最近一次發布的下一站
        self.route_node_ids: tuple[str, ...] = ()  # D-067：到目前下一站的最近一次發布路線
        self.route_data_version: str | None = None
        self.queue_numbers: dict[str, str] = {}  # D-057：本次就醫隨機產生的目前叫號
        self.last_plan: dict | None = None  # D-068：最近一次的規劃結果，供病人端同步(含服務台代填)
        self.last_question: str | None = None  # D-075：AI 最近一次反問的問題，合併下一句時附上

    def state(self) -> dict:
        """D-068：完整狀態，供寫入 Firestore(不含巢狀陣列)。"""
        return {
            "patient_id": self.patient_id, "user_id": self.user_id, "orders": list(self._orders),
            "log": [{"step": a, "at": b} for a, b in self.log], "today_text": self.today_text,
            "confirmed": self.confirmed, "clarifying": self.clarifying, "purpose": self.purpose,
            "last_station": self.last_station,
            "route_node_ids": list(self.route_node_ids), "route_data_version": self.route_data_version,
            "queue_numbers": dict(self.queue_numbers), "last_plan": self.last_plan,
            "last_question": self.last_question,
            "timings": [{"from": t["segment"][0], "to": t["segment"][1], "start": t["start"], "end": t["end"]}
                        for t in self.timings],
        }

    def load_state(self, d: dict) -> None:
        self._orders = list(d.get("orders", self._orders))
        self.log = [(x["step"], x["at"]) for x in d.get("log", [])]
        self.today_text = d.get("today_text")
        self.confirmed = bool(d.get("confirmed", False))
        self.clarifying = bool(d.get("clarifying", False))
        self.purpose = d.get("purpose", "regular")
        self.last_station = d.get("last_station")
        self.route_node_ids = tuple(d.get("route_node_ids", ()))
        self.route_data_version = d.get("route_data_version")
        self.queue_numbers = dict(d.get("queue_numbers", {}))
        self.last_plan = d.get("last_plan")
        self.last_question = d.get("last_question")
        self.timings = [{"segment": (t["from"], t["to"]), "start": t["start"], "end": t["end"]}
                        for t in d.get("timings", [])]

    @property
    def orders(self) -> tuple[str, ...]:
        return tuple(self._orders)

    @property
    def completed(self) -> set[str]:
        return {s for s, _ in self.log}

    def set_today_text(self, text: str) -> str:
        stripped = (text or "").strip()
        if not stripped:
            raise EmptyTodayText()
        self.today_text = stripped
        return stripped

    def complete_step(self, step_id: str, at: float) -> ProgressResult:
        """站點人員登錄完成(模擬)。同一步驟只記一次，以最早時間為準(D-014)。"""
        for i, (s, t) in enumerate(self.log):
            if s == step_id:
                if at < t:
                    self.log[i] = (s, at)
                return ProgressResult(changed=False, needs_replan=False)
        self.log.append((step_id, at))
        return ProgressResult(changed=True, needs_replan=True)

    def add_orders(self, exam_ids: Iterable[str]) -> bool:
        """全部驗證通過才加入；回傳是否有新增。"""
        exam_ids = list(exam_ids)
        if not exam_ids:
            raise NoExamSelected()
        for e in exam_ids:
            if e not in self._registered:
                raise UnknownExam(e)
        new = [e for e in dict.fromkeys(exam_ids) if e not in self._orders]
        self._orders.extend(new)
        return bool(new)


def push_orders(visit: Visit, exam_ids: Iterable[str], *, notifier: NotificationCenter) -> bool:
    """模擬醫囑推送：有新增才送一則通知(只給該次就醫的使用者)。"""
    changed = visit.add_orders(exam_ids)
    if changed:
        notifier.send_schedule_updated(visit.user_id)
    return changed
