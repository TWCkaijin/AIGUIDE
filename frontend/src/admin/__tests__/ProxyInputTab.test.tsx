// FR-27：TC-UI-20、TC-UI-21(TC-PROXY-01～03)
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AdminApp } from '../AdminApp'
import { PUBLISHED } from '../../test/fixtures'
import { makeApi, renderWithApp, staffSession } from '../../test/render'

const DESK = staffSession('service_desk', ['求助通報', '代填今日事務'])

async function open() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('tab', { name: '代填今日事務' }))
  return user
}

describe('代填今日事務', () => {
  it('TC-CLR-03 服務台看到 AI 的問句並可在同一就醫補答', async () => {
    const question = '請問您今天要做哪項檢查？'
    const proxyPlan = vi.fn()
      .mockResolvedValueOnce({ status: 'need_clarification', message: question, patient_name: '測試病人' })
      .mockResolvedValueOnce({ ...PUBLISHED, patient_name: '測試病人' })
    renderWithApp(<AdminApp />, { session: DESK, api: makeApi({ proxyPlan }) })
    const user = await open()
    await user.type(screen.getByLabelText('模擬身分'), 'MOCK-ABC123')
    const input = screen.getByLabelText('今日事務')
    await user.type(input, '我今天要檢查')
    await user.click(screen.getByRole('button', { name: '代填並規劃' }))
    expect(await screen.findByText(question)).toBeInTheDocument()
    expect(screen.getByText('AI 說明')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '我要做健康檢查')
    await user.click(screen.getByRole('button', { name: '代填並規劃' }))
    expect(await screen.findByTestId('next-station')).toBeInTheDocument()
    expect(proxyPlan.mock.lastCall).toEqual(['VISIT-MOCK-ABC123', '我要做健康檢查', undefined])
  })

  it('TC-UI-20 空白或只有空格：不送出', async () => {
    const { api } = renderWithApp(<AdminApp />, { session: DESK })
    const user = await open()
    await user.type(screen.getByLabelText('模擬身分'), 'MOCK-ABC123')
    await user.type(screen.getByLabelText('今日事務'), '   ')
    await user.click(screen.getByRole('button', { name: '代填並規劃' }))
    expect(api.proxyPlan).not.toHaveBeenCalled()
  })

  it('TC-UI-21 送出後顯示規劃結果與病人姓名', async () => {
    const proxyPlan = vi.fn().mockResolvedValue({ ...PUBLISHED, patient_name: '測試病人' })
    renderWithApp(<AdminApp />, { session: DESK, api: makeApi({ proxyPlan }) })
    const user = await open()
    await user.type(screen.getByLabelText('模擬身分'), 'MOCK-ABC123')
    await user.type(screen.getByLabelText('今日事務'), '看診後領藥')
    await user.click(screen.getByRole('button', { name: '代填並規劃' }))
    expect(await screen.findByText(/測試病人/)).toBeInTheDocument()
    expect(proxyPlan.mock.calls[0].slice(0, 2)).toEqual(['VISIT-MOCK-ABC123', '看診後領藥'])
    expect(await screen.findByTestId('next-station')).toHaveTextContent('測試抽血站')
    expect(screen.queryByRole('region', { name: '路線地圖' })).toBeNull() // TC-CHATMAP-02
  })

  it('需要起點時，服務台選擇起點後重送', async () => {
    const proxyPlan = vi
      .fn()
      .mockResolvedValueOnce({ status: 'needs_start_selection', message: '請先選擇你目前所在的站點', patient_name: '測試病人' })
      .mockResolvedValueOnce({ ...PUBLISHED, patient_name: '測試病人' })
    renderWithApp(<AdminApp />, { session: DESK, api: makeApi({ proxyPlan }) })
    const user = await open()
    await user.type(screen.getByLabelText('模擬身分'), 'MOCK-ABC123')
    await user.type(screen.getByLabelText('今日事務'), '領藥')
    await user.click(screen.getByRole('button', { name: '代填並規劃' }))
    await user.selectOptions(await screen.findByLabelText('病人目前所在站點'), 'N1_REGISTRATION')
    await user.click(screen.getByRole('button', { name: '確認起點' }))
    expect(proxyPlan.mock.calls[1]).toEqual(['VISIT-MOCK-ABC123', '領藥', 'N1_REGISTRATION'])
  })

  it('查無此人時顯示錯誤', async () => {
    const proxyPlan = vi.fn().mockRejectedValue(new Error('找不到'))
    renderWithApp(<AdminApp />, { session: DESK, api: makeApi({ proxyPlan }) })
    const user = await open()
    await user.type(screen.getByLabelText('模擬身分'), 'MOCK-ZZZZZZ')
    await user.type(screen.getByLabelText('今日事務'), '領藥')
    await user.click(screen.getByRole('button', { name: '代填並規劃' }))
    expect(await screen.findByText(/找不到/)).toBeInTheDocument()
  })
})
