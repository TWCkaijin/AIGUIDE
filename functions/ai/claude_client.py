"""A-CLIENT：模型呼叫介面(AC-NFR01.1、AC-NFR01.2；D-029)。

金鑰只從後端環境變數 ANTHROPIC_API_KEY 讀取。
階段 7：真實呼叫使用 Anthropic SDK 的 Messages API 與結構化輸出；SDK 不自動重試(D-044)。
"""
from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from typing import Any, Protocol

from rules.output_guard import PLAN_FIELDS
from rules.plan_pipeline import PipelineSettings, PlanInput

MODEL_ID = "claude-sonnet-5-5"  # AC-NFR01.2
log = logging.getLogger(__name__)


class AiError(Exception):
    """模型呼叫失敗的共同父類別。"""


class AiUnavailable(AiError):
    """服務無法連線、金鑰未設定等：不重試，直接走服務台備援(AC-NFR01.3)。"""


class AiTimeout(AiError):
    """單次呼叫逾時：視為 AI 失敗，計入重試(D-029)。"""


@dataclass
class AiPlanResponse:
    data: Any
    stop_reason: str


class PlannerClient(Protocol):
    def plan(self, plan_input: PlanInput, *, timeout_seconds: float, max_tokens: int) -> AiPlanResponse: ...


def _nullable_number(description: str) -> dict:
    return {"anyOf": [{"type": "number"}, {"type": "null"}], "description": description}


# D-048：說明單位與輸入資料的欄位意思；不規定步行速度(規格與決策沒有這個數字)
_WALK_MINUTES = _nullable_number(
    "走到下一站大約需要幾分鐘；單位是分鐘，不是公尺。輸入的 floor_map.edges 每一列依序是 "
    "[起點節點, 終點節點, 路段長度(公尺), 是否可無障礙, 是否開放]；請依所選路線各路段的長度(公尺)加總，"
    "再換算成分鐘。無法估計就填 null。")
_TOTAL_MINUTES = _nullable_number("整趟就醫預計多久完成；單位是分鐘，不是公尺。無法估計就填 null。")

# 結構化輸出的 JSON Schema(design.md 第 4 節)：欄位必須與 R-GUARD 的 PLAN_FIELDS 完全一致
PLAN_OUTPUT_SCHEMA: dict = {
    "type": "object",
    "properties": {
        "next_station_id": {
            "type": "string",
            "description": (
                "只能選輸入 candidates 內的站點 id。有醫囑的檢查若尚未列入 candidates，也要先完成候選步驟。"
                "若無法確認使用者今天要看哪一科或要做什麼，請填空字串，route_node_ids 填空陣列，"
                "在 explanation 用一句話詢問要看哪一科、做哪項檢查或辦什麼事，不得提及診斷、病名或建議。"
                "今日事務已說明要辦的事(例如診斷證明、疫苗、健檢、慢箋、兵役、太平間)時，不要反問，直接選 candidates 內的站點。"
            ),
        },
        "route_node_ids": {"type": "array", "items": {"type": "string"}},
        "explanation": {
            "type": "string",
            "description": (  # D-047：讓 AI 事先知道 R-GUARD 的 TC-PROP-N3，避免被擋下
                "導引時給使用者簡短說明，只能提到被選中的下一站與 route_node_ids 路線經過的地點名稱，"
                "不得提到其他站點或地點的名稱。反問時只寫一句確認就醫目的的問句，避免提及站名。"
                "兩種情況都不要寫時間或分鐘數，時間只放在 walk_minutes_estimate 與 total_minutes_estimate 欄位。"
            ),
        },
        "walk_minutes_estimate": _WALK_MINUTES,
        "total_minutes_estimate": _TOTAL_MINUTES,
        "out_of_scope": {
            "type": "boolean",
            "description": "只有診斷、閒聊等與院內動線完全無關的問題才填 true。詢問院內某個地點(含太平間)，"
                           "或要前往 candidates 內的站點，一律在範圍內，不得填 true。",
        },
        "suggest_help": {"type": "boolean"},
    },
    "required": sorted(PLAN_FIELDS),
    "additionalProperties": False,
}


def make_request(*, system_prompt: str, content: str, schema: dict, max_tokens: int, timeout_seconds,
                 model: str | None = None, effort: str | None = None) -> dict:
    """共用的請求格式：不帶取樣參數、不帶工具(Claude Haiku 5.5 不接受非預設取樣參數)。"""
    output_config: dict = {"format": {"type": "json_schema", "schema": schema}}
    if effort and effort != "auto":  # D-056：auto 代表不送出 effort
        output_config["effort"] = effort
    return {
        "model": model or MODEL_ID,
        "max_tokens": max_tokens,
        "timeout": timeout_seconds,
        "system": system_prompt,
        "messages": [{"role": "user", "content": content}],
        "output_config": output_config,
    }


def build_request(plan_input: PlanInput, settings: PipelineSettings, *, system_prompt: str) -> dict:
    """組成送給模型的請求。使用者訊息只含 PlanInput(病人資料已是白名單欄位)；不提供寫入型工具。"""
    return make_request(system_prompt=system_prompt, content=plan_input.to_json(), schema=PLAN_OUTPUT_SCHEMA,
                        max_tokens=settings.max_tokens, timeout_seconds=settings.call_timeout_seconds)


def call_model(sdk, request: dict) -> tuple[str | None, str]:
    """呼叫 Messages API，回傳 (文字或 None, stop_reason)；錯誤依 D-044 分類成 AiTimeout／AiUnavailable。"""
    import anthropic
    try:
        resp = sdk.messages.create(**request)
    except anthropic.APITimeoutError as e:  # 必須先於 APIConnectionError(逾時是它的子類別)
        raise AiTimeout(str(e)) from e
    except anthropic.APIError as e:  # 連線失敗、金鑰錯誤、限流、服務錯誤：不重試，轉備援
        raise AiUnavailable(f"{type(e).__name__}: {e}") from e
    text = next((b.text for b in resp.content if getattr(b, "type", None) == "text"), None)
    return text, resp.stop_reason


def make_ssl_context():
    """D-046：用 certifi 憑證包，不用 SDK 預設的 truststore(macOS 本機 Emulator 會 Segmentation fault)。"""
    import ssl

    import certifi
    return ssl.create_default_context(cafile=certifi.where())


def default_sdk(api_key: str):
    import anthropic
    import httpx2
    http_client = httpx2.Client(verify=make_ssl_context(), timeout=httpx2.Timeout(600.0, connect=5.0))
    return anthropic.Anthropic(api_key=api_key, max_retries=0, http_client=http_client)  # 重試只由 R-ORCH 計算(D-011、D-044)


class ClaudePlannerClient:
    def __init__(self, api_key: str | None, *, system_prompt: str, sdk_client=None,
                 model: str | None = None, effort: str | None = None):
        self._model, self._effort = model, effort
        self._api_key = api_key
        self._system_prompt = system_prompt
        self._sdk = sdk_client
        if not api_key:
            log.error("ANTHROPIC_API_KEY 未設定：規劃請求將改走服務台備援")

    @classmethod
    def from_env(cls, *, system_prompt: str) -> "ClaudePlannerClient":
        return cls(os.environ.get("ANTHROPIC_API_KEY"), system_prompt=system_prompt)

    @property
    def has_key(self) -> bool:
        return bool(self._api_key)

    def plan(self, plan_input: PlanInput, *, timeout_seconds: float, max_tokens: int) -> AiPlanResponse:
        if not self._api_key:
            raise AiUnavailable("ANTHROPIC_API_KEY 未設定")
        if self._sdk is None:
            self._sdk = default_sdk(self._api_key)
        request = make_request(system_prompt=self._system_prompt, content=plan_input.to_json(),
                               schema=PLAN_OUTPUT_SCHEMA, max_tokens=max_tokens, timeout_seconds=timeout_seconds,
                               model=self._model, effort=self._effort)
        text, stop_reason = call_model(self._sdk, request)
        if stop_reason == "refusal" or text is None:
            return AiPlanResponse(data=None, stop_reason=stop_reason)
        try:
            return AiPlanResponse(data=json.loads(text), stop_reason=stop_reason)
        except json.JSONDecodeError:
            return AiPlanResponse(data=text, stop_reason=stop_reason)  # 交給 R-GUARD 判格式錯誤
