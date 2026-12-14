// D-080：對話紀錄保存在分頁內(TC-CHAT-SAVE-01～03)
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProvider, useApp } from '../AppContext'
import { CHAT_KEY } from '../chatHistory'
import { ChatPage } from '../pages/ChatPage'
import { makeApi, renderWithApp } from '../test/render'

const INTENT = { status: 'need_intent', message: '請告訴我您今天來做什麼', suggestions: ['我今天要看診'] }

async function send(text: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('今日事務'), text)
  await user.click(screen.getByRole('button', { name: '送出' }))
  return user
}

describe('對話紀錄保存(D-080)', () => {
  beforeEach(() => sessionStorage.clear())

  it('TC-CHAT-SAVE-01 重新掛載(重新整理)後訊息仍在，順序相同', async () => {
    const api = makeApi({ plan: vi.fn().mockResolvedValue(INTENT) })
    const first = renderWithApp(<ChatPage />, { api })
    await send('你好')
    expect(await screen.findByText('請告訴我您今天來做什麼')).toBeInTheDocument()
    first.unmount()

    renderWithApp(<ChatPage />, { api })
    const user = await screen.findByText('你好')
    const ai = screen.getByText('請告訴我您今天來做什麼')
    expect(user.compareDocumentPosition(ai) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('button', { name: '我今天要看診' })).toBeInTheDocument()
  })

  it('TC-CHAT-SAVE-02 不同身分的紀錄不顯示', async () => {
    sessionStorage.setItem(CHAT_KEY, JSON.stringify({ uid: 'MOCK-OTHER', messages: [{ id: 1, role: 'user', text: '別人的訊息' }] }))
    renderWithApp(<ChatPage />)
    expect(await screen.findByLabelText('今日事務')).toBeInTheDocument()
    expect(screen.queryByText('別人的訊息')).toBeNull()
  })

  it('TC-CHAT-SAVE-02 登入與登出都清除紀錄', async () => {
    function Probe() {
      const { loginPatient, logout } = useApp()
      return (
        <>
          <button onClick={() => void loginPatient('MOCK-TEST01', 'test-code')}>登入</button>
          <button onClick={logout}>登出</button>
        </>
      )
    }
    const saved = JSON.stringify({ uid: 'MOCK-TEST01', messages: [{ id: 1, role: 'user', text: '舊訊息' }] })
    render(
      <AppProvider api={makeApi()} exchangeToken={vi.fn().mockResolvedValue('id-token')}>
        <Probe />
      </AppProvider>,
    )
    const user = userEvent.setup()
    sessionStorage.setItem(CHAT_KEY, saved)
    await user.click(screen.getByRole('button', { name: '登入' }))
    expect(sessionStorage.getItem(CHAT_KEY)).toBeNull()
    sessionStorage.setItem(CHAT_KEY, saved)
    await user.click(screen.getByRole('button', { name: '登出' }))
    expect(sessionStorage.getItem(CHAT_KEY)).toBeNull()
  })

  it('TC-CHAT-SAVE-03 開啟新行程清除紀錄', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const api = makeApi({ plan: vi.fn().mockResolvedValue(INTENT) })
    renderWithApp(<ChatPage />, { api })
    const user = await send('你好')
    await screen.findByText('請告訴我您今天來做什麼')
    expect(sessionStorage.getItem(CHAT_KEY)).toContain('你好')
    await user.click(screen.getByRole('button', { name: '開啟新行程' }))
    await vi.waitFor(() => expect(sessionStorage.getItem(CHAT_KEY) ?? '').not.toContain('你好'))
  })
})
