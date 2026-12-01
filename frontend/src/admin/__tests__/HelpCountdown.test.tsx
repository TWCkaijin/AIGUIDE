// D-061：後台通報顯示剩餘秒數並倒數
import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HelpAlertsTab } from '../HelpAlertsTab'
import { makeApi, renderWithApp, staffSession } from '../../test/render'

describe('後台求助通報倒數(D-061)', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('TC-HELP-12 顯示剩餘秒數、每秒倒數，輪詢後消失的通報會移除', async () => {
    const helpAlerts = vi
      .fn()
      .mockResolvedValueOnce({ alerts: [{ name: '林曉安', location_text: '位置待確認', remaining_seconds: 10 }] })
      .mockResolvedValue({ alerts: [] })
    renderWithApp(<HelpAlertsTab />, { api: makeApi({ helpAlerts }), session: staffSession('nursing_station', ['求助通報']) })
    expect(await screen.findByText('林曉安')).toBeInTheDocument()
    expect(screen.getByText(/剩餘 10 秒/)).toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    expect(screen.getByText(/剩餘 8 秒/)).toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500)
    })
    expect(screen.queryByText('林曉安')).toBeNull()
  })
})
