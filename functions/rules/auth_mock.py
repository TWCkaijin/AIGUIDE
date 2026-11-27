"""R-AUTH：原型的模擬登入(FR-09、FR-10；D-005、D-025)。

- 模擬身分格式：`MOCK-` 加 6 碼大寫英數字(刻意不符合真實身分證格式)。
- 驗證碼：只接受後端設定的一組固定測試碼，不寄簡訊；測試碼放在不進版控的 `.secret.local`。
- 陪診家屬使用病人本人的模擬身分登入，結果與病人本人相同(AC-09.2)。
"""
from __future__ import annotations

import hmac
import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

MOCK_ID_RE = re.compile(r"^MOCK-[A-Z0-9]{6}$")
CODE_ERROR_TEXT = "驗證碼錯誤，請再試一次"  # AC-10.3


@dataclass(frozen=True)
class Session:
    patient_id: str
    role: str = "patient"


@dataclass(frozen=True)
class LoginResult:
    ok: bool
    error: str | None = None
    session: Session | None = None


def is_valid_mock_id(value) -> bool:
    return isinstance(value, str) and MOCK_ID_RE.fullmatch(value) is not None


def load_test_code(path=None, env: Mapping | None = None) -> str | None:
    """先讀 .secret.local 的 TEST_LOGIN_CODE，沒有再讀環境變數。"""
    env = os.environ if env is None else env
    if path is not None and Path(path).is_file():
        for line in Path(path).read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and line.startswith("TEST_LOGIN_CODE="):
                return line.split("=", 1)[1].strip() or None
    return env.get("TEST_LOGIN_CODE") or None


def login(mock_id, code, *, expected_code: str | None, patients: Mapping[str, dict]) -> LoginResult:
    if not is_valid_mock_id(mock_id):
        return LoginResult(False, "invalid_id")
    if mock_id not in patients:
        return LoginResult(False, "unknown_id")
    if not expected_code:
        return LoginResult(False, "code_not_configured")
    if not isinstance(code, str) or not code.strip() or not hmac.compare_digest(
            code.encode("utf-8"), expected_code.encode("utf-8")):
        return LoginResult(False, CODE_ERROR_TEXT)
    return LoginResult(True, session=Session(patient_id=mock_id))
