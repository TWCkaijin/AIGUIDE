import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AdminLogo } from '../components/Brand'
import { useApp } from '../AppContext'
import { Icon, type IconName } from '../components/Icon'
import { FloatingField, InlineMessage } from '../components/ui'
import { DepartmentTab } from './DepartmentTab'
import { HelpAlertsTab } from './HelpAlertsTab'
import { HistoryTab } from './HistoryTab'
import { ProxyInputTab } from './ProxyInputTab'
import { ReviewTab } from './ReviewTab'
import { MetricsTab } from './MetricsTab'
import { StationRegistrationTab } from './StationRegistrationTab'
import { NotificationsTab } from './NotificationsTab'
import { AuditTab } from './AuditTab'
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
  指標: 'list',
  站點登錄: 'mapPin',
  通知紀錄: 'bell',
  操作紀錄: 'history',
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
    <div className="login-viewport login-keynote login-keynote-admin">
      <div className="aurora-backdrop" aria-hidden="true">
        <span className="aurora-orb aurora-orb-1" />
        <span className="aurora-orb aurora-orb-2" />
        <span className="aurora-orb aurora-orb-3" />
      </div>

      <main className="login login-glass page-enter">
        <div className="login-hero">
          <div className="login-brand-lockup">
            <div className="app-icon-tile app-icon-keynote app-icon-logo" aria-hidden="true">
              <AdminLogo size={76} />
            </div>
            <div className="login-brand-copy">
              <h1 className="login-brand-title">醫院通 管理台</h1>
              <p className="login-tagline">醫院通管理系統・院內協作中樞</p>
            </div>
          </div>
          <h2 className="login-heading">後台登入</h2>
          <p className="login-desc">醫院通管理後台：請輸入員工帳號代號與驗證碼。</p>
        </div>

        <form onSubmit={submit} className="login-form" noValidate>
          <div className="uv-field-stack">
            <FloatingField
              id="account-id"
              label="帳號代號"
              value={accountId}
              onChange={setAccountId}
              hint="例如：E30572"
            />
            <FloatingField
              id="staff-code"
              label="驗證碼"
              value={code}
              onChange={setCode}
              hint="請輸入驗證碼"
            />
          </div>

          {error && <InlineMessage tone="error">{error}</InlineMessage>}

          <button type="submit" className="btn-filled btn-shimmer btn-full login-submit" disabled={busy}>
            <span>{busy ? '登入中…' : '登入'}</span>
            {!busy && <Icon name="arrowRight" size={18} />}
          </button>
        </form>

        <div className="login-footer-link">
          <Link to="/login" className="portal-switch-link">
            <Icon name="person" size={16} />
            <span>回病人端</span>
            <Icon name="chevronRight" size={15} />
          </Link>
        </div>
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
    case '指標':
      return <MetricsTab />
    case '站點登錄':
      return <StationRegistrationTab />
    case '通知紀錄':
      return <NotificationsTab />
    case '操作紀錄':
      return <AuditTab />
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
  const { session, logout, ready } = useApp()
  const [selected, setSelected] = useState<string | null>(null)
  if (!ready) return <div role="status" className="app-restoring"><p>載入中…</p></div>
  if (session?.kind !== 'staff') return <AdminLogin />
  const current = selected && session.tabs.includes(selected) ? selected : session.tabs[0]
  const roleLabel = ROLE_LABELS[session.role] ?? session.role

  return (
    <div className="admin">
      <aside className="admin-side">
        <div className="admin-side-top">
          <div className="admin-brand-row">
            <span className="brand-mark brand-mark-logo" aria-hidden="true">
              <AdminLogo size={32} />
            </span>
            <div>
              <h1>醫院通 管理台</h1>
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
          {session.tabs.map((t, i) => (
            <button key={t} id={`tab-${t}`} type="button" role="tab" aria-selected={t === current}
              aria-controls="admin-panel" tabIndex={t === current ? 0 : -1} onClick={() => setSelected(t)}
              onKeyDown={(event) => {
                const count = session.tabs.length
                const indexes: Record<string, number> = {
                  ArrowDown: (i + 1) % count, ArrowUp: (i + count - 1) % count, Home: 0, End: count - 1,
                }
                const next = indexes[event.key]
                if (next === undefined) return
                event.preventDefault()
                setSelected(session.tabs[next])
                document.getElementById(`tab-${session.tabs[next]}`)?.focus()
              }}>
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
      <div id="admin-panel" role="tabpanel" aria-labelledby={`tab-${current}`} className="admin-main">
        {current && (
          <div key={current} className="page-enter">
            <Panel tab={current} />
          </div>
        )}
      </div>
    </div>
  )
}
