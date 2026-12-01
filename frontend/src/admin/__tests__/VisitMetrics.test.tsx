import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { ApiError } from '../../api'
import { makeApi, renderWithApp, staffSession } from '../../test/render'
import { AdminApp } from '../AdminApp'

it('TC-ADM-04、05 指標顯示無資料、依路段表格與必要步驟率，按重新整理再載入', async () => {
  const user = userEvent.setup()
  const metrics = vi.fn()
    .mockResolvedValueOnce({ indicator_a: [], indicator_b: { rate_percent: null, numerator: 0, denominator: 0, missing_log_count: 0 } })
    .mockResolvedValue({ indicator_a: [{ from: 's1', to: 's2', from_name: '起點甲', to_name: '目的地乙', avg_seconds: 15, valid: 2, missing: 0, aborted: 1 }],
      indicator_b: { rate_percent: 75, numerator: 3, denominator: 4, missing_log_count: 1 } })
  renderWithApp(<AdminApp />, { api: makeApi({ metrics }), session: staffSession('nursing_admin', ['指標']) })
  expect((await screen.findAllByText('尚無資料')).length).toBeGreaterThan(0)
  expect(metrics).toHaveBeenCalledTimes(1)
  await user.click(screen.getByRole('button', { name: '重新整理' }))
  expect(await screen.findByRole('table')).toHaveTextContent('起點甲')
  expect(screen.getByRole('table')).toHaveTextContent('目的地乙')
  expect(screen.getByText('75%')).toBeVisible()
  expect(metrics).toHaveBeenCalledTimes(2)
})

it('TC-ADM-06、07 站務選就醫和實際站點，顯示核查原因與成功結果', async () => {
  const user = userEvent.setup()
  const visits = vi.fn().mockResolvedValue({ visits: [{ visit_id: 'v1', patient_name: '測試病人', purpose: 'regular',
    next_station: { id: 'ST_REGISTRATION', name: '測試掛號櫃檯' }, completed: 0, total: 2 }] })
  const stationComplete = vi.fn().mockRejectedValueOnce(new ApiError(409, '前置步驟尚未完成')).mockResolvedValue({ ok: true })
  renderWithApp(<AdminApp />, { api: makeApi({ visits, stationComplete }), session: staffSession('department', ['站點登錄']) })
  expect(await screen.findByRole('option', { name: /測試病人.*測試掛號櫃檯/ })).toBeVisible()
  await user.selectOptions(screen.getByLabelText('就醫'), 'v1')
  await user.selectOptions(screen.getByLabelText('站點'), 'ST_BLOOD_DRAW')
  await user.click(screen.getByRole('button', { name: '登錄完成' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('前置步驟尚未完成')
  expect(screen.getByRole('alert')).toHaveTextContent('請由站務人員引導病人至正確站點')
  await user.selectOptions(screen.getByLabelText('站點'), 'ST_REGISTRATION')
  await user.click(screen.getByRole('button', { name: '登錄完成' }))
  expect(await screen.findByText('已登錄')).toBeVisible()
  expect(stationComplete.mock.calls).toEqual([['v1', 'ST_BLOOD_DRAW'], ['v1', 'ST_REGISTRATION']])
  expect(visits).toHaveBeenCalledTimes(2)
})
