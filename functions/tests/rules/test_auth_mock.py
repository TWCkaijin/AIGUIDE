"""R-AUTH 模擬登入(TC-AUTH-01～08；D-005、D-025)。"""
import subprocess
from pathlib import Path

import pytest

from rules.auth_mock import CODE_ERROR_TEXT, is_valid_mock_id, load_test_code, login

CODE = "TEST-CODE-123"
PATIENTS = {"MOCK-AAAAAA": {"name": "林曉安"}}
REPO = Path(__file__).resolve().parents[3]


def attempt(code, mock_id="MOCK-AAAAAA"):
    return login(mock_id, code, expected_code=CODE, patients=PATIENTS)


def test_tc_auth_01_correct_creates_session():
    r = attempt(CODE)
    assert r.ok and r.session.patient_id == "MOCK-AAAAAA" and r.session.role == "patient"


@pytest.mark.parametrize("code", ["", "   ", None])
def test_tc_auth_02_blank_code(code):
    r = attempt(code)
    assert not r.ok and r.error == CODE_ERROR_TEXT == "驗證碼錯誤，請再試一次" and r.session is None


def test_tc_auth_03_last_char_wrong():
    r = attempt(CODE[:-1] + "4")
    assert not r.ok and r.error == CODE_ERROR_TEXT


@pytest.mark.parametrize("mock_id,ok", [
    ("MOCK-ABC123", True), ("MOCK-6663YL", True),
    ("MOCK-ABC12", False), ("MOCK-ABC1234", False), ("mock-abc123", False),
    ("MOCK-abc123", False), ("MOCK-ABC12!", False), ("", False), ("A123456789", False),
])
def test_tc_auth_04_05_06_id_format(mock_id, ok):
    assert is_valid_mock_id(mock_id) is ok


def test_bad_format_id_cannot_login():
    r = attempt(CODE, mock_id="mock-aaaaaa")
    assert not r.ok and r.error == "invalid_id"


def test_tc_auth_08_unknown_id_rejected():
    r = attempt(CODE, mock_id="MOCK-ZZZZZZ")
    assert not r.ok and r.error == "unknown_id" and r.session is None


def test_family_uses_patients_identity():
    # AC-09.2：陪診家屬用病人本人的模擬身分登入，結果與病人本人相同
    assert attempt(CODE).session.patient_id == "MOCK-AAAAAA"


def test_code_not_configured_rejects_everything():
    r = login("MOCK-AAAAAA", "anything", expected_code=None, patients=PATIENTS)
    assert not r.ok and r.error == "code_not_configured"


def test_load_test_code_from_file_and_env(tmp_path):
    f = tmp_path / ".secret.local"
    f.write_text("# 註解\nTEST_LOGIN_CODE=abc-123\nANTHROPIC_API_KEY=x\n", encoding="utf-8")
    assert load_test_code(f, env={}) == "abc-123"
    assert load_test_code(tmp_path / "missing", env={"TEST_LOGIN_CODE": "from-env"}) == "from-env"
    assert load_test_code(tmp_path / "missing", env={}) is None


def test_tc_auth_07_real_code_not_in_repo():
    secret = REPO / "functions" / ".secret.local"
    if not secret.exists():
        pytest.skip("本機沒有 functions/.secret.local，無從比對")
    code = load_test_code(secret, env={})
    assert code and not code.startswith("請向")
    tracked = subprocess.run(["git", "ls-files"], cwd=REPO, capture_output=True, text=True, check=True).stdout.split()
    hits = []
    for name in tracked:
        p = REPO / name
        try:
            if code in p.read_text(encoding="utf-8", errors="ignore"):
                hits.append(name)
        except (IsADirectoryError, FileNotFoundError):
            continue
    assert hits == []
