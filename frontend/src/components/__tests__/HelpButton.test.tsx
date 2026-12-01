// FR-23：TC-UI-06
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { HelpButton } from '../HelpButton'
import { renderWithApp } from '../../test/render'

describe('HelpButton', () => {
  it('按下後送出通報並顯示已通報', async () => {
    const { api } = renderWithApp(<HelpButton />)
    await userEvent.setup().click(screen.getByRole('button', { name: '我需要求助' }))
    expect(api.help).toHaveBeenCalledTimes(1) // 一次點擊直接通報，沒有確認視窗(TC-UI-27)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText(/已通報護理站與服務台/)).toBeInTheDocument()
  })

  it('通報失敗時顯示錯誤，不顯示已通報', async () => {
    const { api } = renderWithApp(<HelpButton />, {
      api: (await import('../../test/render')).makeApi({ help: () => Promise.reject(new Error('網路錯誤')) }),
    })
    await userEvent.setup().click(screen.getByRole('button', { name: '我需要求助' }))
    expect(await screen.findByText(/通報失敗/)).toBeInTheDocument()
    expect(screen.queryByText(/已通報護理站與服務台/)).toBeNull()
    expect(api).toBeTruthy()
  })

  it('求助回覆橫幅可關閉，關閉後再按求助仍會重新顯示', async () => {
    const { api } = renderWithApp(<HelpButton />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '我需要求助' }))
    expect(await screen.findByText(/已通報護理站與服務台/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '關閉' }))
    expect(screen.queryByText(/已通報護理站與服務台/)).toBeNull()
    await user.click(screen.getByRole('button', { name: '我需要求助' }))
    expect(await screen.findByText(/已通報護理站與服務台/)).toBeInTheDocument()
    expect(api.help).toHaveBeenCalledTimes(2)
  })
})

describe('HelpButton 地標引導(ui-design.md Q5)', () => {
  const LM = { id: 'LM_CLOCK', name: '測試大型時鐘', route_node_ids: ['N1_REGISTRATION', 'N1_LOBBY'], length_m: 10 }

  it('TC-UI-29 選過起點：求助帶站點，並顯示地標與路線', async () => {
    const { ChatPage } = await import('../../pages/ChatPage')
    const { makeApi } = await import('../../test/render')
    const { PUBLISHED } = await import('../../test/fixtures')
    const { vi } = await import('vitest')
    const plan = vi
      .fn()
      .mockResolvedValueOnce({ status: 'needs_start_selection', message: '請先選擇你目前所在的站點' })
      .mockResolvedValueOnce(PUBLISHED)
    const help = vi.fn().mockResolvedValue({ alert_id: 'HELP-1', landmark: LM })
    const { api } = renderWithApp(
      <>
        <HelpButton />
        <ChatPage />
      </>,
      { api: makeApi({ plan, help }) },
    )
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('今日事務'), '抽血')
    await user.click(screen.getByRole('button', { name: '送出' }))
    await user.selectOptions(await screen.findByLabelText('目前所在站點'), 'N1_REGISTRATION')
    await user.click(screen.getByRole('button', { name: '確認起點' }))
    await screen.findByTestId('next-station')
    await user.click(screen.getByRole('button', { name: '我需要求助' }))
    expect(api.help).toHaveBeenCalledWith({ kind: 'station', station_id: 'ST_REGISTRATION' })
    expect(await screen.findByText(/已通報護理站與服務台/)).toBeInTheDocument()
    expect(screen.getByText(/測試大型時鐘/)).toBeInTheDocument()
    const route = screen.getByRole('list', { name: '前往地標的路線' })
    expect(route).toHaveTextContent('測試掛號櫃檯')
    expect(route).toHaveTextContent('測試一樓大廳')
  })

  it('TC-UI-30 沒選過起點：只顯示請在原地稍候，不顯示路線', async () => {
    const { api } = renderWithApp(<HelpButton />)
    await userEvent.setup().click(screen.getByRole('button', { name: '我需要求助' }))
    expect(await screen.findByText(/請在原地稍候/)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: '前往地標的路線' })).toBeNull()
    expect(api.help).toHaveBeenCalledWith(undefined)
  })
})
