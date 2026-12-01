import { act, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { makeApi, renderWithApp, staffSession } from '../../test/render'
import { HelpAlertsTab } from '../HelpAlertsTab'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-02T00:00:00Z'))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('TC-HELP-14 依伺服器時間畫出剩餘比例，通報增加仍共用一個倒數計時器', async () => {
  const first = { id: 'H1', name: '甲', location_text: '位置待確認', expires_at: 1006 }
  const second = { id: 'H2', name: '乙', location_text: '位置待確認', expires_at: 1012 }
  const third = { id: 'H3', name: '丙', location_text: '位置待確認', expires_at: 1018 }
  const helpAlerts = vi.fn()
    .mockResolvedValueOnce({ server_time: 1000, ttl_seconds: 12, alerts: [first] })
    .mockResolvedValueOnce({ server_time: 1009, ttl_seconds: 12, alerts: [second, third] })
  const interval = vi.spyOn(globalThis, 'setInterval')
  renderWithApp(<HelpAlertsTab />, {
    api: makeApi({ helpAlerts }), session: staffSession('nursing_station', ['求助通報']),
  })
  await act(async () => {})
  const disk = screen.getByRole('timer')
  expect(disk).toHaveAttribute('data-fraction', '0.5')
  expect(within(disk).getByText('剩餘 6 秒')).toHaveClass('sr-only')
  expect(within(disk).getByText('6')).toBeVisible()

  await act(async () => { await vi.advanceTimersByTimeAsync(250) })
  expect(Number(disk.dataset.fraction)).toBeCloseTo(5.75 / 12)
  expect(helpAlerts).toHaveBeenCalledTimes(1)

  await act(async () => { await vi.advanceTimersByTimeAsync(2750) })
  expect(helpAlerts).toHaveBeenCalledTimes(2)
  expect(screen.queryByText('甲')).toBeNull()
  expect(screen.getAllByRole('timer').map(item => Number(item.dataset.fraction))).toEqual([0.25, 0.75])
  expect(screen.getByText('剩餘 3 秒')).toBeInTheDocument()
  expect(screen.getByText('剩餘 9 秒')).toBeInTheDocument()
  expect(interval.mock.calls.map(([, delay]) => delay).sort((a, b) => Number(a) - Number(b))).toEqual([250, 3000])
})
