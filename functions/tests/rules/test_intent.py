"""D-069：沒有指名目的的泛稱句(TC-INTENT-01)。"""
from rules.intent import INTENT_SUGGESTIONS, needs_intent
from rules.purpose import detect_purpose


def test_tc_intent_01_vague_sentences():
    for t in ("我剛到醫院，請帶我去下一站", "你好", "我第一次來，不太熟悉醫院", "請一步一步帶我走", "我到醫院了"):
        assert needs_intent(t), t
    for t in ("抽血", "我要打流感疫苗", "我今天要看診，下一步要去哪裡", "今天天氣", "我要做健康檢查",
              "我想領藥", "兵役體檢", "我是A50，要等多久", ""):
        assert not needs_intent(t), t


def test_suggestions_are_actionable():
    assert len(INTENT_SUGGESTIONS) >= 5
    assert all(not needs_intent(s) for s in INTENT_SUGGESTIONS)  # 建議句本身一定有明確意圖
    assert {detect_purpose(s) for s in INTENT_SUGGESTIONS} >= {"checkup", "vaccine", "certificate", "refill", "military"}
