// NFR-05：TC-UI-16
import { screen, within } from '@testing-library/react'
import { useEffect } from 'react'
import { useApp } from '../../AppContext'
import { PUBLISHED, STATIC } from '../../test/fixtures'
import { describe, expect, it } from 'vitest'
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
    expect(screen.getByRole('img', { name: /二樓示意平面圖/ })).toBeInTheDocument()
    expect(within(plan1).getByText('測試掛號櫃檯')).toBeInTheDocument()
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
    const plan2 = screen.getByRole('img', { name: /二樓示意平面圖/ })
    expect(within(plan2).getByText('目的地')).toBeInTheDocument()
    expect(plan1.querySelectorAll('[data-route="true"]').length).toBeGreaterThan(0)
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
