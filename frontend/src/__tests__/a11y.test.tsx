// TC-UI-31：以 axe 檢查各畫面的無障礙違規(jsdom 無法計算對比，對比另以計算驗證，見 DEVLOG)
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { PUBLISHED } from '../test/fixtures'
import { renderWithApp, staffSession } from '../test/render'

async function violations(container: HTMLElement) {
  const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
}

describe('無障礙檢查(axe)', () => {
  it('登入頁', async () => {
    const { container } = renderWithApp(<AppRoutes />, { route: '/login', session: null })
    await screen.findByRole('heading', { name: '登入' })
    expect(await violations(container)).toEqual([])
  })

  for (const [route, heading] of [
    ['/chat', 'AI 對話'],
    ['/itinerary', '今日行程'],
    ['/profile', '使用者資訊'],
    ['/map', '醫院地圖'],
    ['/guide', '就醫導覽資料'],
  ] as const) {
    it(`病人端 ${heading}`, async () => {
      const { container } = renderWithApp(<AppRoutes />, { route, plan: PUBLISHED })
      await screen.findByRole('heading', { name: heading })
      await waitFor(() => expect(container.querySelectorAll('li, section[aria-label], [data-testid]').length).toBeGreaterThan(0))
      expect(await violations(container)).toEqual([])
    })
  }

  const ALL = ['部門資訊', '部門更新審核', '模型設定', '模型設定簽核', '版本紀錄', '指標', '站點登錄', '通知紀錄', '操作紀錄']
  for (const tab of ALL) {
    it(`後台 ${tab}`, async () => {
      const { container } = renderWithApp(<AppRoutes />, { route: '/admin', session: staffSession('nursing_admin', ALL) })
      await userEvent.setup().click(await screen.findByRole('tab', { name: tab }))
      await screen.findByRole('heading', { name: tab })
      expect(await violations(container)).toEqual([])
    })
  }

  for (const tab of ['求助通報', '代填今日事務']) {
    it(`後台 ${tab}`, async () => {
      const { container } = renderWithApp(<AppRoutes />, {
        route: '/admin',
        session: staffSession('service_desk', ['求助通報', '代填今日事務']),
      })
      await userEvent.setup().click(await screen.findByRole('tab', { name: tab }))
      await screen.findByRole('heading', { name: tab })
      expect(await violations(container)).toEqual([])
    })
  }
})
