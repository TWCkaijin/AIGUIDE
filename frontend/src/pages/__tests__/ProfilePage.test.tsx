// FR-12、FR-13：TC-UI-15(TC-TIME-05)
import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ProfilePage } from '../ProfilePage'
import { ME } from '../../test/fixtures'
import { makeApi, renderWithApp } from '../../test/render'

describe('使用者資訊頁', () => {
  it('TC-UI-15 只顯示姓名與無障礙需求，不顯示醫囑、年齡、性別(今日行程改在獨立頁面，D-068)', async () => {
    const { container } = renderWithApp(<ProfilePage />)
    expect(await screen.findByText('測試病人')).toBeInTheDocument()
    expect(screen.getByTestId('accessibility')).toHaveTextContent('需要無障礙路線')
    for (const word of ['年齡', '性別', '醫囑', 'EXAM_', '病歷']) {
      expect(container).not.toHaveTextContent(word)
    }
  })
})

describe('使用者資訊頁(D-068)', () => {
  it('TC-UI-61 不重複顯示「今日行程」(獨立頁面才有)', async () => {
    renderWithApp(<ProfilePage />)
    await screen.findByTestId('name')
    expect(screen.queryByRole('heading', { name: '今日行程' })).toBeNull()
    expect(screen.queryByText('展開完整清單')).toBeNull()
  })
})

describe('TC-ID-02 使用者 ID', () => {
  it('顯示後端回傳的 ID，複製成功後短暫顯示回饋', async () => {
    userEvent.setup()
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    const userId = 'MOCK-ID1234'
    const api = makeApi({ me: vi.fn().mockResolvedValue({ ...ME, user_id: userId }) })
    renderWithApp(<ProfilePage />, { api })
    await screen.findByTestId('name')
    expect(screen.getByText('使用者 ID：', { exact: false })).toHaveTextContent(`使用者 ID：${userId}`)
    const button = screen.getByRole('button', { name: '複製' })
    vi.useFakeTimers()
    try {
      await act(async () => { fireEvent.click(button) })
      expect(write).toHaveBeenCalledWith(userId)
      expect(button).toHaveAccessibleName('已複製')
      act(() => vi.runOnlyPendingTimers())
      expect(button).toHaveAccessibleName('複製')
    } finally {
      vi.useRealTimers()
      write.mockRestore()
    }
  })

  it('剪貼簿拒絕時回饋無法複製，仍可重新嘗試', async () => {
    const user = userEvent.setup()
    const write = vi.spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('denied')).mockResolvedValue()
    try {
      renderWithApp(<ProfilePage />)
      const copy = await screen.findByRole('button', { name: '複製' })
      await user.click(copy)
      expect(copy).toHaveAccessibleName('無法複製')
      await user.click(copy)
      expect(copy).toHaveAccessibleName('已複製')
    } finally {
      write.mockRestore()
    }
  })
})
