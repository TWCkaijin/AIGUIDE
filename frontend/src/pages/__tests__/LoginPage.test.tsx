// FR-09、FR-10：TC-UI-03、TC-UI-04、TC-UI-05
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../../App'
import { ApiError } from '../../api'
import { makeApi, renderWithApp } from '../../test/render'

async function fill(mockId: string, code: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('模擬身分'), mockId)
  if (code) await user.type(screen.getByLabelText('驗證碼'), code)
  await user.click(screen.getByRole('button', { name: '登入' }))
}

describe('登入頁', () => {
  it('TC-UI-03 驗證碼錯誤：顯示錯誤並留在登入頁', async () => {
    const api = makeApi({ login: vi.fn().mockRejectedValue(new ApiError(401, '驗證碼錯誤，請再試一次')) })
    renderWithApp(<AppRoutes />, { route: '/login', session: null, api })
    await fill('MOCK-ABC123', 'wrong')
    expect(await screen.findByText('驗證碼錯誤，請再試一次')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '登入' })).toBeInTheDocument()
  })

  it('TC-UI-04 驗證碼空白：不呼叫登入 API', async () => {
    const { api } = renderWithApp(<AppRoutes />, { route: '/login', session: null })
    await fill('MOCK-ABC123', '')
    expect(await screen.findByText('驗證碼錯誤，請再試一次')).toBeInTheDocument()
    expect(api.login).not.toHaveBeenCalled()
  })

  it('TC-UI-05 登入成功：換取 ID 憑證、之後的 API 帶 ID 憑證、進入 AI 對話頁', async () => {
    const { api, exchangeToken } = renderWithApp(<AppRoutes />, { route: '/login', session: null })
    await fill('MOCK-ABC123', 'right-code')
    await waitFor(() => expect(exchangeToken).toHaveBeenCalledWith('custom-token'))
    expect(api.login).toHaveBeenCalledWith('MOCK-ABC123', 'right-code')
    expect(await screen.findByRole('heading', { name: 'AI 對話' })).toBeInTheDocument()
  })

  it('TC-UI-48 登入頁有「員工後台登入」連結；後台登入頁有「回病人端」連結', async () => {
    const { unmount } = renderWithApp(<AppRoutes />, { route: '/login', session: null })
    expect(await screen.findByRole('link', { name: '員工後台登入' })).toHaveAttribute('href', '/admin')
    unmount()
    renderWithApp(<AppRoutes />, { route: '/admin', session: null })
    expect(await screen.findByRole('link', { name: '回病人端' })).toHaveAttribute('href', '/login')
  })
})
