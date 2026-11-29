import { useState, type FormEvent } from 'react'
import { useApp } from '../AppContext'
import { DepartmentTab } from './DepartmentTab'
import { HelpAlertsTab } from './HelpAlertsTab'
import { HistoryTab } from './HistoryTab'
import { ProxyInputTab } from './ProxyInputTab'
import { ReviewTab } from './ReviewTab'
import { SettingsTab } from './SettingsTab'

function AdminLogin() {
  const { loginStaff } = useApp()
  const [accountId, setAccountId] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!accountId.trim() || !code.trim()) return setError('請輸入帳號代號與驗證碼')
    try {
      await loginStaff(accountId.trim(), code.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : '登入失敗')
    }
  }

  return (
    <main className="login">
      <h1>後台登入</h1>
      <form onSubmit={submit}>
        <label htmlFor="account-id">帳號代號</label>
        <input id="account-id" value={accountId} onChange={(e) => setAccountId(e.target.value)} autoComplete="off" />
        <label htmlFor="staff-code">驗證碼</label>
        <input id="staff-code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" />
        <button type="submit">登入</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </main>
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
  return (
    <div className="admin">
      <aside className="admin-side">
        <h1>後台</h1>
        <p className="who">{session.uid}</p>
        <div role="tablist" aria-label="後台分頁" aria-orientation="vertical">
          {session.tabs.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={t === current} onClick={() => setSelected(t)}>
              {t}
            </button>
          ))}
        </div>
        <button type="button" className="secondary" onClick={logout}>
          登出
        </button>
      </aside>
      <div role="tabpanel" className="admin-main">
        {current && <Panel tab={current} />}
      </div>
    </div>
  )
}
