"""R-QUEUE：模擬叫號資料與時間欄位的顯示規則(FR-15、FR-16；D-007、D-026、D-034)。

(b) 預計等候時間、(c) 目前叫號是模擬資料；缺哪項就顯示「暫無資料」，不由 AI 補值。
(a)、(d) 是 AI 估計：沒有值、0 或負數都顯示「暫無估計」；大於 0 就顯示並附標示，不設上限。
"""
from __future__ import annotations

from collections.abc import Mapping
import re
from dataclasses import dataclass

NO_DATA_TEXT = "暫無資料"
NO_ESTIMATE_TEXT = "暫無估計"
MOCK_SOURCE_LABEL = "模擬叫號資料"
AI_ESTIMATE_TAG = "AI 估計（原型示意）"


@dataclass(frozen=True)
class QueueDisplay:
    wait_text: str
    number_text: str
    source_label: str = MOCK_SOURCE_LABEL


@dataclass(frozen=True)
class EstimateDisplay:
    text: str
    tag: str | None


class MockQueue:
    def __init__(self, data: Mapping[str, Mapping]):
        self._data = data

    def roll(self, rng) -> dict[str, str]:
        """D-057：每次就醫隨機產生各站「目前叫號」，字母與位數取自樣板，數字 1～60(位數不足時取最大值)。"""
        out = {}
        for sid, row in self._data.items():
            m = re.fullmatch(r"([A-Za-z])(\d+)", str(row.get("current_number", "")))
            if not m:
                continue
            width = len(m.group(2))
            n = rng.randint(1, min(60, 10 ** width - 1))
            out[sid] = f"{m.group(1)}{n:0{width}d}"
        return out

    def per_person_minutes(self, station_id: str, default: int) -> int:
        v = self._data.get(station_id, {}).get("minutes_per_person")
        return v if isinstance(v, int) and v > 0 else default

    def wait_minutes(self, station_id: str):
        """下一站的模擬等候分鐘數；沒有資料回傳 None(D-079 下限用)。"""
        v = self._data.get(station_id, {}).get("wait_minutes")
        return v if isinstance(v, (int, float)) and not isinstance(v, bool) else None

    def display(self, station_id: str, current_number: str | None = None) -> QueueDisplay:
        row = self._data.get(station_id, {})
        wait, number = row.get("wait_minutes"), current_number or row.get("current_number")
        return QueueDisplay(
            wait_text=NO_DATA_TEXT if wait is None else str(wait),
            number_text=NO_DATA_TEXT if number is None else str(number),
        )


def format_estimate(value) -> EstimateDisplay:
    if value is None or value <= 0:
        return EstimateDisplay(NO_ESTIMATE_TEXT, None)
    return EstimateDisplay(str(value), AI_ESTIMATE_TAG)


def _positive(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0


def format_total_estimate(total, *, walk_minutes, wait_minutes) -> EstimateDisplay:
    """D-079：整趟估計不得小於「步行估計＋下一站等候」(只計有資料的部分)；沒有值或 ≤0 照 D-026 顯示暫無估計。"""
    if not _positive(total):
        return format_estimate(total)
    parts = [v for v in (walk_minutes, wait_minutes) if _positive(v)]
    if parts:
        floor = round(sum(parts), 1)
        if total < floor:
            return format_estimate(int(floor) if floor == int(floor) else floor)
    return format_estimate(total)
