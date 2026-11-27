#!/usr/bin/env bash
# 啟動 Firestore Emulator，執行 tests/firestore-rules 的規則測試，結束後關閉。
# (firebase emulators:exec 內建的 node 會擋住 ESM 的 vitest，所以改為自己啟動、自己關閉。)
set -euo pipefail
cd "$(dirname "$0")/.."
LOG="$(mktemp)"
firebase emulators:start --only firestore --project demo-aiguide >"$LOG" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true; wait $PID 2>/dev/null || true; rm -f "$LOG"' EXIT
for _ in $(seq 1 60); do
  if curl -s http://127.0.0.1:8080 >/dev/null 2>&1; then break; fi
  sleep 1
done
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npx --prefix tests/firestore-rules vitest run --root tests/firestore-rules "$@"
