import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { renderWithApp } from '../../test/render'
import { PatientLayout } from '../PatientLayout'

describe('病人端導覽(D-054)', () => {
  it('TC-UI-50 只有一個「病人端導覽」，含 5 個分頁連結(桌面左側欄與手機底欄共用同一個 DOM)', () => {
    renderWithApp(
      <Routes>
        <Route element={<PatientLayout />}>
          <Route path="/chat" element={<p>內容</p>} />
        </Route>
      </Routes>,
      { route: '/chat' },
    )
    const nav = screen.getAllByRole('navigation', { name: '病人端導覽' })
    expect(nav).toHaveLength(1)
    expect(nav[0].querySelectorAll('a')).toHaveLength(5)
  })
})
