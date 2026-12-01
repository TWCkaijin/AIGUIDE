"""TC-AICALL-09(D-046)：呼叫 Claude 的客戶端用 certifi 憑證，不用 truststore(macOS 上會 Segmentation fault)。"""
import ssl

import ai.claude_client as cc


def test_tc_aicall_09_ssl_context_is_plain_certifi():
    ctx = cc.make_ssl_context()
    assert type(ctx) is ssl.SSLContext  # 不是 truststore.SSLContext
    assert ctx.cert_store_stats()["x509_ca"] > 0  # 有載入 certifi 的根憑證
    assert ctx.verify_mode == ssl.CERT_REQUIRED and ctx.check_hostname


def test_tc_aicall_09_default_sdk_passes_http_client(monkeypatch):
    seen = {}

    class FakeAnthropic:
        def __init__(self, **kwargs):
            seen.update(kwargs)

    import anthropic
    monkeypatch.setattr(anthropic, "Anthropic", FakeAnthropic)
    cc.default_sdk("k-test")
    assert seen["api_key"] == "k-test" and seen["max_retries"] == 0
    assert seen["http_client"] is not None


def test_tc_aicall_09_real_client_can_be_built():
    """不用假物件：真的建立一次，確認 http_client 的型別是 SDK 接受的(SDK 用 httpx2，不是 httpx)。"""
    client = cc.default_sdk("k-test")
    assert type(client).__name__ == "Anthropic"
