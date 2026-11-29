// NFR-03：病人端 6 個畫面；TC-UI-01、TC-UI-02、TC-UI-06(側邊欄求助)
import { screen } from '@testing-library/react'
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
    for (const name of ['使用者資訊', 'AI 對話', '今日行程', '醫院地圖', '就醫導覽資料', '登入頁(登出)']) {
      expect(nav).toHaveTextContent(name)
    }
  })

  it('TC-UI-06 每個病人端畫面的側邊欄都有「我需要求助」', async () => {
    for (const route of ['/chat', '/profile', '/itinerary', '/map', '/guide']) {
      const { unmount } = renderWithApp(<AppRoutes />, { route })
      expect(await screen.findByRole('button', { name: '我需要求助' })).toBeInTheDocument()
      unmount()
    }
  })
})
