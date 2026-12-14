import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { AdminApp } from '../AdminApp'
import { makeApi, renderWithApp, staffSession } from '../../test/render'

it('TC-ADM-11 處理後從即時清單移至歷史，顯示處理人', async () => {
  const alert = { id: 'H-1', name: '測試病人', location_text: '位置待確認', remaining_seconds: 10 }
  const resolved = { ...alert, resolved_by: '員工甲', resolved_at: '2026-12-02T06:00:00Z' }
  const helpAlerts = vi.fn().mockResolvedValueOnce({ alerts: [alert], resolved: [] })
    .mockResolvedValue({ alerts: [], resolved: [resolved] })
  const resolveHelp = vi.fn().mockResolvedValue({ ok: true })
  renderWithApp(<AdminApp />, {
    session: staffSession('nursing_station', ['求助通報']), api: makeApi({ helpAlerts, resolveHelp }),
  })
  const button = await screen.findByRole('button', { name: /標記已處理/ })
  await userEvent.setup().click(button)
  expect(resolveHelp).toHaveBeenCalledWith('H-1')
  const history = await screen.findByRole('region', { name: '最近已處理' })
  expect(await within(history).findByText(/員工甲/)).toBeInTheDocument()
  expect(within(history).getByText('測試病人')).toBeInTheDocument()
  // TC-UI-22b：已處理區塊與紀錄卡的排版結構
  expect(history.className).toContain('resolved-help')
  expect(within(history).getByRole('heading', { name: '最近已處理' }).className).toContain('headline')
  const card = within(history).getByText('測試病人').closest('li') as HTMLElement
  expect(card.className).toContain('resolved-card')
  expect(card.querySelector('.resolved-card-who')).not.toBeNull()
  expect(screen.queryByRole('button', { name: /標記已處理/ })).not.toBeInTheDocument()
})

it('TC-ADM-12、13 護理行政可從分頁開啟操作紀錄，核對帳號、動作及對象', async () => {
  const audit = vi.fn().mockResolvedValue({ entries: [{
    at: '2026-12-02T06:10:00Z', actor: 'X1', actor_name: '測試員工', action: 'submit_settings',
    target: 'CR-X', detail: '模型設定',
  }] })
  renderWithApp(<AdminApp />, {
    session: staffSession('nursing_admin', ['版本紀錄', '操作紀錄']), api: makeApi({ audit }),
  })
  await userEvent.setup().click(await screen.findByRole('tab', { name: '操作紀錄' }))
  const table = await screen.findByRole('table', { name: '操作紀錄' })
  for (const value of ['X1', '測試員工', '設定送簽', 'CR-X']) expect(table).toHaveTextContent(value)
})

it.each(['指標', '站點登錄', '通知紀錄'])('TC-ADM-13 %s 可從權限分頁進入對應內容', async tab => {
  renderWithApp(<AdminApp />, { session: staffSession('nursing_admin', ['版本紀錄', tab]) })
  await userEvent.setup().click(await screen.findByRole('tab', { name: tab }))
  expect(await within(screen.getByRole('tabpanel')).findByRole('heading', { name: tab })).toBeInTheDocument()
})

it('TC-ADM-13 側欄可用方向鍵、Home 及 End 依可見分頁移動焦點', async () => {
  const user = userEvent.setup()
  renderWithApp(<AdminApp />, { session: staffSession('nursing_station', ['求助通報', '站點登錄']) })
  const first = await screen.findByRole('tab', { name: '求助通報' })
  const last = screen.getByRole('tab', { name: '站點登錄' })
  first.focus()
  await user.keyboard('{ArrowDown}')
  expect(last).toHaveFocus()
  expect(last).toHaveAttribute('aria-selected', 'true')
  await user.keyboard('{Home}')
  expect(first).toHaveFocus()
  await user.keyboard('{End}')
  expect(last).toHaveFocus()
})
