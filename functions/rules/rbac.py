"""R-RBAC：後台角色與權限(FR-26、FR-27；D-012、D-016、D-033)。

角色：department(部門人員)、nursing_admin(護理行政)、nursing_station(護理站)、service_desk(服務台)。
護理行政的「審核」「簽核」「模擬操作」是各自獨立的權限(D-012：簽核者不是獨立角色)。
後端在讀取、送審、審核、簽核時都要呼叫本模組檢查；「不能審核自己送的」由 R-VERSION 檢查。
"""
from __future__ import annotations

from dataclasses import dataclass, field

from rules.versioning import ChangeRequest, VersionCombo, VersionStore

ROLES = ("department", "nursing_admin", "nursing_station", "service_desk")


class Forbidden(PermissionError):
    pass


@dataclass(frozen=True)
class Account:
    id: str
    role: str
    department: str | None = None
    permissions: frozenset = field(default_factory=frozenset)  # review / approve / simulate


def visible_tabs(account: Account) -> list[str]:
    if account.role == "department":
        return ["求助通報", "部門資訊", "站點登錄"]  # D-086：求助通報給所有員工，放第一個
    if account.role == "nursing_admin":
        tabs = ["求助通報", "部門資訊"]
        if "review" in account.permissions:
            tabs.append("部門更新審核")
        tabs.append("模型設定")
        if "approve" in account.permissions:
            tabs.append("模型設定簽核")
        tabs.extend(["版本紀錄", "指標", "站點登錄", "通知紀錄", "操作紀錄"])
        return tabs
    if account.role == "nursing_station":
        return ["求助通報", "站點登錄"]
    if account.role == "service_desk":
        return ["求助通報", "代填今日事務", "站點登錄"]
    return []


def authorize(account: Account, action: str, *, department: str | None = None) -> None:
    if account.role not in ROLES:
        raise Forbidden(f"不認得的角色：{account.role}")
    admin = account.role == "nursing_admin"
    allowed = {
        "dept_info_submit": (account.role == "department" and department == account.department) or admin,
        "dept_review": admin and "review" in account.permissions,
        "settings_edit": admin,
        "settings_approve": admin and "approve" in account.permissions,
        "version_history": admin,
        "metrics": admin,
        "notifications": admin,
        "audit": admin,
        "station_complete": True,  # 上方已核對四種受允許的員工角色
        "help_alerts": True,  # D-086：四種員工角色都可檢視並標記已處理
        "proxy_entry": account.role == "service_desk",
        "push_orders": admin and "simulate" in account.permissions,
        "modify_other_data": False,  # 任何角色都不能直接改動別人的進度、醫囑等資料
    }
    if action not in allowed or not allowed[action]:
        raise Forbidden(f"{account.id} 不可執行 {action}")


def submit_data_change(store: VersionStore, account: Account, patch: dict, *, department: str) -> str:
    authorize(account, "dept_info_submit", department=department)
    return store.submit_data_change(account.id, patch)


def submit_settings_change(store: VersionStore, account: Account, changes: dict) -> str:
    authorize(account, "settings_edit")
    if "flow" in changes:
        store.validate_flow(changes["flow"])
    return store.submit_settings_change(account.id, changes)


def _review_action(req: ChangeRequest) -> str:
    return "dept_review" if req.kind == "data" else "settings_approve"


def approve_request(store: VersionStore, account: Account, request_id: str) -> VersionCombo:
    authorize(account, _review_action(store.requests[request_id]))
    return store.approve(request_id, account.id)


def reject_request(store: VersionStore, account: Account, request_id: str, reason: str) -> None:
    authorize(account, _review_action(store.requests[request_id]))
    store.reject(request_id, account.id, reason)
