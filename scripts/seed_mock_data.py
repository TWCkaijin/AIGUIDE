"""把 mock_data_draft/*.json 上傳到 Firestore 集合 mock_data(D-055)。

用法(專案根目錄)：
  模擬器：FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 functions/venv/bin/python scripts/seed_mock_data.py demo-aiguide
  正式：  gcloud auth application-default login 後 functions/venv/bin/python scripts/seed_mock_data.py aihealthcare-51126
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "functions"))

import firebase_admin  # noqa: E402

from app.mock_remote import export_to_store  # noqa: E402
from app.store import FirestoreStore  # noqa: E402


def main():
    if len(sys.argv) != 2:
        sys.exit("用法：seed_mock_data.py <firebase 專案 ID>")
    firebase_admin.initialize_app(options={"projectId": sys.argv[1]})
    n = export_to_store(ROOT / "mock_data_draft", FirestoreStore())
    print(f"已上傳 {n} 個檔案到 {sys.argv[1]} 的 mock_data")


main()
