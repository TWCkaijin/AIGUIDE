// FR-08、FR-28：TC-UI-07～11；TC-PROP-M4
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ChatPage } from '../ChatPage'
import { FALLBACK, PUBLISHED } from '../../test/fixtures'
import { makeApi, renderWithApp } from '../../test/render'

describe('AI 對話頁', () => {
  it('TC-UI-07 空白或只有空格：不送出', async () => {
    const { api } = renderWithApp(<ChatPage />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '送出' }))
    await user.type(screen.getByLabelText('今日事務'), '   ')
    await user.click(screen.getByRole('button', { name: '送出' }))
    expect(api.plan).not.toHaveBeenCalled()
    expect(api.createVisit).not.toHaveBeenCalled()
  })

  it('TC-UI-08 送出後顯示下一站、路線節點名稱與 AI 說明', async () => {
    const api = makeApi({ plan: vi.fn().mockResolvedValue(PUBLISHED) })
    renderWithApp(<ChatPage />, { api })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '抽血')
    await user.click(screen.getByRole('button', { name: '送出' }))
    expect(await screen.findByText('測試抽血站', { selector: '[data-testid="next-station"]' })).toBeInTheDocument()
    const route = screen.getByRole('list', { name: '路線' })
    expect(route).toHaveTextContent('測試掛號櫃檯')
    expect(route).toHaveTextContent('測試一樓大廳')
    expect(route).toHaveTextContent('測試抽血站')
    expect(screen.getByText('請先往大廳，再搭電梯到二樓。')).toBeInTheDocument()
    expect(screen.getByText('AI 說明')).toBeInTheDocument() // TC-UI-28
    expect((api.plan as ReturnType<typeof vi.fn>).mock.calls[0].slice(0, 2)).toEqual(['VISIT-MOCK-TEST01', '抽血'])
  })

  it('TC-UI-09 要求選擇起點：選定後帶著起點重送', async () => {
    const plan = vi
      .fn()
      .mockResolvedValueOnce({ status: 'needs_start_selection', message: '請先選擇你目前所在的站點' })
      .mockResolvedValueOnce(PUBLISHED)
    renderWithApp(<ChatPage />, { api: makeApi({ plan }) })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '抽血')
    await user.click(screen.getByRole('button', { name: '送出' }))
    expect(await screen.findByText('請先選擇你目前所在的站點')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('目前所在站點'), 'N1_REGISTRATION')
    await user.click(screen.getByRole('button', { name: '確認起點' }))
    expect(await screen.findByTestId('next-station')).toBeInTheDocument()
    expect(plan.mock.calls[1]).toEqual(['VISIT-MOCK-TEST01', '抽血', 'N1_REGISTRATION'])
  })

  it('TC-UI-10 服務台備援：顯示備援文字與路線，不顯示 AI 說明', async () => {
    renderWithApp(<ChatPage />, { api: makeApi({ plan: vi.fn().mockResolvedValue(FALLBACK) }) })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '我是不是發燒了')
    await user.click(screen.getByRole('button', { name: '送出' }))
    expect(await screen.findByText('這個問題請向服務台詢問。')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: '路線' })).toHaveTextContent('測試服務台')
    expect(screen.queryByTestId('next-station')).toBeNull()
  })

  it('TC-UI-11 補充需求：有內容才重新規劃', async () => {
    const replan = vi.fn().mockResolvedValue(PUBLISHED)
    renderWithApp(<ChatPage />, { plan: PUBLISHED, api: makeApi({ replan }) })
    const user = userEvent.setup()
    await screen.findByTestId('next-station')
    await user.type(screen.getByLabelText('補充需求'), '   ')
    await user.click(screen.getByRole('button', { name: '補充並重新規劃' }))
    expect(replan).not.toHaveBeenCalled()
    await user.clear(screen.getByLabelText('補充需求'))
    await user.type(screen.getByLabelText('補充需求'), '想先去廁所')
    await user.click(screen.getByRole('button', { name: '補充並重新規劃' }))
    expect(replan.mock.calls[0].slice(0, 2)).toEqual(['VISIT-MOCK-TEST01', '想先去廁所'])
  })
})

describe('範例問題(D-049)', () => {
  it('TC-UI-43 有可點選的範例問題；點選即以該問題送出規劃', async () => {
    const api = makeApi({ plan: vi.fn().mockResolvedValue(PUBLISHED) })
    renderWithApp(<ChatPage />, { api })
    const user = userEvent.setup()
    const list = await screen.findByRole('list', { name: '範例問題' })
    const buttons = screen.getAllByRole('button').filter((b) => list.contains(b))
    expect(buttons.length).toBeGreaterThanOrEqual(3)
    const text = buttons[0].textContent ?? ''
    await user.click(buttons[0])
    await vi.waitFor(() => expect(api.plan).toHaveBeenCalled())
    expect((api.plan as ReturnType<typeof vi.fn>).mock.calls[0][1]).toBe(text.trim())
    expect(await screen.findByText(text.trim(), { selector: '.bubble *, .bubble' })).toBeInTheDocument()
  })
})

describe('對話輸入列(D-054)', () => {
  it('TC-UI-49 輸入框與送出鈕在同一個膠囊內，「今日事務」標籤仍可被讀出', async () => {
    renderWithApp(<ChatPage />, { api: makeApi() })
    const input = await screen.findByLabelText('今日事務')
    const pill = input.closest('.composer-pill')
    expect(pill).not.toBeNull()
    expect(pill!.contains(screen.getByRole('button', { name: '送出' }))).toBe(true)
  })
})
