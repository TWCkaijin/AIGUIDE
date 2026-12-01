// FR-12、FR-13：TC-UI-15(TC-TIME-05)
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfilePage } from '../ProfilePage'
import { renderWithApp } from '../../test/render'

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
