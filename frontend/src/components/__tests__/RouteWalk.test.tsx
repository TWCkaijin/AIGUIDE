// D-081：路線地圖單層顯示、左右切換、模擬走動(TC-WALK-01～04)與路線清單收合(TC-ROUTE-COMPACT-01)
import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChatPage } from '../../pages/ChatPage'
import { PUBLISHED } from '../../test/fixtures'
import { renderWithApp } from '../../test/render'
import type { PlanResult } from '../../types'

// 路線：測試掛號櫃檯(1F) → 測試一樓大廳(1F) → 測試抽血站(2F)
const plan = PUBLISHED as PlanResult
const caption = (map: HTMLElement) => within(map).getAllByText(/平面圖$/).map((c) => c.textContent)
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('路線地圖模擬走動(D-081)', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('TC-WALK-01 一次一層；手動切到下一層並出現「回到我的位置」', async () => {
    renderWithApp(<ChatPage />, { plan })
    const map = await screen.findByRole('region', { name: '路線地圖' })
    expect(caption(map)).toEqual(['一樓平面圖'])
    expect(screen.getByRole('button', { name: '上一層' })).toBeDisabled()
    click('下一層')
    expect(caption(map)).toEqual(['二樓平面圖'])
    expect(screen.getByRole('button', { name: '下一層' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '回到我的位置' })).toBeInTheDocument()
  })

  it('TC-WALK-05 模擬走動與開啟地圖按鈕在地圖卡片內', async () => {
    renderWithApp(<ChatPage />, { plan })
    const map = await screen.findByRole('region', { name: '路線地圖' })
    const figure = map.querySelector('figure') as HTMLElement
    expect(within(figure).getByRole('button', { name: '開始模擬走動' })).toBeInTheDocument()
    expect(within(figure).getByRole('link', { name: /在醫院地圖開啟/ })).toBeInTheDocument()
  })

  it('TC-WALK-01 只有一層的路線不顯示切換鈕', async () => {
    renderWithApp(<ChatPage />, { plan: { ...plan, route_node_ids: ['N1_REGISTRATION', 'N1_LOBBY'] } as PlanResult })
    await screen.findByRole('region', { name: '路線地圖' })
    expect(screen.queryByRole('button', { name: '下一層' })).toBeNull()
  })

  it('TC-WALK-02、04 每 3 秒前進一個地點，換樓層時自動換圖；到終點跳出抵達確認一次', async () => {
    renderWithApp(<ChatPage />, { plan })
    const map = await screen.findByRole('region', { name: '路線地圖' })
    click('開始模擬走動')
    expect(screen.getByText('模擬位置：測試掛號櫃檯')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(2999))
    expect(screen.getByText('模擬位置：測試掛號櫃檯')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByText('模擬位置：測試一樓大廳')).toBeInTheDocument()
    expect(caption(map)).toEqual(['一樓平面圖'])
    act(() => vi.advanceTimersByTime(3000))
    expect(screen.getByText('模擬位置：測試抽血站')).toBeInTheDocument()
    expect(caption(map)).toEqual(['二樓平面圖'])
    const hint = '已模擬走到測試抽血站。辦完後請按「我已抵達，完成這一站」。' // D-082
    expect(screen.getAllByText(hint)).toHaveLength(1)
    expect(screen.queryByRole('button', { name: '確認已完成' })).toBeNull()
    expect(screen.getByRole('button', { name: '我已抵達，完成這一站' }).className).toContain('arrival-attention')
    expect(screen.getByRole('button', { name: '重新開始' })).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(9000))
    expect(screen.getAllByText(hint)).toHaveLength(1)
  })

  it('TC-WALK-02 暫停後不再前進', async () => {
    renderWithApp(<ChatPage />, { plan })
    await screen.findByRole('region', { name: '路線地圖' })
    click('開始模擬走動')
    click('暫停')
    act(() => vi.advanceTimersByTime(6000))
    expect(screen.getByText('模擬位置：測試掛號櫃檯')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '繼續' })).toBeInTheDocument()
  })

  it('TC-WALK-03 手動切換後暫停跟隨，「回到我的位置」恢復', async () => {
    renderWithApp(<ChatPage />, { plan })
    const map = await screen.findByRole('region', { name: '路線地圖' })
    click('開始模擬走動')
    click('下一層')
    act(() => vi.advanceTimersByTime(3000)) // 位置仍在一樓大廳，地圖維持使用者選的二樓
    expect(caption(map)).toEqual(['二樓平面圖'])
    click('回到我的位置')
    expect(caption(map)).toEqual(['一樓平面圖'])
    expect(screen.queryByRole('button', { name: '回到我的位置' })).toBeNull()
  })
})

describe('路線清單收合(D-081)', () => {
  it('TC-ROUTE-COMPACT-01 5 個以上地點：只顯示起終點與「經過 N 個地點」，保留跨樓層提示，可展開', async () => {
    const ids = ['N1_REGISTRATION', 'N1_LOBBY', 'N2_BLOOD_DRAW', 'N1_LOBBY', 'N1_SERVICE_DESK']
    renderWithApp(<ChatPage />, { plan: { ...plan, route_node_ids: ids } as PlanResult })
    const list = await screen.findByRole('list', { name: '路線' })
    expect(list).toHaveTextContent('測試掛號櫃檯')
    expect(list).toHaveTextContent('測試服務台')
    expect(list).not.toHaveTextContent('測試抽血站')
    const toggle = within(list).getByRole('button', { name: /經過 3 個地點/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(list).toHaveTextContent('跨樓層')
    fireEvent.click(toggle)
    expect(list).toHaveTextContent('測試抽血站')
    expect(within(list).getByRole('button', { name: /收合/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('TC-ROUTE-COMPACT-01 4 個以下不收合', async () => {
    renderWithApp(<ChatPage />, { plan })
    const list = await screen.findByRole('list', { name: '路線' })
    expect(list).toHaveTextContent('測試一樓大廳')
    expect(within(list).queryByRole('button')).toBeNull()
  })
})

describe('緩慢行進標記(D-083)', () => {
  it('TC-WALK-06 傳入行進中的點：在該點畫「目前位置」標記；沒有就不畫', async () => {
    const { render } = await import('@testing-library/react')
    const { FloorPlan } = await import('../FloorPlan')
    const { STATIC_WITH_LAYOUT } = await import('../../test/fixtures')
    const data = STATIC_WITH_LAYOUT as unknown as Parameters<typeof FloorPlan>[0]['data']
    const ids = ['N1_REGISTRATION', 'N1_LOBBY']
    const { container, rerender } = render(
      <FloorPlan data={data} floorId="1F" currentNodeId={null} destNodeId="N1_LOBBY" routeNodeIds={ids} walkerPoint={[100, 250]} />,
    )
    const walker = container.querySelector('[data-testid="route-walker"]') as SVGGElement
    expect(walker).not.toBeNull()
    expect(walker.getAttribute('transform')).toContain('translate(100 250)')
    expect(walker).toHaveTextContent('目前位置')
    rerender(<FloorPlan data={data} floorId="1F" currentNodeId="N1_REGISTRATION" destNodeId="N1_LOBBY" routeNodeIds={ids} />)
    expect(container.querySelector('[data-testid="route-walker"]')).toBeNull()
  })
})
