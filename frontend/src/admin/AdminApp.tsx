import { useState, type FormEvent } from 'react'
import { useApp } from '../AppContext'
import { Icon, type IconName } from '../components/Icon'
import { InlineMessage } from '../components/ui'
import { DepartmentTab } from './DepartmentTab'
import { HelpAlertsTab } from './HelpAlertsTab'
import { HistoryTab } from './HistoryTab'
import { ProxyInputTab } from './ProxyInputTab'
import { ReviewTab } from './ReviewTab'
import { SettingsTab } from './SettingsTab'

const ROLE_LABELS: Record<string, string> = {
  nursing_admin: '護理行政',
  department: '部門人員',
  nursing_station: '護理站',
  service_desk: '服務台',
}

const TAB_ICONS: Record<string, IconName> = {
  部門資訊: 'building',
  部門更新審核: 'checkCircle',
  模型設定: 'sliders',
  模型設定簽核: 'shield',
  版本紀錄: 'history',
  求助通報: 'bell',
  代填今日事務: 'userEdit',
}

function AdminLogin() {
  const { loginStaff } = useApp()
  const [accountId, setAccountId] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!accountId.trim() || !code.trim()) return setError('請輸入帳號代號與驗證碼')
    setBusy(true)
    setError('')
    try {
      await loginStaff(accountId.trim(), code.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : '登入失敗')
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
          <h1 className="login-brand-title">後台登入</h1>
          <p className="login-desc">醫院通管理後台：請輸入員工帳號代號與驗證碼。</p>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="form-group">
            <div className="form-row">
              <label htmlFor="account-id">帳號代號</label>
              <input
                id="account-id"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                placeholder="例如：STAFF-NS-01"
                autoComplete="off"
              />
            </div>
            <div className="form-row">
              <label htmlFor="staff-code">驗證碼</label>
              <input
                id="staff-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="請輸入驗證碼"
                autoComplete="off"
              />
            </div>
          </div>
          {error && <InlineMessage tone="error">{error}</InlineMessage>}
          <button type="submit" className="btn-filled btn-full login-submit" disabled={busy}>
            {busy ? '登入中…' : '登入'}
          </button>
        </form>
      </main>
    </div>
  )
}

function Panel({ tab }: { tab: string }) {
  switch (tab) {
    case '部門資訊':
      return <DepartmentTab />
    case '部門更新審核':
      return <ReviewTab kind="data" title="部門更新審核" />
    case '模型設定':
      return <SettingsTab />
    case '模型設定簽核':
      return <ReviewTab kind="settings" title="模型設定簽核" />
    case '版本紀錄':
      return <HistoryTab />
    case '求助通報':
      return <HelpAlertsTab />
    case '代填今日事務':
      return <ProxyInputTab />
    default:
      return null
  }
}

/** 單一後台：只渲染後端回傳的分頁(FR-26、AC-26.1)。 */
export function AdminApp() {
  const { session, logout } = useApp()
  const [selected, setSelected] = useState<string | null>(null)
  if (session?.kind !== 'staff') return <AdminLogin />
  const current = selected && session.tabs.includes(selected) ? selected : session.tabs[0]
  const roleLabel = ROLE_LABELS[session.role] ?? session.role

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="admin-side-top">
          <div className="admin-brand-row">
            <span className="brand-mark" aria-hidden="true">
              <Icon name="hospital" size={16} />
            </span>
            <div>
              <h1>後台</h1>
              <p className="caption">醫院通管理系統</p>
            </div>
          </div>

          <div className="admin-account-card">
            <span className="admin-avatar" aria-hidden="true">
              {session.uid.slice(0, 1).toUpperCase()}
            </span>
            <div className="admin-account-meta">
              <p className="who">{session.uid}</p>
              <p className="who-role">
                {roleLabel}
                {session.department ? `・${session.department}` : ''}
              </p>
            </div>
          </div>
        </div>

        <div role="tablist" aria-label="後台分頁" aria-orientation="vertical">
          {session.tabs.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={t === current} onClick={() => setSelected(t)}>
              <Icon name={TAB_ICONS[t] ?? 'sliders'} size={18} />
              <span>{t}</span>
            </button>
          ))}
        </div>

        <div className="admin-side-footer">
          <button type="button" className="btn-tinted admin-logout-btn" onClick={logout}>
            <Icon name="logout" size={16} />
            <span>登出</span>
          </button>
        </div>
      </aside>
      <div role="tabpanel" className="admin-main">
        {current && (
          <div key={current} className="page-enter">
            <Panel tab={current} />
          </div>
        )}
      </div>
    </div>
  )
}
