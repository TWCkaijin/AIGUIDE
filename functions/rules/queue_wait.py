"""D-057：病人號碼等候估算；D-058：抵達用語偵測。全部由規則程式產生，不交給 AI(規則 4)。"""
from __future__ import annotations

import re
from dataclasses import dataclass

DEFAULT_MINUTES_PER_PERSON = 3  # D-057 開發端草擬，待小組核對
SOURCE_LABEL = "模擬叫號資料"

_TICKET = re.compile(r"(?<![A-Za-z])([A-Za-z])\s*-?\s*(\d{1,4})(?!\d)")
_ARRIVAL = re.compile(r"(我|已經|已|剛)?(到了|到囉|抵達|到達)|[完做看抽領批拍]+完.{0,3}了$|完成了?$|已完成|做完了|結束了")
_QUESTION_HINT = re.compile(r"[?？]|哪|怎麼|如何|多久|嗎|請帶|要去")


def parse_ticket(text: str):
    m = _TICKET.search(text or "")
    return (m.group(1).upper(), int(m.group(2))) if m else None


def is_arrival_phrase(text: str) -> bool:
    t = (text or "").strip()
    if not t or len(t) > 12 or _QUESTION_HINT.search(t) or parse_ticket(t):
        return False
    return bool(_ARRIVAL.search(t))


@dataclass(frozen=True)
class WaitAnswer:
    ok: bool
    text: str
    ahead: int | None = None
    minutes: int | None = None


def _split(number):
    m = re.fullmatch(r"([A-Za-z])\s*-?\s*(\d+)", number or "")
    return (m.group(1).upper(), int(m.group(2))) if m else None


def estimate_wait(current_number, ticket, *, per_person: int = DEFAULT_MINUTES_PER_PERSON) -> WaitAnswer:
    cur = _split(current_number)
    if cur is None:
        return WaitAnswer(False, "這一站目前沒有叫號資料，無法估算等候時間，請向現場人員詢問。")
    letter, num = ticket
    if letter != cur[0]:
        return WaitAnswer(False, f"您的號別 {letter} 與目前叫號 {current_number} 的號別不同，無法估算，請向現場人員詢問。")
    if num < cur[1]:
        return WaitAnswer(False, f"目前叫到 {current_number}，您的 {letter}{num:03d} 似乎已過號，請向櫃檯詢問。")
    ahead = num - cur[1]
    minutes = ahead * per_person
    return WaitAnswer(
        True,
        f"目前叫到 {current_number}，您的號碼是 {letter}{num:03d}，前面還有 {ahead} 人，"
        f"依每人約 {per_person} 分鐘估算，預計等候約 {minutes} 分鐘（{SOURCE_LABEL}）。",
        ahead, minutes)
