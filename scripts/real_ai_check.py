"""真實 AI 規劃檢查(階段 10.2)：用 4 位模擬病人與 1 個超出範圍問題呼叫真實 Claude，印出結果供人工抽查說明文字。

會呼叫真實 API 並產生費用。金鑰不要貼在指令裡：
  cd functions && ANTHROPIC_API_KEY="$(grep ^ANTHROPIC_API_KEY= .secret.local | cut -d= -f2-)" venv/bin/python ../scripts/real_ai_check.py
"""
import json, sys
sys.path.insert(0, ".")
from pathlib import Path
from app import create_app
from app.auth_tokens import LocalTokenService
from app.store import MemoryStore
MOCK = Path("../mock_data_draft")
store = MemoryStore()
app = create_app(store=store, token_service=LocalTokenService(), mock_dir=MOCK, test_code="X-TEST")
c = app.test_client()
ids = {p["name"]: p["mock_id"] for p in json.load(open(MOCK/"patients.json"))["patients"]}
def run(name, text, start="N1_LOBBY", complete=()):
    tok = c.post("/api/auth/login", json={"mock_id": ids[name], "code": "X-TEST"}).get_json()["token"]
    h = {"Authorization": f"Bearer {tok}"}
    vid = c.post("/api/visits", headers=h).get_json()["visit_id"]
    st = app.config["STATE_GETTER"]()
    for i, s in enumerate(complete): st.visits[vid].complete_step(s, float(i))
    r = c.post(f"/api/visits/{vid}/plan", headers=h, json={"text": text, "start_node": start})
    b = r.get_json()
    plan = store.get("ai_plans", b.get("plan_id")) if b.get("plan_id") else None
    print(f"\n### {name}｜{text}｜完成={list(complete)}\nHTTP {r.status_code} status={b.get('status')}")
    for k in ("next_station","route_node_ids","walk_estimate","total_estimate","queue","explanation","fallback"):
        if k in b: print(f"  {k}: {json.dumps(b[k], ensure_ascii=False)}")
    if plan: print("  attempts:", [(a.get('outcome'), a.get('errors')) for a in plan.get('attempts', [])])
    return b
run("林曉安", "看診後想抽血", "N2_CLINIC", ["STEP_REGISTRATION","STEP_CONSULT"])
run("陳志遠", "我要去照X光", "N1_LOBBY", ["STEP_REGISTRATION","STEP_CONSULT"])
run("黃宜蓁", "看完診要繳費領藥", "N2_CLINIC", ["STEP_REGISTRATION","STEP_CONSULT"])
run("張建宏", "兩個檢查要做，先做哪個", "N1_LOBBY", ["STEP_REGISTRATION","STEP_CONSULT"])
run("林曉安", "我是不是發燒了", "N1_LOBBY")
