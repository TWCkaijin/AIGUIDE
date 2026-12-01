// NFR-05：TC-UI-16
import { screen, within } from '@testing-library/react'
import { useEffect } from 'react'
import { useApp } from '../../AppContext'
import { PUBLISHED, STATIC } from '../../test/fixtures'
import { describe, expect, it, vi } from 'vitest'
import { MapPage } from '../MapPage'
import { makeApi, renderWithApp } from '../../test/render'

function SetStation({ id }: { id: string }) {
  const { setStationId } = useApp()
  useEffect(() => setStationId(id), [id, setStationId])
  return null
}

const WITH_CLOSED = {
  ...STATIC,
  edges: [
    ...STATIC.edges,
    { id: 'E3', from: 'N1_LOBBY', to: 'N1_SERVICE_DESK', length_m: 8, accessible: false, open: false },
  ],
}

describe('醫院地圖頁', () => {
  it('TC-UI-16 依樓層列出節點與路段，名稱取自靜態資料', async () => {
    renderWithApp(<MapPage />)
    const f1 = await screen.findByRole('region', { name: '一樓' })
    const f2 = screen.getByRole('region', { name: '二樓' })
    expect(within(f1).getByText('測試掛號櫃檯')).toBeInTheDocument()
    expect(within(f1).getByText('測試一樓大廳')).toBeInTheDocument()
    expect(within(f2).getByText('測試抽血站')).toBeInTheDocument()
    const edges = screen.getByRole('list', { name: '路段' })
    expect(edges).toHaveTextContent('測試一樓大廳')
    expect(edges).toHaveTextContent('30')
    expect(edges).toHaveTextContent('無法使用輪椅')
  })

  it('TC-UI-35 每個樓層一張示意平面圖，有名稱與說明，文字清單仍在', async () => {
    renderWithApp(<MapPage />)
    const plan1 = await screen.findByRole('img', { name: /一樓示意平面圖/ })
    expect(within(plan1).getByText('測試掛號櫃檯')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: '二樓' })) // D-065：一次只顯示一層
    expect(await screen.findByRole('img', { name: /二樓示意平面圖/ })).toBeInTheDocument()
    expect(screen.getAllByText('示意圖，非實際比例').length).toBeGreaterThan(0)
    expect(screen.getByRole('list', { name: '路段' })).toBeInTheDocument()
  })

  it('TC-UI-36 起點、目的地與路線在圖上以文字與樣式標示', async () => {
    renderWithApp(
      <>
        <SetStation id="ST_REGISTRATION" />
        <MapPage />
      </>,
      { plan: PUBLISHED as never },
    )
    const plan1 = await screen.findByRole('img', { name: /一樓示意平面圖/ })
    expect(within(plan1).getByText('目前位置')).toBeInTheDocument()
    expect(plan1.querySelectorAll('[data-route="true"]').length).toBeGreaterThan(0)
    await userEvent.setup().click(screen.getByRole('button', { name: '二樓' }))
    const plan2 = await screen.findByRole('img', { name: /二樓示意平面圖/ })
    expect(within(plan2).getByText('目的地')).toBeInTheDocument()
  })

  it('TC-UI-37 不適合輪椅或暫停開放的路段以虛線與文字標示', async () => {
    renderWithApp(<MapPage />, { api: makeApi({ staticData: () => Promise.resolve(WITH_CLOSED) }) })
    const plan1 = await screen.findByRole('img', { name: /一樓示意平面圖/ })
    const dashed = plan1.querySelector('[data-edge="E3"]')
    expect(dashed).not.toBeNull()
    expect(dashed?.getAttribute('stroke-dasharray')).toBeTruthy()
    expect(within(plan1).getByText(/暫停開放/)).toBeInTheDocument()
  })
})

// ---- 產品化改版 v3(D-050；TC-UI-44～47) ----
import userEvent from '@testing-library/user-event'
import { STATIC_WITH_LAYOUT } from '../../test/fixtures'

const withLayout = () => makeApi({ staticData: vi.fn().mockResolvedValue(STATIC_WITH_LAYOUT) })

describe('醫院地圖 v3', () => {
  it('TC-UI-44 放大、縮小、重設視野；有上下限', async () => {
    renderWithApp(<MapPage />, { api: withLayout() })
    const view = await screen.findByTestId('map-viewport')
    const zoom = () => Number(view.getAttribute('data-zoom'))
    const user = userEvent.setup()
    const start = zoom()
    await user.click(screen.getByRole('button', { name: '放大' }))
    expect(zoom()).toBeGreaterThan(start)
    await user.click(screen.getByRole('button', { name: '重設視野' }))
    expect(zoom()).toBe(start)
    await user.click(screen.getByRole('button', { name: '縮小' }))
    expect(zoom()).toBeLessThan(start)
    for (let i = 0; i < 30; i++) await user.click(screen.getByRole('button', { name: '放大' }))
    const max = zoom()
    await user.click(screen.getByRole('button', { name: '放大' }))
    expect(zoom()).toBe(max)
    for (let i = 0; i < 60; i++) await user.click(screen.getByRole('button', { name: '縮小' }))
    const min = zoom()
    await user.click(screen.getByRole('button', { name: '縮小' }))
    expect(zoom()).toBe(min)
  })

  it('TC-UI-45 聚焦路線：切到路線起點所在樓層；沒有路線時停用', async () => {
    const { unmount } = renderWithApp(<MapPage />, { api: withLayout() })
    expect(await screen.findByRole('button', { name: '聚焦路線' })).toBeDisabled()
    unmount()
    renderWithApp(<MapPage />, { api: withLayout(), plan: PUBLISHED as never })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '二樓' }))
    const view = screen.getByTestId('map-viewport')
    const before = view.getAttribute('data-zoom')
    await user.click(screen.getByRole('button', { name: '聚焦路線' }))
    expect(screen.getByRole('button', { name: '一樓' })).toHaveAttribute('aria-pressed', 'true')
    expect(view.getAttribute('data-zoom')).not.toBeNull()
    expect(before).not.toBeNull()
  })

  it('TC-UI-46 逐步導覽：第 n 步／共 m 步，上一步／下一步，跨樓層自動換樓層', async () => {
    renderWithApp(<MapPage />, { api: withLayout(), plan: PUBLISHED as never })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '逐步導覽' }))
    const panel = screen.getByRole('region', { name: '逐步導覽' })
    expect(within(panel).getByText('第 1 步／共 2 步')).toBeInTheDocument()
    expect(within(panel).getByText('從測試掛號櫃檯走到測試一樓大廳')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: '上一步' })).toBeDisabled()
    await user.click(within(panel).getByRole('button', { name: '下一步' }))
    expect(within(panel).getByText('第 2 步／共 2 步')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: '下一步' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '二樓' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelectorAll('[data-guide-active="true"]').length).toBeGreaterThan(0)
    await user.click(within(panel).getByRole('button', { name: '上一步' }))
    expect(within(panel).getByText('第 1 步／共 2 步')).toBeInTheDocument()
  })

  it('TC-UI-47 有 layout：路線沿走廊折線、牆壁畫出來', async () => {
    renderWithApp(<MapPage />, { api: withLayout(), plan: PUBLISHED as never })
    const plan1 = await screen.findByRole('img', { name: /一樓示意平面圖/ })
    expect(plan1.querySelectorAll('[data-wall]').length).toBe(2)
    const line = plan1.querySelector('[data-testid="route-line-1F"]')
    expect(line?.getAttribute('data-points')).toContain('100,200')
    expect(line?.getAttribute('data-points')).toBe('100,300 100,200 300,200')
  })
})

describe('樓層切換(D-065)', () => {
  it('TC-UI-58 沒有「全部樓層」；預設第一層；一次只顯示一層，文字清單仍列出所有樓層', async () => {
    renderWithApp(<MapPage />, { api: withLayout() })
    const group = await screen.findByRole('group', { name: '樓層切換' })
    expect(within(group).queryByRole('button', { name: '全部樓層' })).toBeNull()
    const buttons = within(group).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual(['一樓', '二樓'])
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
    expect(document.querySelectorAll('figure.floor-plan-card')).toHaveLength(1)
    expect(screen.getAllByRole('region').length).toBeGreaterThan(0) // 文字清單的樓層區塊
  })
})
