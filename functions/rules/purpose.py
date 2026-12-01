"""D-062：就醫目的由規則程式從今日事務文字判斷(規則 4：每次結果都一樣的部分不交給 AI)。"""
from __future__ import annotations

MILITARY_KEYWORDS = ("兵役", "役男", "徵兵")


def detect_purpose(text: str | None) -> str:
    t = text or ""
    return "military" if any(k in t for k in MILITARY_KEYWORDS) else "regular"
