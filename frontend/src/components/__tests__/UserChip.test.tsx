import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { renderWithApp } from '../../test/render'
import { PatientLayout } from '../PatientLayout'

describe('使用者標示(D-059)', () => {
  it('TC-UI-54 頂部右上角顯示姓名與首字頭像', async () => {
    renderWithApp(
      <Routes>
        <Route element={<PatientLayout />}>
          <Route path="/chat" element={<p>內容</p>} />
        </Route>
      </Routes>,
      { route: '/chat' },
    )
    const chip = await screen.findByTestId('user-chip')
    expect(chip).toHaveTextContent('測試病人')
    expect(chip.querySelector('.user-avatar')).toHaveTextContent('測')
  })
})
