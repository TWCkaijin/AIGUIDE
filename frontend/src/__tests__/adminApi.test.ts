import { afterEach, expect, it, vi } from 'vitest'
import { createApi } from '../api'

afterEach(() => vi.unstubAllGlobals())

it('TC-ADM-07 站點核查的 HTTP 409 保留後端訊息', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
    ok: false, reason: 'prerequisite_missing', message: '請先完成掛號',
  }), { status: 409 }))
  vi.stubGlobal('fetch', fetch)
  await expect(createApi().stationComplete('V1', 'S2')).rejects.toMatchObject({ status: 409, message: '請先完成掛號' })
  expect(fetch).toHaveBeenCalledWith('/api/staff/visits/V1/station-complete',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ station_id: 'S2' }) }))
})

it('TC-ADM-11 請求歷史時帶 include=resolved，原有即時查詢仍可使用', async () => {
  const fetch = vi.fn().mockImplementation(async () => new Response('{}'))
  vi.stubGlobal('fetch', fetch)
  await createApi().helpAlerts()
  await createApi().helpAlerts(true)
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/api/staff/help-alerts', '/api/staff/help-alerts?include=resolved'])
})
