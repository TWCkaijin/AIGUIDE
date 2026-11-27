"""憑證服務(D-043)：登入成功後發 Firebase 自訂憑證，API 與 Firestore 規則都用同一個 ID token。

LocalTokenService 供測試與沒有 Firebase 的環境使用；FirebaseTokenService 供 Emulator 與正式環境使用。
"""
from __future__ import annotations

import secrets


class LocalTokenService:
    def __init__(self):
        self._tokens: dict[str, dict] = {}

    def issue(self, uid: str, claims: dict) -> str:
        token = "local-" + secrets.token_urlsafe(24)
        self._tokens[token] = {"uid": uid, **claims}
        return token

    def verify(self, token: str) -> dict | None:
        claims = self._tokens.get(token)
        return dict(claims) if claims else None


class FirebaseTokenService:
    """issue 回傳自訂憑證(前端以它登入 Auth)；verify 驗證前端換得的 ID token。"""

    def issue(self, uid: str, claims: dict) -> str:
        from firebase_admin import auth
        token = auth.create_custom_token(uid, claims)
        return token.decode() if isinstance(token, bytes) else token

    def verify(self, token: str) -> dict | None:
        from firebase_admin import auth
        try:
            decoded = auth.verify_id_token(token)
        except Exception:
            return None
        return {"uid": decoded["uid"], "role": decoded.get("role")}
