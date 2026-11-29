// NFR-03：病人端 6 個畫面；TC-UI-01、TC-UI-02、TC-UI-06(側邊欄求助)
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { renderWithApp } from '../test/render'

describe('病人端路由', () => {
  it('TC-UI-01 未登入開啟任一路徑都顯示登入頁', async () => {
    for (const route of ['/', '/chat', '/profile', '/itinerary', '/map', '/guide']) {
      const { unmount } = renderWithApp(<AppRoutes />, { route, session: null })
      expect(await screen.findByRole('heading', { name: '登入' })).toBeInTheDocument()
      unmount()
    }
  })

  it('TC-UI-02 登入後導覽可找到 6 個畫面', async () => {
    renderWithApp(<AppRoutes />, { route: '/chat' })
    const nav = await screen.findByRole('navigation', { name: '病人端導覽' })
    for (const name of ['使用者資訊', 'AI 對話', '今日行程', '醫院地圖', '就醫導覽資料']) {
      expect(nav).toHaveTextContent(name)
    }
  })

  it('TC-UI-25 底部分頁列恰有 5 項，沒有登出與求助(只放導覽)', async () => {
    renderWithApp(<AppRoutes />, { route: '/chat' })
    const nav = await screen.findByRole('navigation', { name: '病人端導覽' })
    expect(within(nav).getAllByRole('link')).toHaveLength(5)
    expect(within(nav).queryByRole('button')).toBeNull()
  })

  it('TC-UI-26 使用者資訊頁按登出：回到登入頁', async () => {
    renderWithApp(<AppRoutes />, { route: '/profile' })
    await userEvent.setup().click(await screen.findByRole('button', { name: '登出' }))
    expect(await screen.findByRole('heading', { name: '登入' })).toBeInTheDocument()
  })

  it('TC-UI-06／27 每個病人端畫面頂部求助列都有「我需要求助」', async () => {
    for (const route of ['/chat', '/profile', '/itinerary', '/map', '/guide']) {
      const { unmount } = renderWithApp(<AppRoutes />, { route })
      const help = await screen.findByRole('button', { name: '我需要求助' })
      expect(within(screen.getByRole('banner')).getByRole('button', { name: '我需要求助' })).toBe(help)
      unmount()
    }
  })
})
