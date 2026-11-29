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
})
