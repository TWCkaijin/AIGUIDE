"""D-072：使用者說身體不適時，由規則程式偵測(規則 4)，不交給 AI。

命中就請使用者按「我需要求助」；不自動通報(AC-23.4)、不做任何診斷判斷(R6.1)。
詞表為開發端草擬，待小組核對；寧可誤報也不漏報。
"""
from __future__ import annotations

DISTRESS_WORDS = (
    "跌倒", "摔倒", "昏倒", "暈倒", "頭暈", "不舒服", "胸痛", "胸悶", "喘不過氣", "呼吸困難",
    "流血", "出血", "好痛", "很痛", "想吐", "噁心", "心悸", "救命",
)
DISTRESS_TEXT = "請先停下來，留在安全的地方。需要協助請按下方的「我需要求助」，護理站與服務台會派人前往。"


def is_distress(text: str | None) -> bool:
    t = text or ""
    return any(w in t for w in DISTRESS_WORDS)
