"""Cloud Functions for Firebase 進入點：以 https 函式包裝 Flask app。"""
import firebase_admin
from firebase_functions import https_fn, options

from app import create_app
from app.auth_tokens import FirebaseTokenService
from app.store import FirestoreStore

options.set_global_options(region="asia-east1")

firebase_admin.initialize_app()

# 階段 7 之前沒有真實的 AI 客戶端：create_app 預設的 UnavailablePlanner 會改走服務台備援(D-043)。
_app = create_app(store=FirestoreStore(), token_service=FirebaseTokenService())


@https_fn.on_request(secrets=["ANTHROPIC_API_KEY", "TEST_LOGIN_CODE"])
def api(req: https_fn.Request) -> https_fn.Response:
    with _app.request_context(req.environ):
        return _app.full_dispatch_request()
