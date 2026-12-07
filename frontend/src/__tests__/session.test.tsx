// D-074：登入狀態保存(TC-SESS-01～03)
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProvider, SESSION_KEY, useApp } from '../AppContext'
import { makeApi } from '../test/render'

function Probe() {
  const { session, ready, logout } = useApp()
  if (!ready) return <p>還原中</p>
  return (
    <div>
      <p>{session ? `${session.kind}:${session.uid}:${session.idToken}` : '未登入'}</p>
      {session?.kind === 'staff' && <p>{session.tabs.join(',')}|{session.role}</p>}
      <button onClick={logout}>登出</button>
    </div>
  )
}

function mount(opts: { restoreToken?: () => Promise<string | null>; signOut?: () => Promise<void> } = {}) {
  return render(
    <AppProvider api={makeApi()} exchangeToken={vi.fn().mockResolvedValue('id-token')} {...opts}>
      <Probe />
    </AppProvider>,
  )
}

describe('登入狀態保存(D-074)', () => {
  beforeEach(() => sessionStorage.clear())

  it('TC-SESS-01 有存的登入資料：先顯示還原中，再用新憑證還原，不閃現未登入', async () => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ kind: 'patient', uid: 'MOCK-TEST01' }))
    let resolve!: (v: string | null) => void
    const restoreToken = vi.fn(() => new Promise<string | null>((r) => (resolve = r)))
    mount({ restoreToken })
    expect(screen.getByText('還原中')).toBeInTheDocument()
    expect(screen.queryByText('未登入')).toBeNull()
    resolve('fresh-token')
    expect(await screen.findByText('patient:MOCK-TEST01:fresh-token')).toBeInTheDocument()
  })

  it('TC-SESS-02 後台登入資料含角色、可見分頁、部門', async () => {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ kind: 'staff', uid: 'STAFF-X', role: 'department', tabs: ['部門資訊'], department: '放射科' }),
    )
    mount({ restoreToken: vi.fn().mockResolvedValue('t2') })
    expect(await screen.findByText('staff:STAFF-X:t2')).toBeInTheDocument()
    expect(screen.getByText('部門資訊|department')).toBeInTheDocument()
  })

  it('TC-SESS-03 憑證還原失敗視為未登入並清除；沒有存資料不還原', async () => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ kind: 'patient', uid: 'MOCK-TEST01' }))
    mount({ restoreToken: vi.fn().mockResolvedValue(null) })
    expect(await screen.findByText('未登入')).toBeInTheDocument()
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
  })

  it('TC-SESS-03 登入後寫入(不含憑證)，登出後清除並登出 Firebase', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined)
    const restoreToken = vi.fn().mockResolvedValue(null)
    function Login() {
      const { loginPatient, ready, session } = useApp()
      return ready && !session ? <button onClick={() => loginPatient('MOCK-TEST01', 'test-code')}>登入</button> : null
    }
    render(
      <AppProvider api={makeApi()} exchangeToken={vi.fn().mockResolvedValue('id-token')} restoreToken={restoreToken} signOut={signOut}>
        <Login />
        <Probe />
      </AppProvider>,
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '登入' }))
    await screen.findByText('patient:MOCK-TEST01:id-token')
    const stored = sessionStorage.getItem(SESSION_KEY) ?? ''
    expect(JSON.parse(stored)).toEqual({ kind: 'patient', uid: 'MOCK-TEST01' })
    expect(stored).not.toContain('id-token')
    await user.click(screen.getByRole('button', { name: '登出' }))
    await waitFor(() => expect(signOut).toHaveBeenCalled())
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
  })
})
