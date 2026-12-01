"""D-069：沒有指名要做什麼的泛稱句，由規則程式判斷(規則 4)，先請使用者說明意圖。"""
from __future__ import annotations

import re

from rules.purpose import PURPOSE_KEYWORDS

INTENT_WORDS = tuple(w for _, words in PURPOSE_KEYWORDS for w in words) + (
    "看診", "看醫生", "掛號", "回診", "門診", "抽血", "驗血", "驗尿", "尿液", "檢查", "檢驗", "X光", "x光", "斷層",
    "超音波", "心電圖", "領藥", "拿藥", "批價", "繳費", "報告", "預約", "復健", "住院", "出院")
_VAGUE = re.compile(r"剛到|到醫院|來醫院|到了醫院|下一站|下一步|帶我走|不熟|第一次來|你好|您好|哈囉|嗨|請問")
_NUMBERED = re.compile(r"[A-Za-z]\s*-?\s*\d")  # 含號碼(如 A50)的句子交給號碼規則

INTENT_PROMPT = "歡迎來到醫院！請告訴我您今天來做什麼，我才能為您安排路線。"
INTENT_SUGGESTIONS = (
    "我今天要看診", "我今天要做自費健康檢查", "我要打流感疫苗", "我要開診斷證明",
    "我來領慢性病連續處方箋", "我今天想要做兵役體檢",
)


def needs_intent(text: str | None) -> bool:
    t = (text or "").strip()
    if not t or _NUMBERED.search(t):
        return False
    if any(w in t for w in INTENT_WORDS):
        return False
    return bool(_VAGUE.search(t))
