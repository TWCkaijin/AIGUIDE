"""R-RBAC 角色與權限(TC-RBAC-01～07、TC-REV-02、TC-SET-02、TC-PROXY-03、TC-ORD-03；D-012、D-016、D-033)。"""
import pytest

from rules.rbac import (
    Account, Forbidden, approve_request, authorize, reject_request, submit_data_change, submit_settings_change,
    visible_tabs,
)
from rules.versioning import SelfApprovalError, VersionStore

DEPT_A = Account("D1", "department", department="檢驗科")
ADMIN1 = Account("ADMIN1", "nursing_admin", permissions=frozenset({"review", "approve", "simulate"}))
ADMIN2 = Account("ADMIN2", "nursing_admin", permissions=frozenset({"review", "approve"}))
ADMIN_PLAIN = Account("ADMIN3", "nursing_admin")
STATION = Account("N1", "nursing_station")
DESK = Account("S1", "service_desk")

PATCH = {"edges": {"E19": {"open": False}}}


@pytest.fixture
def store(raw):
    return VersionStore(raw)


def test_tc_rbac_01_visible_tabs():
    assert visible_tabs(DEPT_A) == ["求助通報", "部門資訊", "站點登錄"]
    assert visible_tabs(ADMIN2) == ["求助通報", "部門資訊", "部門更新審核", "模型設定", "模型設定簽核", "版本紀錄", "指標", "站點登錄", "通知紀錄", "操作紀錄"]
    assert visible_tabs(STATION) == ["求助通報", "站點登錄"]
    assert visible_tabs(DESK) == ["求助通報", "代填今日事務", "站點登錄"]


def test_tc_rbac_04_tabs_hidden_without_permission():
    assert visible_tabs(ADMIN_PLAIN) == ["求助通報", "部門資訊", "模型設定", "版本紀錄", "指標", "站點登錄", "通知紀錄", "操作紀錄"]


def test_tc_rbac_02_department_scope(store):
    submit_data_change(store, DEPT_A, PATCH, department="檢驗科")
    with pytest.raises(Forbidden):
        submit_data_change(store, DEPT_A, PATCH, department="放射科")


def test_tc_rbac_03_admin_any_department(store):
    submit_data_change(store, ADMIN_PLAIN, PATCH, department="放射科")
    submit_data_change(store, ADMIN_PLAIN, PATCH, department="檢驗科")


def test_tc_rbac_04_review_and_approve_need_permission(store):
    rid = submit_data_change(store, DEPT_A, PATCH, department="檢驗科")
    with pytest.raises(Forbidden):
        approve_request(store, ADMIN_PLAIN, rid)
    sid = submit_settings_change(store, ADMIN1, {"retry_limit": 2})
    with pytest.raises(Forbidden):
        approve_request(store, ADMIN_PLAIN, sid)
    assert store.active.data_version == "v1" and store.active.settings_version == "s1"


@pytest.mark.parametrize("who", [DEPT_A, STATION, DESK])
@pytest.mark.parametrize("action", ["dept_review", "settings_edit", "settings_approve", "version_history"])
def test_tc_rbac_05_others_forbidden(who, action):
    with pytest.raises(Forbidden):
        authorize(who, action)


def test_tc_rbac_05_settings_actions_forbidden_via_store(store):
    with pytest.raises(Forbidden):
        submit_settings_change(store, DEPT_A, {"retry_limit": 2})


def test_tc_rbac_06_service_desk_only_proxy_entry():
    authorize(DESK, "proxy_entry")
    for action in ("push_orders", "modify_other_data"):
        with pytest.raises(Forbidden):
            authorize(DESK, action)


def test_tc_proxy_03_department_cannot_use_proxy_entry():
    with pytest.raises(Forbidden):
        authorize(DEPT_A, "proxy_entry")
    assert "代填今日事務" not in visible_tabs(DEPT_A)


def test_tc_rbac_07_simulate_permission_for_orders():
    authorize(ADMIN1, "push_orders")
    with pytest.raises(Forbidden):
        authorize(ADMIN2, "push_orders")  # 護理行政但沒有模擬操作權限


def test_tc_ord_03_non_admin_cannot_push():
    for who in (DEPT_A, STATION, DESK):
        with pytest.raises(Forbidden):
            authorize(who, "push_orders")


def test_tc_rev_02_self_review_rejected(store):
    rid = submit_data_change(store, ADMIN1, PATCH, department="檢驗科")
    with pytest.raises(SelfApprovalError):
        approve_request(store, ADMIN1, rid)


def test_tc_set_02_self_approval_rejected(store):
    rid = submit_settings_change(store, ADMIN1, {"retry_limit": 2})
    with pytest.raises(SelfApprovalError):
        approve_request(store, ADMIN1, rid)


def test_two_admins_complete_settings_flow(store):
    rid = submit_settings_change(store, ADMIN1, {"checker_mode": "both"})
    combo = approve_request(store, ADMIN2, rid)
    assert combo.settings_version == "s2" and store.active_settings().checker_mode == "both"


def test_reject_needs_permission_and_reason(store):
    rid = submit_data_change(store, DEPT_A, PATCH, department="檢驗科")
    with pytest.raises(Forbidden):
        reject_request(store, ADMIN_PLAIN, rid, "x")
    reject_request(store, ADMIN2, rid, "路段編號錯誤")
    assert store.requests[rid].status == "rejected"


def test_unknown_role_and_action_rejected():
    with pytest.raises(Forbidden):
        authorize(Account("X", "janitor"), "dept_info_submit", department="檢驗科")
    with pytest.raises(Forbidden):
        authorize(ADMIN1, "launch_missiles")
