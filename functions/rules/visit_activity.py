"""D-067：核查可登錄的站點、彙整已確認就醫的移動時間與完成率。"""
from __future__ import annotations

from rules.candidates import applies, next_candidates
from rules.metrics import IndicatorB, indicator_b, segment_stats
from rules.progress import Visit
from rules.static_data import StaticData


class StationConflict(ValueError):
    def __init__(self, reason: str, message: str):
        super().__init__(message)
        self.reason = reason


def required_steps(visit: Visit, static: StaticData):
    return [step for step in static.require_steps() if applies(step.when, visit.orders, visit.purpose)]


def available(visit: Visit, static: StaticData):
    return next_candidates(static, orders=visit.orders, completed=visit.completed, purpose=visit.purpose)


def visit_summary(vid: str, visit: Visit, static: StaticData, patient_name: str):
    steps = required_steps(visit, static)
    candidates = available(visit, static).stations
    target = visit.last_station if visit.last_station in candidates else min(candidates, default=None)
    return {"visit_id": vid, "patient_name": patient_name, "purpose": visit.purpose,
            "next_station": {"id": target, "name": static.station_names[target]} if target else None,
            "completed": sum(s.id in visit.completed for s in steps), "total": len(steps)}


def start_segment(visit: Visit, static: StaticData, start_node: str, station: str, at: float):
    # 正門等一般節點沒有站點代號，保留節點本身的代號和名稱。
    origin = next((sid for sid, node in static.station_nodes.items() if node == start_node), start_node)
    visit.timings.append({"segment": (origin, station), "start": at, "end": None})


def complete_station(visit: Visit, static: StaticData, station: str, at: float):
    steps = [s for s in required_steps(visit, static) if s.station == station]
    if not visit.confirmed or not steps:
        raise StationConflict("wrong_station", "這個站點不在本次已確認的行程中。")
    if all(s.id in visit.completed for s in steps):
        raise StationConflict("already_done", "這個站點的步驟已登錄完成。")
    candidates = available(visit, static)
    if station not in candidates.stations:
        raise StationConflict("prerequisite_missing", "這一站需要的前置步驟尚未完成。")

    # 同站可能有同時可做的檢查，也可能含有日後才可做的步驟（例如健檢報告）。
    for step in steps:
        if step.id in candidates.steps:
            visit.complete_step(step.id, at)

    if visit.timings:
        last = visit.timings[-1]
        origin, target = last["segment"]
        if last["end"] is None and target == station:
            last["end"] = at
        else:
            # 從上一個已抵達站點（或未走完路段的起點）到實際登錄站點，缺開始時間。
            origin = target if last["end"] is not None else origin
            visit.timings.append({"segment": (origin, station), "start": None, "end": at})
    visit.last_station = None
    visit.route_node_ids = ()


def metrics_snapshot(visits, static: StaticData):
    totals = IndicatorB(0, 0, 0)
    timings = []
    for visit in visits:
        with visit.lock:
            if not visit.confirmed:
                continue
            required = {s.id: s.requires for s in required_steps(visit, static)}
            result = indicator_b(required, visit.log, cancelled=set())
            totals.numerator += result.numerator
            totals.denominator += result.denominator
            totals.missing_log_count += result.missing_log_count
            # 正在走的路段還沒有結果；下一次發布取代它，才可計為中止。
            completed_or_replaced = visit.timings[:-1] if visit.last_station else visit.timings
            timings.extend(completed_or_replaced)

    names = {**static.node_names, **static.station_names}
    segments = [{"from": origin, "to": target, "from_name": names.get(origin, origin),
                 "to_name": names.get(target, target),
                 "avg_seconds": float(stat.average_seconds) if stat.valid_count else None,
                 "valid": stat.valid_count, "missing": stat.missing_count, "aborted": stat.aborted_count}
                for (origin, target), stat in sorted(segment_stats(timings).items())]
    return {"indicator_a": segments, "indicator_b": {"numerator": totals.numerator,
            "denominator": totals.denominator, "missing_log_count": totals.missing_log_count,
            "rate_percent": float(totals.rate_percent) if totals.denominator else None}}
