// FR-12、FR-13：TC-UI-15(TC-TIME-05)
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProfilePage } from '../ProfilePage'
import { renderWithApp } from '../../test/render'

describe('使用者資訊頁', () => {
  it('TC-UI-15 只顯示姓名、無障礙需求與今日行程，不顯示醫囑、年齡、性別', async () => {
    const { container } = renderWithApp(<ProfilePage />)
    expect(await screen.findByText('測試病人')).toBeInTheDocument()
    expect(screen.getByTestId('accessibility')).toHaveTextContent('需要無障礙路線')
    expect(screen.getByText('測試抽血')).toBeInTheDocument()
    expect(screen.getByTestId('step-STEP_REG')).toHaveTextContent('已完成')
    expect(screen.getByTestId('step-STEP_BLOOD')).toHaveTextContent('尚未完成')
    for (const word of ['年齡', '性別', '醫囑', 'EXAM_', '病歷']) {
      expect(container).not.toHaveTextContent(word)
    }
  })
})
