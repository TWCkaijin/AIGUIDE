// FR-26、FR-24、D-038、D-009：TC-UI-18、19、22、23、24
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AdminApp } from '../AdminApp'
import { makeApi, renderWithApp, staffSession } from '../../test/render'

const ALL = ['部門資訊', '部門更新審核', '模型設定', '模型設定簽核', '版本紀錄', '指標', '站點登錄', '通知紀錄', '操作紀錄']

describe('後台分頁', () => {
  it('TC-UI-18 只顯示後端回傳的分頁', async () => {
    for (const tabs of [ALL, ['求助通報', '部門資訊', '站點登錄'], ['求助通報', '站點登錄'], ['求助通報', '代填今日事務', '站點登錄']]) {
      const { unmount } = renderWithApp(<AdminApp />, { session: staffSession('x', tabs) })
      const list = await screen.findByRole('tablist', { name: '後台分頁' })
      expect(within(list).getAllByRole('tab').map((t) => t.textContent)).toEqual(tabs)
      unmount()
    }
  })

  it('TC-UI-19 部門人員看不到「代填今日事務」', async () => {
    renderWithApp(<AdminApp />, { session: staffSession('department', ['部門資訊'], '檢驗科') })
    await screen.findByRole('tablist', { name: '後台分頁' })
    expect(screen.queryByRole('tab', { name: '代填今日事務' })).toBeNull()
    expect(screen.queryByText('代填今日事務')).toBeNull()
  })

  it('員工登入：換取 ID 憑證並顯示該帳號的分頁', async () => {
    const api = makeApi({ staffLogin: vi.fn().mockResolvedValue({ token: 'c', role: 'nursing_station', tabs: ['求助通報'], department: null }) })
    const { exchangeToken } = renderWithApp(<AdminApp />, { session: null, api })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('帳號代號'), 'E30572')
    await user.type(screen.getByLabelText('驗證碼'), 'code')
    await user.click(screen.getByRole('button', { name: '登入' }))
    await waitFor(() => expect(exchangeToken).toHaveBeenCalledWith('c'))
    expect(await screen.findByRole('tab', { name: '求助通報' })).toBeInTheDocument()
  })

  it('TC-UI-22 求助通報：列出姓名、年齡性別、醫囑、無障礙需求(一律)、今日行程進度與位置(D-086)', async () => {
    const alerts = [
      { id: 'H1', name: '陳志遠', age: 78, sex: '男', orders: [{ id: 'EXAM_CXR', name: '胸部 X 光' }],
        accessibility_need: true, progress: { confirmed: true, done: 1, total: 4, next_station: '放射檢查站' },
        location: null, location_text: '位置待確認', recipients: ['ALL_STAFF'], landmark: null },
      { id: 'H2', name: '林曉安', age: 34, sex: '女', orders: [], accessibility_need: false,
        progress: { confirmed: false, done: 0, total: 0, next_station: null },
        location: ['station', 'ST_CLINIC'], location_text: '門診', recipients: ['ALL_STAFF'], landmark: null },
    ]
    renderWithApp(<AdminApp />, {
      session: staffSession('nursing_station', ['求助通報']),
      api: makeApi({ helpAlerts: vi.fn().mockResolvedValue({ alerts }) }),
    })
    const first = (await screen.findByText('陳志遠')).closest('li') as HTMLElement
    const second = screen.getByText('林曉安').closest('li') as HTMLElement
    expect(first).toHaveTextContent('78 歲・男')
    expect(first).toHaveTextContent('胸部 X 光')
    expect(first).toHaveTextContent('需要無障礙路線')
    expect(first).toHaveTextContent('已完成 1／4 站，下一站：放射檢查站')
    expect(first).toHaveTextContent('位置待確認')
    expect(second).toHaveTextContent('34 歲・女')
    expect(second).toHaveTextContent('無醫囑')
    expect(second).toHaveTextContent('無障礙需求無')
    expect(second).toHaveTextContent('今日行程尚未確認')
    expect(second).toHaveTextContent('門診')
  })

  it('D-086 行程全部完成時顯示「今日行程已全部完成」', async () => {
    const alerts = [{ id: 'H3', name: '張建宏', age: 61, sex: '男', orders: [], accessibility_need: false,
      progress: { confirmed: true, done: 3, total: 3, next_station: null }, location_text: '大廳' }]
    renderWithApp(<AdminApp />, {
      session: staffSession('department', ['求助通報', '部門資訊'], '檢驗科'),
      api: makeApi({ helpAlerts: vi.fn().mockResolvedValue({ alerts }) }),
    })
    expect(await screen.findByText(/今日行程已全部完成/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '標記已處理' })).toBeEnabled()
  })

  it('TC-UI-23 檢查者模式有「使用範例」；載入後標示「範例」、只填入檢查者模式', async () => {
    const examples = [
      { id: 'checker-rules-only', value: 'rules', title: '只用規則程式', description: '只由規則程式檢查', label: '範例' },
      { id: 'checker-agent-only', value: 'agent', title: '只用專用 Agent', description: '只由專用 Agent 檢查', label: '範例' },
    ]
    const { api } = renderWithApp(<AdminApp />, {
      session: staffSession('nursing_admin', ALL),
      api: makeApi({ demoExamples: vi.fn().mockResolvedValue({ examples }) }),
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: '模型設定' }))
    expect(screen.getAllByRole('button', { name: '使用範例' })).toHaveLength(1)
    const retry = screen.getByLabelText('重試上限')
    expect(retry.parentElement).not.toHaveTextContent('使用範例')
    await user.click(screen.getByRole('button', { name: '使用範例' }))
    await user.click(await screen.findByRole('button', { name: /只用專用 Agent/ }))
    expect(screen.getByLabelText('檢查者模式')).toHaveValue('agent')
    expect(screen.getByTestId('example-label')).toHaveTextContent('範例')
    expect(screen.getByLabelText('重試上限')).toHaveValue(null)
    await user.click(screen.getByRole('button', { name: '送簽' }))
    expect(api.submitSettings).toHaveBeenCalledWith({ checker_mode: 'agent' })
  })

  it('TC-UI-24 審核分頁：核准；駁回需理由', async () => {
    const requests = {
      active: { data_version: 'v1', settings_version: 's1' },
      requests: [{ id: 'CR-1', kind: 'data', submitter: 'E20884', payload: { edges: { E1: { open: false } } }, status: 'pending', history: [{ action: 'submitted', by: 'E20884' }] }],
    }
    const { api } = renderWithApp(<AdminApp />, {
      session: staffSession('nursing_admin', ALL),
      api: makeApi({ requests: vi.fn().mockResolvedValue(requests) }),
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: '部門更新審核' }))
    const row = await screen.findByTestId('request-CR-1')
    await user.click(within(row).getByRole('button', { name: '駁回' }))
    expect(api.reject).not.toHaveBeenCalled()
    await user.type(within(row).getByLabelText('駁回理由'), '路段資料不正確')
    await user.click(within(row).getByRole('button', { name: '駁回' }))
    expect(api.reject).toHaveBeenCalledWith('CR-1', '路段資料不正確')
    await user.click(within(row).getByRole('button', { name: '核准' }))
    expect(api.approve).toHaveBeenCalledWith('CR-1')
  })

  it('TC-UI-40 自己送的申請：核准、駁回停用並說明；別人送的照常可按', async () => {
    const requests = {
      active: { data_version: 'v1', settings_version: 's1' },
      requests: [
        { id: 'CR-1', kind: 'data', submitter: 'STAFF-X', payload: { edges: { E1: { open: false } } }, status: 'pending', history: [] },
        { id: 'CR-2', kind: 'data', submitter: 'E20884', payload: { edges: { E1: { open: false } } }, status: 'pending', history: [] },
      ],
    }
    renderWithApp(<AdminApp />, { session: staffSession('nursing_admin', ALL), api: makeApi({ requests: vi.fn().mockResolvedValue(requests) }) })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: '部門更新審核' }))
    const own = await screen.findByTestId('request-CR-1')
    expect(within(own).getByRole('button', { name: '核准' })).toBeDisabled()
    expect(within(own).getByRole('button', { name: '駁回' })).toBeDisabled()
    expect(within(own).getByText('這是您自己送出的申請，需由另一位人員處理。')).toBeInTheDocument()
    const other = screen.getByTestId('request-CR-2')
    expect(within(other).getByRole('button', { name: '核准' })).toBeEnabled()
  })

  it('TC-UI-41 申請內容先顯示白話摘要，原始 JSON 收在「原始內容」', async () => {
    const requests = {
      active: { data_version: 'v1', settings_version: 's1' },
      requests: [
        { id: 'CR-1', kind: 'data', submitter: 'A', payload: { edges: { E1: { open: false } } }, status: 'pending', history: [] },
        { id: 'CR-2', kind: 'settings', submitter: 'A', payload: { checker_mode: 'both', retry_limit: 2 }, status: 'pending', history: [] },
      ],
    }
    renderWithApp(<AdminApp />, { session: staffSession('nursing_admin', ALL), api: makeApi({ requests: vi.fn().mockResolvedValue(requests) }) })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: '部門更新審核' }))
    const d = await screen.findByTestId('request-CR-1')
    expect(within(d).getByText('測試掛號櫃檯 ↔ 測試一樓大廳：暫停開放')).toBeInTheDocument()
    expect(within(d).getByText('原始內容')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '模型設定簽核' }))
    const s = await screen.findByTestId('request-CR-2')
    expect(within(s).getByText('檢查者模式：兩者都用')).toBeInTheDocument()
    expect(within(s).getByText('重試上限：2')).toBeInTheDocument()
  })

  it('部門資訊：送出本部門的路段開放狀態變更', async () => {
    const { api } = renderWithApp(<AdminApp />, { session: staffSession('department', ['部門資訊'], '檢驗科') })
    const user = userEvent.setup()
    await user.selectOptions(await screen.findByLabelText('路段'), 'E1')
    await user.selectOptions(screen.getByLabelText('狀態'), 'closed')
    await user.click(screen.getByRole('button', { name: '送審' }))
    expect(api.submitDataChange).toHaveBeenCalledWith('檢驗科', { edges: { E1: { open: false } } })
  })

  it('版本紀錄：顯示目前版本與簽核歷程', async () => {
    const requests = {
      active: { data_version: 'v2', settings_version: 's1' },
      requests: [{ id: 'CR-1', kind: 'data', submitter: 'A', payload: {}, status: 'approved', history: [{ action: 'submitted', by: 'A' }, { action: 'approved', by: 'B' }] }],
    }
    renderWithApp(<AdminApp />, {
      session: staffSession('nursing_admin', ALL),
      api: makeApi({ requests: vi.fn().mockResolvedValue(requests) }),
    })
    await userEvent.setup().click(await screen.findByRole('tab', { name: '版本紀錄' }))
    expect(await screen.findByText(/v2/)).toBeInTheDocument()
    expect(screen.getByText(/approved/)).toBeInTheDocument()
  })
})
