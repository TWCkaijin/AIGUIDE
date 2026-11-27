#!/usr/bin/env bash
# 在 Emulator 下跑階段 8 的整合測試(含 FirestoreStore 與 Hosting 煙霧測試)。用法：bash scripts/test_api_emulator.sh
set -euo pipefail
cd "$(dirname "$0")/.."
firebase emulators:exec --project demo-aiguide \
  "cd functions && HOSTING_URL=http://127.0.0.1:5100 venv/bin/python -m pytest tests/integration -q"
