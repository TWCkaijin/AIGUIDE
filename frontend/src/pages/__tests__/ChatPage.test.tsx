// FR-08、FR-28：TC-UI-07～11；TC-PROP-M4
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChatPage } from '../ChatPage'
import { PLACEHOLDERS } from '../../placeholders'
import { FALLBACK, PUBLISHED } from '../../test/fixtures'
import { makeApi, renderWithApp } from '../../test/render'
import type { PlanResult } from '../../types'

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

describe('第二輪改版(D-057～D-059)', () => {
  it('TC-UI-51 Enter 送出；輸入法組字中的 Enter 與 Shift+Enter 不送出', async () => {
    const api = makeApi({ plan: vi.fn().mockResolvedValue(PUBLISHED) })
    renderWithApp(<ChatPage />, { api })
    const user = userEvent.setup()
    const box = await screen.findByLabelText('今日事務')
    await user.type(box, '抽血')
    fireEvent.keyDown(box, { key: 'Enter', isComposing: true })
    fireEvent.keyDown(box, { key: 'Enter', keyCode: 229 })
    await user.keyboard('{Shift>}{Enter}{/Shift}')
    expect(api.plan).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    await vi.waitFor(() => expect(api.plan).toHaveBeenCalled())
    expect((api.plan as ReturnType<typeof vi.fn>).mock.calls[0][1]).toBe('抽血')
  })

  it('TC-UI-52 沒有「補充需求」欄位', async () => {
    renderWithApp(<ChatPage />, { plan: PUBLISHED })
    await screen.findByTestId('next-station')
    expect(screen.queryByLabelText('補充需求')).toBeNull()
    expect(screen.queryByRole('button', { name: '補充並重新規劃' })).toBeNull()
  })

  it('TC-UI-53 輸入提示是內建 10 組之一', async () => {
    renderWithApp(<ChatPage />)
    const box = await screen.findByLabelText('今日事務')
    expect(PLACEHOLDERS).toContain(box.getAttribute('placeholder'))
    expect(PLACEHOLDERS).toHaveLength(10)
  })

  it('TC-UI-56 完成按鈕：呼叫 complete，畫面換成下一站', async () => {
    const next = { ...PUBLISHED, next_station: { id: 'ST_X', name: '測試批價櫃檯' } }
    const api = makeApi({ complete: vi.fn().mockResolvedValue(next) })
    renderWithApp(<ChatPage />, { plan: PUBLISHED, api })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '我已抵達，完成這一站' }))
    expect(api.complete).toHaveBeenCalledWith('VISIT-MOCK-TEST01')
    expect(await screen.findByText('測試批價櫃檯', { selector: '[data-testid="next-station"]' })).toBeInTheDocument()
  })

  it('TC-UI-56 全部完成時顯示完成訊息，且不再有完成按鈕', async () => {
    const api = makeApi({ complete: vi.fn().mockResolvedValue({ status: 'all_done', message: '今日行程已全部完成，辛苦了！' }) })
    renderWithApp(<ChatPage />, { plan: PUBLISHED, api })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: '我已抵達，完成這一站' }))
    expect(await screen.findByText('今日行程已全部完成，辛苦了！')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '我已抵達，完成這一站' })).toBeNull()
  })

  it('TC-DONE-02、03 輸入「我到了」：只顯示一句提示並提醒完成按鈕，沒有另一組確認按鈕(D-082)', async () => {
    const hint = { status: 'arrival_confirm', message: '辦完測試抽血站後，請按「我已抵達，完成這一站」。', next_station: { id: 'ST_BLOOD_DRAW', name: '測試抽血站' } }
    const api = makeApi({
      plan: vi.fn().mockResolvedValue(hint),
      complete: vi.fn().mockResolvedValue({ status: 'all_done', message: '今日行程已全部完成，辛苦了！' }),
    })
    renderWithApp(<ChatPage />, { api, plan: PUBLISHED as PlanResult })
    const user = userEvent.setup()
    const arrive = await screen.findByRole('button', { name: '我已抵達，完成這一站' })
    expect(arrive.className).not.toContain('arrival-attention')
    await user.type(screen.getByLabelText('今日事務'), '我到了{Enter}')
    expect(await screen.findByText('辦完測試抽血站後，請按「我已抵達，完成這一站」。')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '確認已完成' })).toBeNull()
    expect(screen.queryByRole('button', { name: '還沒' })).toBeNull()
    expect(api.complete).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: '我已抵達，完成這一站' }).className).toContain('arrival-attention')
    await user.click(screen.getByRole('button', { name: '我已抵達，完成這一站' }))
    expect(api.complete).toHaveBeenCalled()
  })

  it('TC-Q-01 號碼等候回覆直接顯示為對話訊息', async () => {
    const api = makeApi({ plan: vi.fn().mockResolvedValue({ status: 'queue_answer', message: '目前叫到 A031，預計等候約 57 分鐘（模擬叫號資料）。' }) })
    renderWithApp(<ChatPage />, { api })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '我是A50{Enter}')
    expect(await screen.findByText(/預計等候約 57 分鐘/)).toBeInTheDocument()
  })
})

describe('引導說明意圖(D-069)', () => {
  it('TC-UI-63 need_intent 顯示訊息與可點選建議，點選後以該句送出', async () => {
    const plan = vi
      .fn()
      .mockResolvedValueOnce({ status: 'need_intent', message: '請告訴我您今天來做什麼。', suggestions: ['我要打流感疫苗', '我要開診斷證明'] })
      .mockResolvedValue(PUBLISHED)
    renderWithApp(<ChatPage />, { api: makeApi({ plan }) })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '我剛到醫院{Enter}')
    expect(await screen.findByText('請告訴我您今天來做什麼。')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '我要打流感疫苗' }))
    await vi.waitFor(() => expect(plan).toHaveBeenCalledTimes(2))
    expect(plan.mock.calls[1][1]).toBe('我要打流感疫苗')
  })
})

describe('自行輸入目的(D-070)', () => {
  it.each(['need_intent', 'need_clarification'])('TC-UI-64 %s 保留規劃，讓病人自行輸入或直接選建議', async (status) => {
    const message = status === 'need_intent' ? '請告訴我您今天來做什麼。' : '請問您今天要看哪一科？'
    const suggestion = '我今天要看診'
    const plan = vi.fn().mockResolvedValueOnce({ status, message, suggestions: [suggestion] }).mockResolvedValue(PUBLISHED)
    renderWithApp(<ChatPage />, { api: makeApi({ plan }), plan: PUBLISHED })
    const user = userEvent.setup()
    const input = await screen.findByRole('textbox', { name: '今日事務' })
    await user.type(input, '我想辦點事{Enter}')
    expect(await screen.findByText(message, { selector: '.bubble p' })).toBeInTheDocument()
    expect(screen.getByTestId('next-station')).toBeInTheDocument()
    const group = within(screen.getByRole('group', { name: '建議意圖' }))
    const other = group.getByRole('button', { name: '其他（請自行輸入）' })
    expect(group.getAllByRole('button').at(-1)).toBe(other)
    if (status === 'need_clarification') {
      expect(screen.getAllByText('AI 說明')).toHaveLength(2)
    }
    plan.mockClear()
    await user.type(input, '尚未送出的文字')
    await user.click(other)
    expect(input).toHaveFocus()
    expect(input).toHaveValue('尚未送出的文字')
    expect(plan).not.toHaveBeenCalled()
    await user.click(group.getByRole('button', { name: suggestion }))
    await vi.waitFor(() => expect(plan).toHaveBeenCalledExactlyOnceWith('VISIT-MOCK-TEST01', suggestion))
  })
})

describe('不適與直接前往(D-072、D-073)', () => {
  it('TC-DIS-03 need_help 顯示訊息與「我需要求助」按鈕，按下送出通報', async () => {
    const plan = vi.fn().mockResolvedValue({ status: 'need_help', message: '請先停下來，留在安全的地方。' })
    const { api } = renderWithApp(<ChatPage />, { api: makeApi({ plan }) })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '我跌倒了{Enter}')
    const note = await screen.findByText('請先停下來，留在安全的地方。', { selector: '.bubble p' })
    const bubble = note.closest('.bubble') as HTMLElement
    await user.click(within(bubble).getByRole('button', { name: '我需要求助' }))
    await vi.waitFor(() => expect(api.help).toHaveBeenCalledTimes(1))
    expect(screen.queryByTestId('next-station')).toBeNull()
  })

  it('TC-GO-04 direct_route 顯示路線與公尺數，沒有「我已抵達」，保留原規劃', async () => {
    const plan = vi.fn().mockResolvedValue({
      status: 'direct_route', message: '請從測試掛號櫃檯出發，前往測試抽血站。',
      destination: { id: 'N2_BLOOD_DRAW', name: '測試抽血站' },
      route_node_ids: ['N1_REGISTRATION', 'N1_LOBBY', 'N2_BLOOD_DRAW'], distance_m: 42,
    })
    renderWithApp(<ChatPage />, { api: makeApi({ plan }), plan: PUBLISHED })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '我想去抽血站{Enter}')
    expect(await screen.findByText('請從測試掛號櫃檯出發，前往測試抽血站。', { selector: '.bubble p' })).toBeInTheDocument()
    const route = screen.getByRole('list', { name: '前往路線' })
    expect(route).toHaveTextContent('測試掛號櫃檯')
    expect(route).toHaveTextContent('測試一樓大廳')
    expect(screen.getByText('約 42 公尺')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: '我已抵達，完成這一站' })).toHaveLength(1) // 只有原規劃的那顆
    expect(screen.getByTestId('next-station')).toBeInTheDocument()
  })
})

describe('開啟新行程(D-075)', () => {
  it('TC-NEW-02 確認後呼叫 reset，清空對話與規劃，回到歡迎畫面', async () => {
    const plan = vi.fn().mockResolvedValue({ status: 'need_intent', message: '請告訴我您今天來做什麼。', suggestions: [] })
    const resetVisit = vi.fn().mockResolvedValue({ ok: true })
    renderWithApp(<ChatPage />, { api: makeApi({ plan, resetVisit }), plan: PUBLISHED })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '我剛到醫院{Enter}')
    await screen.findByText('請告訴我您今天來做什麼。', { selector: '.bubble p' })
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const btn = screen.getByRole('button', { name: '開啟新行程' })
    await user.click(btn)
    expect(resetVisit).not.toHaveBeenCalled()
    expect(screen.getByTestId('next-station')).toBeInTheDocument()
    await user.click(btn)
    await vi.waitFor(() => expect(resetVisit).toHaveBeenCalledWith('VISIT-MOCK-TEST01'))
    expect(await screen.findByRole('heading', { name: '今天想去哪裡？' })).toBeInTheDocument()
    expect(screen.queryByTestId('next-station')).toBeNull()
    expect(screen.queryByText('請告訴我您今天來做什麼。')).toBeNull()
    confirm.mockRestore()
  })
})

describe('下一站卡片路線地圖(D-077)', () => {
  it('TC-CHATMAP-01 已發布規劃：依路線順序顯示經過樓層的平面圖與地圖頁連結', async () => {
    renderWithApp(<ChatPage />, { plan: PUBLISHED as PlanResult })
    const map = await screen.findByRole('region', { name: '路線地圖' })
    // D-081：一次只顯示一個樓層，依路線順序從一樓開始
    expect(within(map).getAllByText(/平面圖$/).map((c) => c.textContent)).toEqual(['一樓平面圖'])
    expect(within(map).getAllByRole('img')).toHaveLength(1)
    expect(within(map).getByRole('link', { name: /在醫院地圖開啟/ })).toHaveAttribute('href', '/map')
  })

  it('TC-CHATMAP-02 服務台備援不顯示路線地圖', async () => {
    renderWithApp(<ChatPage />, { plan: FALLBACK as PlanResult })
    expect(await screen.findByText('這個問題請向服務台詢問。')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '路線地圖' })).toBeNull()
  })

  it('TC-CHATMAP-02 沒有路線時不顯示路線地圖', async () => {
    renderWithApp(<ChatPage />, { plan: { ...PUBLISHED, route_node_ids: [] } as PlanResult })
    expect(await screen.findByTestId('next-station')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '路線地圖' })).toBeNull()
  })
})

describe('桌面懸浮側欄(D-078)', () => {
  function mockWide(matches: boolean) {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches, media: query, onchange: null,
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
      addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia
  }
  afterEach(() => {
    // @ts-expect-error 還原 jsdom 預設(沒有 matchMedia)
    delete window.matchMedia
  })

  it('TC-CHATMAP-04 寬度 ≥1024：地圖與時間資訊在側欄，卡片內不重複', async () => {
    mockWide(true)
    renderWithApp(<ChatPage />, { plan: PUBLISHED as PlanResult })
    const side = await screen.findByRole('complementary', { name: '路線地圖與時間資訊' })
    expect(within(side).getByRole('region', { name: '路線地圖' })).toBeInTheDocument()
    expect(within(side).getByText('走到下一站需要多久')).toBeInTheDocument()
    // D-085：側欄時間資訊為 2×2 小卡，側欄有依視窗計算的最大高度
    expect(within(side).getByText('走到下一站需要多久').closest('dl')?.className).toContain('timing-tiles')
    expect(side.style.maxHeight).toMatch(/px$/)
    const card = screen.getByRole('region', { name: '規劃結果' })
    expect(within(card).queryByRole('region', { name: '路線地圖' })).toBeNull()
    expect(within(card).queryByText('走到下一站需要多久')).toBeNull()
    expect(screen.getAllByRole('region', { name: '路線地圖' })).toHaveLength(1)
  })

  it('TC-CHATMAP-04 寬度 <1024：沒有側欄，地圖在卡片內', async () => {
    mockWide(false)
    renderWithApp(<ChatPage />, { plan: PUBLISHED as PlanResult })
    const card = await screen.findByRole('region', { name: '規劃結果' })
    expect(within(card).getByRole('region', { name: '路線地圖' })).toBeInTheDocument()
    expect(screen.queryByRole('complementary', { name: '路線地圖與時間資訊' })).toBeNull()
  })
})
