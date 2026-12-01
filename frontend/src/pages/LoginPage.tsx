import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import { ClientLogo } from '../components/Brand'
import { Icon } from '../components/Icon'
import { FloatingField, InlineMessage } from '../components/ui'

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
    <div className="login-viewport login-keynote">
      <div className="aurora-backdrop" aria-hidden="true">
        <span className="aurora-orb aurora-orb-1" />
        <span className="aurora-orb aurora-orb-2" />
        <span className="aurora-orb aurora-orb-3" />
      </div>

      <main className="login login-glass page-enter">
        <div className="login-hero">
          <div className="login-brand-lockup">
            <div className="app-icon-tile app-icon-keynote app-icon-logo" aria-hidden="true">
              <ClientLogo size={76} />
            </div>
            <div className="login-brand-copy">
              <h1 className="login-brand-title">醫院通</h1>
              <p className="login-tagline">就醫動線・智慧導引</p>
            </div>
          </div>
          <h2 className="login-heading">登入</h2>
          <p className="login-desc">這是原型：請輸入模擬身分與簡訊驗證碼(測試碼)。</p>
        </div>

        <form onSubmit={submit} className="login-form">
          <div className="uv-field-stack">
            <FloatingField
              id="mock-id"
              label="模擬身分"
              value={mockId}
              onChange={setMockId}
              hint="例如：MOCK-ABC123"
            />
            <FloatingField
              id="code"
              label="驗證碼"
              value={code}
              onChange={setCode}
              hint="請輸入測試驗證碼"
            />
          </div>

          <button type="submit" className="btn-filled btn-shimmer btn-full login-submit" disabled={busy}>
            <span>{busy ? '登入中…' : '登入'}</span>
            {!busy && <Icon name="arrowRight" size={18} />}
          </button>
        </form>

        {error && <InlineMessage tone="error">{error}</InlineMessage>}

        <div className="login-footer-link">
          <Link to="/admin" className="portal-switch-link">
            <Icon name="shield" size={16} />
            <span>員工後台登入</span>
            <Icon name="chevronRight" size={15} />
          </Link>
        </div>
      </main>
    </div>
  )
}
