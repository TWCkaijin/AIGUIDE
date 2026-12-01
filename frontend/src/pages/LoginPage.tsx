import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { InlineMessage } from '../components/ui'

const CODE_ERROR = '驗證碼錯誤，請再試一次'

export function LoginPage() {
  const { loginPatient } = useApp()
  const navigate = useNavigate()
  const [mockId, setMockId] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!mockId.trim()) return setError('請輸入模擬身分')
    if (!code.trim()) return setError(CODE_ERROR) // 空白驗證碼不呼叫 API(TC-AUTH-02)
    setBusy(true)
    setError('')
    try {
      await loginPatient(mockId.trim(), code.trim())
      navigate('/chat')
    } catch (err) {
      setError(err instanceof Error ? err.message : CODE_ERROR)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-viewport">
      <main className="login page-enter">
        <div className="login-hero">
          <div className="app-icon-tile" aria-hidden="true">
            <Icon name="hospital" size={38} />
          </div>
          <h1 className="login-brand-title">醫院通</h1>
          <h2 className="login-heading">登入</h2>
          <p className="login-desc">這是原型：請輸入模擬身分與簡訊驗證碼(測試碼)。</p>
        </div>

        <form onSubmit={submit}>
          <div className="form-group">
            <div className="form-row">
              <label htmlFor="mock-id">模擬身分</label>
              <input
                id="mock-id"
                value={mockId}
                onChange={(e) => setMockId(e.target.value)}
                placeholder="例如：MOCK-ABC123"
                autoComplete="off"
              />
            </div>
            <div className="form-row">
              <label htmlFor="code">驗證碼</label>
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="請輸入測試驗證碼"
                autoComplete="off"
              />
            </div>
          </div>

          <button type="submit" className="btn-filled btn-full login-submit" disabled={busy}>
            {busy ? '登入中…' : '登入'}
          </button>
        </form>

        {error && <InlineMessage tone="error">{error}</InlineMessage>}
      </main>
    </div>
  )
}
