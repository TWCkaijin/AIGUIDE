"""D-062、D-064：就醫目的由規則程式從今日事務文字判斷(規則 4：每次結果都一樣的部分不交給 AI)。

關鍵詞由前往後比對，先符合的目的為準；都沒有符合就是一般門診 regular。
"""
from __future__ import annotations

PURPOSE_KEYWORDS: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("morgue", ("太平間", "遺體", "往生")),  # D-071
    ("military", ("兵役", "役男", "徵兵")),
    ("checkup", ("健康檢查", "健檢", "自費檢查")),
    ("vaccine", ("疫苗", "預防針", "預防接種", "打針")),
    ("certificate", ("診斷證明", "證明書")),
    ("refill", ("連續處方", "慢性病處方", "慢箋", "領慢性病藥", "只領藥", "直接領藥")),
)
PURPOSES = ("regular",) + tuple(p for p, _ in PURPOSE_KEYWORDS)
MILITARY_KEYWORDS = dict(PURPOSE_KEYWORDS)["military"]


def detect_purpose(text: str | None) -> str:
    t = text or ""
    for purpose, words in PURPOSE_KEYWORDS:
        if any(w in t for w in words):
            return purpose
    return "regular"
