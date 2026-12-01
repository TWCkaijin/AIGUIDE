// D-068：TC-UI-62
import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useApp } from '../../AppContext'
import { PUBLISHED } from '../../test/fixtures'
import { makeApi, renderWithApp } from '../../test/render'
import { PlanSync } from '../PlanSync'

function Probe() {
  const { plan } = useApp()
  return <p data-testid="probe">{plan?.next_station?.name ?? '無'}</p>
}

describe('同步服務台代填的規劃(D-068)', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('TC-UI-62 不同規劃編號時更新畫面；相同編號不更新', async () => {
    const same = { ...PUBLISHED, plan_id: 'PLAN-1' }
    const newer = { ...PUBLISHED, plan_id: 'PLAN-2', next_station: { id: 'ST_X', name: '服務台代填的新站' } }
    const currentPlan = vi.fn().mockResolvedValue(same)
    const api = makeApi({ currentPlan })
    renderWithApp(
      <>
        <PlanSync />
        <Probe />
      </>,
      { api, plan: same as never },
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5200)
    })
    expect(currentPlan).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('probe')).toHaveTextContent('測試抽血站') // 相同編號：不變
    currentPlan.mockResolvedValue(newer)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5200)
    })
    expect(screen.getByTestId('probe')).toHaveTextContent('服務台代填的新站')
  })

  it('尚無規劃(status=none)時不覆蓋畫面', async () => {
    const api = makeApi({ currentPlan: vi.fn().mockResolvedValue({ status: 'none' }) })
    renderWithApp(
      <>
        <PlanSync />
        <Probe />
      </>,
      { api, plan: { ...PUBLISHED, plan_id: 'PLAN-1' } as never },
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5200)
    })
    expect(screen.getByTestId('probe')).toHaveTextContent('測試抽血站')
  })
})
