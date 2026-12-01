"""Flask app：只負責路由與輸入驗證，業務邏輯放在 rules/ 與 ai/(design.md 第 7.5 節、D-043)。"""
from __future__ import annotations

import hmac
import json
import os
import random
import time
from dataclasses import asdict
from functools import wraps
from pathlib import Path

from flask import Flask, g, jsonify, request

from ai.agent_checker import make_agent_checker
from ai.claude_client import AiPlanResponse, AiUnavailable, ClaudePlannerClient, default_sdk
from rules import auth_mock
from rules.candidates import next_candidates
from rules.purpose import detect_purpose
from rules.help_alert import HelpBoard, build_help_alert, help_prompt
from rules.notify import NotificationCenter
from rules.output_guard import GuardContext
from rules.plan_pipeline import CheckUnavailable, PlanInput, run_plan
from rules.candidates import applies
from rules.demo_drafts import list_examples
from rules.progress import EmptyTodayText, NoExamSelected, UnknownExam, Visit, push_orders
from rules.queue_mock import MockQueue, format_estimate
from rules.queue_wait import DEFAULT_MINUTES_PER_PERSON, estimate_wait, is_arrival_phrase, parse_ticket

# D-053：第一次提問且沒有起點、沒有確認站點時，預設在一樓正門
DEFAULT_START_NODE = "N1_ENTRANCE"
from rules.rbac import (
    Account, Forbidden, approve_request, authorize, reject_request, submit_data_change,
    submit_settings_change, visible_tabs,
)
from rules.rule_checker import make_rule_checker
from rules.service_desk import make_desk_fallback
from rules.static_data import load_raw
from rules.versioning import VersionStore
from rules.whitelist import build_llm_patient

_ROOT = Path(__file__).resolve().parents[2]
_PROMPTS = Path(__file__).resolve().parents[1] / "prompts"
_SECRET_FILE = Path(__file__).resolve().parents[1] / ".secret.local"


def _read_secret(name: str) -> str | None:
    """先讀環境變數，再讀不進版控的 functions/.secret.local。"""
    if os.environ.get(name):
        return os.environ[name]
    if _SECRET_FILE.is_file():
        for line in _SECRET_FILE.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith(f"{name}="):
                return line.split("=", 1)[1].strip() or None
    return None


def _prompt(settings, name: str) -> str:
    """版本化的提示詞(D-011)優先；沒有改過就用規格原文的提示詞檔。"""
    return settings.prompts.get(name) or (_PROMPTS / f"{name}.system.md").read_text(encoding="utf-8")


class UnavailablePlanner:
    """階段 7 接上真實客戶端之前的預設：一律當作 AI 無法連線，改走服務台備援。"""

    def plan(self, plan_input, *, timeout_seconds, max_tokens) -> AiPlanResponse:
        raise AiUnavailable("尚未接上 AI 客戶端")


class _State:
    def __init__(self, mock_dir, test_code, store):
        self.raw = load_raw(mock_dir)
        self.versions = VersionStore(self.raw)
        self.patients = {p["mock_id"]: p for p in
                         json.loads((Path(mock_dir) / "patients.json").read_text(encoding="utf-8"))["patients"]}
        accounts = json.loads((Path(mock_dir) / "accounts.json").read_text(encoding="utf-8"))["accounts"]
        self.accounts = {a["id"]: Account(a["id"], a["role"], a.get("department"),
                                          frozenset(a.get("permissions", []))) for a in accounts}
        queue_file = Path(mock_dir) / "queue.json"  # 草稿(D-045)；缺檔時所有站點顯示「暫無資料」
        self.queue = MockQueue(json.loads(queue_file.read_text(encoding="utf-8")).get("queue", {})
                               if queue_file.is_file() else {})
        self.test_code = test_code
        self.store = store
        self.notifier = NotificationCenter()
        self.help_board = HelpBoard()
        self.help_alert_ids: dict[str, str] = {}
        self.visits: dict[str, Visit] = {}
        self.visit_texts: dict[str, str | None] = {}
        self._seq = 0

    def next_id(self, prefix: str) -> str:
        self._seq += 1
        return f"{prefix}-{self._seq}"

    def visit_id(self, mock_id: str) -> str:
        return f"VISIT-{mock_id}"

    def get_or_create_visit(self, mock_id: str) -> tuple[str, Visit]:
        vid = self.visit_id(mock_id)
        if vid not in self.visits:
            exams = (self.raw.get("exams") or {}).get("exam_items", [])
            self.visits[vid] = Visit(patient_id=mock_id, user_id=mock_id,
                                     orders=self.patients[mock_id]["orders"],
                                     registered_exams=[x["id"] for x in exams])
            self.visits[vid].queue_numbers = self.queue.roll(random.Random())  # D-057
            self.mirror_visit(vid)
        return vid, self.visits[vid]

    def mirror_visit(self, vid: str) -> None:
        v = self.visits[vid]
        self.store.set("visits", vid, {"visit_id": vid, "patient_id": v.patient_id, "user_id": v.user_id,
                                       "orders": list(v.orders), "log": [{"step": a, "at": b} for a, b in v.log],  # Firestore 不允許巢狀陣列
                                       "today_text": v.today_text})

    def mirror_notifications(self, user_id: str) -> None:
        for i, n in enumerate(self.notifier.items_for(user_id), start=1):
            self.store.set(f"notifications/{user_id}/items", f"N{i:04d}", asdict(n))

    def mirror_request(self, rid: str) -> None:
        r = self.versions.requests[rid]
        self.store.set("change_requests", rid, {"id": rid, "kind": r.kind, "submitter": r.submitter,
                                                "payload": r.payload, "status": r.status, "history": r.history})
        a = self.versions.active
        self.store.set("active", "current", {"data_version": a.data_version, "settings_version": a.settings_version})


def create_app(*, store=None, token_service=None, planner=None, agent_sdk=None, mock_dir=None,
               test_code=None) -> Flask:
    from app.auth_tokens import LocalTokenService
    from app.store import MemoryStore

    app = Flask(__name__)
    store = store or MemoryStore()
    tokens = token_service or LocalTokenService()
    holder: dict = {}
    api_key = _read_secret("ANTHROPIC_API_KEY")
    agent_sdk = agent_sdk or (default_sdk(api_key) if api_key else None)

    def planner_for(settings):
        """測試注入的 planner 優先；否則有金鑰就用真實客戶端，沒有就一律走服務台備援(AC-NFR01.3)。"""
        if planner is not None:
            return planner
        if api_key:
            return ClaudePlannerClient(api_key, system_prompt=_prompt(settings, "planner"), sdk_client=agent_sdk,
                                       model=settings.model, effort=settings.effort)
        return UnavailablePlanner()

    def agent_checker_for(settings, visit, static_flow):
        if agent_sdk is None:
            def unavailable(output):
                raise CheckUnavailable("沒有 ANTHROPIC_API_KEY，拿不到檢查結果")
            return unavailable
        return make_agent_checker(agent_sdk, system_prompt=_prompt(settings, "checker"), flow=static_flow,
                                  orders=visit.orders, completed=visit.completed,
                                  timeout_seconds=settings.call_timeout_seconds,
                                  model=settings.model, effort=settings.effort)

    def state() -> _State:
        if "s" not in holder:
            directory = mock_dir or os.environ.get("MOCK_DATA_DIR") or _ROOT / "mock_data_draft"
            if not Path(directory).is_dir():  # 正式環境沒有本機資料夾(D-024)：改由 Firestore 讀回(D-055)
                import tempfile
                from app.mock_remote import materialize_from_store
                directory = materialize_from_store(store, Path(tempfile.gettempdir()) / "aiguide_mock_data")
            code = test_code or auth_mock.load_test_code(Path(__file__).resolve().parents[1] / ".secret.local")
            holder["s"] = _State(directory, code, store)
        return holder["s"]

    app.config["STATE_GETTER"] = state

    def fail(message, status):
        return jsonify(error=message), status

    def require(kind=None):
        """kind：'patient' 或 'staff'；不限制就是任何已登入者。"""
        def deco(fn):
            @wraps(fn)
            def wrapper(*args, **kwargs):
                header = request.headers.get("Authorization", "")
                claims = tokens.verify(header[7:]) if header.startswith("Bearer ") else None
                if not claims:
                    return fail("請先登入", 401)
                role = claims.get("role")
                if (kind == "patient" and role != "patient") or (kind == "staff" and role in (None, "patient")):
                    return fail("沒有權限", 403)
                g.claims = claims
                try:
                    return fn(*args, **kwargs)
                except Forbidden as e:
                    return fail(str(e), 403)
                except PermissionError as e:
                    return fail(str(e), 403)
                except KeyError:
                    return fail("找不到", 404)
                except (ValueError, EmptyTodayText, NoExamSelected, UnknownExam) as e:
                    return fail(str(e) or "輸入不合法", 400)
            return wrapper
        return deco

    def account() -> Account:
        acc = state().accounts.get(g.claims["uid"])
        if acc is None:
            raise Forbidden("不認得的帳號")
        return acc

    # ---- 健康檢查與登入 ----
    @app.get("/api/health")
    def health():
        return jsonify(status="ok")

    @app.post("/api/auth/login")
    def patient_login():
        s, body = state(), request.get_json(silent=True) or {}
        res = auth_mock.login(body.get("mock_id"), body.get("code"), expected_code=s.test_code,
                              patients=s.patients)
        if not res.ok:
            return fail(res.error, 401)
        uid = res.session.patient_id
        return jsonify(token=tokens.issue(uid, {"role": "patient"}), role="patient", uid=uid)

    @app.post("/api/staff/login")
    def staff_login():
        s, body = state(), request.get_json(silent=True) or {}
        acc, code = s.accounts.get(body.get("account_id")), body.get("code")
        if acc is None or not s.test_code or not isinstance(code, str) or not hmac.compare_digest(
                code.encode(), s.test_code.encode()):
            return fail("帳號或驗證碼錯誤", 401)
        return jsonify(token=tokens.issue(acc.id, {"role": acc.role, "department": acc.department}),
                       role=acc.role, tabs=visible_tabs(acc), department=acc.department)

    # ---- 前端用唯讀 API(D-045) ----
    @app.get("/api/me")
    @require("patient")
    def me():
        s = state()
        _, visit = s.get_or_create_visit(g.claims["uid"])
        patient = s.patients[visit.patient_id]
        static = s.versions.static()
        done = visit.completed
        steps = [{"step_id": st.id, "name": st.name, "station_name": static.station_names[st.station],
                  "done": st.id in done}
                 for st in static.require_steps() if applies(st.when, visit.orders, visit.purpose)] if visit.confirmed else []
        return jsonify(name=patient["name"], accessibility_need=bool(patient.get("accessibility_need")),
                       today_text=visit.today_text, itinerary=steps)

    @app.get("/api/static")
    @require()
    def static_data():
        s = state()
        static, layout = s.versions.static(), s.versions.map_layout()
        station_role = {x["id"]: x["role"] for x in s.raw["stations"]["stations"]}
        extra = {"layout": layout["layout"]} if "layout" in layout else {}
        return jsonify(
            data_version=static.version, hospital_name=layout["hospital_name"], floors=layout["floors"],
            nodes=layout["nodes"], **extra,
            edges=[{"id": e.id, "from": e.a, "to": e.b, "length_m": e.length_m, "accessible": e.accessible,
                    "open": e.open} for e in static.edges],
            stations=[{"id": sid, "name": name, "node_id": static.station_nodes[sid],
                       "role": station_role.get(sid)} for sid, name in static.station_names.items()],
            service_desks=[{"id": d.id, "name": d.name, "node_id": d.node_id, "primary": d.primary}
                           for d in static.service_desks],
            landmarks=[{"id": x.id, "name": x.name, "node_id": x.node_id} for x in static.landmarks],
            steps=[{"id": st.id, "name": st.name, "station": st.station, "requires": list(st.requires),
                    "when": st.when} for st in static.require_steps()])

    @app.get("/api/staff/demo-examples")
    @require("staff")
    def demo_examples():
        authorize(account(), "settings_edit")
        return jsonify(examples=[{"id": e.id, "value": e.value, "title": e.title,
                                  "description": e.description, "label": e.label}
                                 for e in list_examples("checker_mode")])

    @app.get("/api/staff/requests")
    @require("staff")
    def list_requests():
        authorize(account(), "version_history")
        s = state()
        a = s.versions.active
        return jsonify(active={"data_version": a.data_version, "settings_version": a.settings_version},
                       requests=[{"id": r.id, "kind": r.kind, "submitter": r.submitter, "payload": r.payload,
                                  "status": r.status, "history": r.history}
                                 for r in s.versions.requests.values()])

    # ---- 規劃 ----
    def run_planning(vid: str, visit: Visit, text: str, start_node):
        s = state()
        static, settings = s.versions.static(), s.versions.active_settings()
        patient = s.patients[visit.patient_id]
        llm_patient = build_llm_patient({**patient, "orders": list(visit.orders)})
        need = llm_patient["accessibility_need"]
        steps = {st.id: st for st in static.require_steps()}
        if start_node is None and visit.log:
            last = max(visit.log, key=lambda x: x[1])[0]
            start_node = static.station_nodes.get(steps[last].station) if last in steps else None
        if start_node is None and DEFAULT_START_NODE in static.node_names:
            start_node = DEFAULT_START_NODE
        if start_node is None:
            return jsonify(status="needs_start_selection", message="請先選擇你目前所在的站點")
        if start_node not in static.node_names:
            return fail("不認得的起點", 400)
        cands = next_candidates(static, orders=visit.orders, completed=visit.completed, purpose=visit.purpose)
        if not cands.stations:
            return jsonify(status="no_candidates")
        plan_input = PlanInput(
            patient=llm_patient, today_text=text, candidates=tuple(sorted(cands.stations)),
            current_node=start_node,
            floor_map={"nodes": static.node_names,
                       "edges": [[e.a, e.b, e.length_m, e.accessible, e.open] for e in static.edges]})
        ctx = GuardContext(candidates=cands.stations, current_node=start_node,
                           station_nodes=static.station_nodes, node_names=static.node_names,
                           forbidden_strings=(visit.patient_id,))
        fallback = make_desk_fallback(static, start_node, accessibility_need=need)
        rule_checker = make_rule_checker(static, patient_orders=visit.orders, completed=visit.completed,
                                         current_node=start_node, accessibility_need=need, purpose=visit.purpose)
        result = run_plan(plan_input, client=planner_for(settings), guard_ctx=ctx, settings=settings.to_pipeline_settings(),
                          rule_checker=rule_checker, desk_fallback=fallback,
                          agent_checker=agent_checker_for(settings, visit, static_flow=settings.flow))
        plan_id = s.next_id("PLAN")
        digest = plan_input.digest()
        s.store.set("ai_plans", plan_id, {
            "plan_id": plan_id, "visit_id": vid, "user_id": visit.user_id, "status": result.status,
            "plan_input_digest": digest, "patient": plan_input.patient, "today_text": text,
            "output": result.output, "attempts": result.attempts, **s.versions.plan_record(plan_input_digest=digest)})
        s.store.set("guide_sessions", f"GS-{vid}", {
            "session_id": f"GS-{vid}", "visit_id": vid, "user_id": visit.user_id, "current_node": start_node,
            "data_version": s.versions.active.data_version,
            "settings_version": s.versions.active.settings_version})
        body: dict = {"status": result.status, "plan_id": plan_id}
        if result.status == "published":
            visit.confirmed = True  # D-049
            out = result.output
            walk, total = format_estimate(out["walk_minutes_estimate"]), format_estimate(out["total_minutes_estimate"])
            visit.last_station = out["next_station_id"]
            q = s.queue.display(out["next_station_id"], visit.queue_numbers.get(out["next_station_id"]))
            body.update(walk_estimate={"text": walk.text, "tag": walk.tag},
                        total_estimate={"text": total.text, "tag": total.tag},
                        queue={"wait_text": q.wait_text, "number_text": q.number_text,
                               "source_label": q.source_label},
                        next_station={"id": out["next_station_id"],
                                      "name": static.station_names[out["next_station_id"]]},
                        route_node_ids=out["route_node_ids"], explanation=out["explanation"],
                        walk_minutes_estimate=out["walk_minutes_estimate"],
                        total_minutes_estimate=out["total_minutes_estimate"],
                        show_help_button=help_prompt(out)["show_button"])
        else:
            fb = result.fallback if result.fallback is not None else fallback("out_of_scope")
            body["fallback"] = {"kind": fb.kind, "text": fb.text, "route_node_ids": fb.route_node_ids,
                                "needs_start_selection": fb.needs_start_selection}
        return jsonify(body)

    def own_visit(vid: str):
        s = state()
        visit = s.visits.get(vid)
        if visit is None:
            raise KeyError(vid)
        if visit.user_id != g.claims["uid"]:
            raise Forbidden("不能操作別人的就醫")
        return visit

    @app.post("/api/visits")
    @require("patient")
    def create_visit():
        vid, _ = state().get_or_create_visit(g.claims["uid"])
        return jsonify(visit_id=vid), 201

    @app.get("/api/visits/<vid>")
    @require("patient")
    def get_visit(vid):
        v = own_visit(vid)
        return jsonify(visit_id=vid, today_text=v.today_text, orders=list(v.orders),
                       completed=sorted(v.completed))

    def station_payload(s, station_id):
        return {"id": station_id, "name": s.versions.static().station_names[station_id]}

    def side_answer(s, visit, text):
        """D-057、D-058：號碼等候與抵達確認由規則程式回答，不呼叫 AI。沒有命中回 None。"""
        ticket = parse_ticket(text)
        if ticket:
            st = visit.last_station
            if st is None:
                return jsonify(status="queue_answer",
                               message="請先告訴我今天的就醫事務，規劃出下一站後，我才能依叫號估算等候時間。")
            current = visit.queue_numbers.get(st) or s.queue.display(st).number_text
            r = estimate_wait(current if current != "暫無資料" else None, ticket,
                              per_person=s.queue.per_person_minutes(st, DEFAULT_MINUTES_PER_PERSON))
            return jsonify(status="queue_answer", message=r.text, next_station=station_payload(s, st))
        if visit.last_station and is_arrival_phrase(text):
            st = station_payload(s, visit.last_station)
            return jsonify(status="arrival_confirm", next_station=st,
                           message=f"請確認您已抵達{st['name']}並完成這一站？")
        return None

    def do_plan(vid, visit, text):
        s = state()
        stripped = visit.set_today_text(text if isinstance(text, str) else "")
        if visit.purpose != "military":  # D-062：判定為兵役體檢後，同一次就醫維持
            visit.purpose = detect_purpose(stripped)
        s.mirror_visit(vid)
        return run_planning(vid, visit, stripped, (request.get_json(silent=True) or {}).get("start_node"))

    def check_text(text):
        if not isinstance(text, str) or not text.strip():
            raise EmptyTodayText()

    @app.post("/api/visits/<vid>/plan")
    @require("patient")
    def plan(vid):
        visit = own_visit(vid)
        text = (request.get_json(silent=True) or {}).get("text")
        check_text(text)
        side = side_answer(state(), visit, text.strip())
        if side is not None:
            return side
        if visit.confirmed and visit.today_text and text.strip() != visit.today_text:
            text = f"{visit.today_text}\n{text.strip()}"  # D-059：已有規劃時，新輸入視為補充
        return do_plan(vid, visit, text)

    @app.post("/api/visits/<vid>/complete")
    @require("patient")
    def complete(vid):
        """D-058：病人確認已抵達／完成目前的下一站，登錄完成後自動規劃下一站。"""
        visit = own_visit(vid)
        s = state()
        if not visit.last_station:
            raise ValueError("還沒有可以完成的下一站")
        static = s.versions.static()
        step = next((st for st in static.require_steps()
                     if st.station == visit.last_station and st.id not in visit.completed
                     and applies(st.when, visit.orders, visit.purpose)), None)
        if step is None:
            raise ValueError("這一站已經完成")
        visit.complete_step(step.id, time.time())
        visit.last_station = None
        s.mirror_visit(vid)
        resp = run_planning(vid, visit, visit.today_text or "", None)
        body = resp.get_json() if hasattr(resp, "get_json") else None
        if body and body.get("status") == "no_candidates":
            return jsonify(status="all_done", message="今日行程已全部完成，辛苦了！")
        return resp

    @app.post("/api/visits/<vid>/replan")
    @require("patient")
    def replan(vid):
        visit = own_visit(vid)
        sup = (request.get_json(silent=True) or {}).get("supplement")
        check_text(sup)
        if not visit.today_text:
            raise ValueError("還沒有今日事務")
        return do_plan(vid, visit, f"{visit.today_text}\n{sup.strip()}")

    @app.post("/api/visits/<vid>/proxy-plan")
    @require("staff")
    def proxy_plan(vid):
        authorize(account(), "proxy_entry")
        s = state()
        if not vid.startswith("VISIT-") or vid[len("VISIT-"):] not in s.patients:
            raise KeyError(vid)
        text = (request.get_json(silent=True) or {}).get("text")
        check_text(text)
        _, visit = s.get_or_create_visit(vid[len("VISIT-"):])
        resp = do_plan(vid, visit, text)
        if hasattr(resp, "get_json") and resp.status_code == 200:
            body = resp.get_json()
            body["patient_name"] = s.patients[visit.patient_id]["name"]
            return jsonify(body)
        return resp

    # ---- 求助 ----
    @app.post("/api/help")
    @require("patient")
    def help_request():
        s, body = state(), request.get_json(silent=True) or {}
        loc = body.get("location")
        location = None
        if isinstance(loc, dict) and loc.get("kind") == "station":
            location = ("station", loc["station_id"])
        elif isinstance(loc, dict) and loc.get("kind") == "segment":
            location = ("segment", loc["from"], loc["to"])
        try:
            alert = build_help_alert(s.versions.static(), s.patients[g.claims["uid"]], location=location)
        except KeyError:
            return fail("不認得的位置", 400)
        uid = g.claims["uid"]
        s.help_board.submit(alert, user_id=uid)  # D-061：同一位病人續報只刷新倒數
        aid = s.help_alert_ids.setdefault(uid, s.next_id("HELP"))
        s.store.set("help_alerts", aid, {"id": aid, "user_id": g.claims["uid"], **alert.to_dict()})
        lm = alert.landmark
        landmark = None if lm is None else {"id": lm.id, "name": lm.name,
                                           "route_node_ids": list(lm.route_node_ids), "length_m": lm.length_m}
        return jsonify(alert_id=aid, landmark=landmark), 201

    @app.get("/api/staff/help-alerts")
    @require("staff")
    def help_alerts():
        acc = account()
        authorize(acc, "help_alerts")
        return jsonify(alerts=[{**a.to_dict(), "remaining_seconds": round(rem, 1)}
                               for a, rem in state().help_board.visible_items(acc)])

    # ---- 變更流程與醫囑推送 ----
    @app.post("/api/staff/data-changes")
    @require("staff")
    def data_change():
        s, body = state(), request.get_json(silent=True) or {}
        dept, patch = body.get("department"), body.get("patch")
        if not isinstance(dept, str) or not dept or not isinstance(patch, dict):
            raise ValueError("需要 department 與 patch")
        rid = submit_data_change(s.versions, account(), patch, department=dept)
        s.mirror_request(rid)
        return jsonify(request_id=rid), 201

    @app.post("/api/staff/settings-changes")
    @require("staff")
    def settings_change():
        s, changes = state(), (request.get_json(silent=True) or {}).get("changes")
        if not isinstance(changes, dict):
            raise ValueError("需要 changes")
        rid = submit_settings_change(s.versions, account(), changes)
        s.mirror_request(rid)
        return jsonify(request_id=rid), 201

    @app.post("/api/staff/requests/<rid>/approve")
    @require("staff")
    def approve(rid):
        s = state()
        combo = approve_request(s.versions, account(), rid)
        s.mirror_request(rid)
        return jsonify(data_version=combo.data_version, settings_version=combo.settings_version)

    @app.post("/api/staff/requests/<rid>/reject")
    @require("staff")
    def reject(rid):
        s = state()
        reject_request(s.versions, account(), rid, (request.get_json(silent=True) or {}).get("reason") or "")
        s.mirror_request(rid)
        return jsonify(status="rejected")

    @app.post("/api/staff/push-orders")
    @require("staff")
    def push():
        s, body = state(), request.get_json(silent=True) or {}
        authorize(account(), "push_orders")
        vid = body.get("visit_id")
        if vid not in s.visits:
            raise KeyError(vid)
        changed = push_orders(s.visits[vid], body.get("exam_ids") or [], notifier=s.notifier)
        s.mirror_visit(vid)
        s.mirror_notifications(s.visits[vid].user_id)
        return jsonify(changed=changed)

    return app
