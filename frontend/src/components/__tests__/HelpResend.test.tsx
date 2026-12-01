// D-061：TC-HELP-12
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HelpButton } from '../HelpButton'
import { renderWithApp } from '../../test/render'

describe('求助續報(D-061)', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
  afterEach(() => vi.useRealTimers())

  it('TC-HELP-12 按下後每 8 秒再送一次；關閉後停止', async () => {
    const { api } = renderWithApp(<HelpButton />)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(screen.getByRole('button', { name: '我需要求助' }))
    expect(api.help).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(7900)
    })
    expect(api.help).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200)
    })
    expect(api.help).toHaveBeenCalledTimes(2)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000)
    })
    expect(api.help).toHaveBeenCalledTimes(3)
    await user.click(await screen.findByRole('button', { name: '關閉' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(24000)
    })
    expect(api.help).toHaveBeenCalledTimes(3)
  })

  it('離開頁面(卸載)後不再續報', async () => {
    const { api, unmount } = renderWithApp(<HelpButton />)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    await user.click(screen.getByRole('button', { name: '我需要求助' }))
    unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(24000)
    })
    expect(api.help).toHaveBeenCalledTimes(1)
  })
})
