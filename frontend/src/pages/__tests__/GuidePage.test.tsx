// NFR-03：TC-UI-17
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GuidePage } from '../GuidePage'
import { renderWithApp } from '../../test/render'

describe('就醫導覽資料頁', () => {
  it('TC-UI-17 顯示站點、流程步驟、服務台與地標', async () => {
    renderWithApp(<GuidePage />)
    expect(await screen.findByRole('heading', { name: '就醫導覽資料' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: '站點' })).toHaveTextContent('測試抽血站')
    expect(screen.getByRole('list', { name: '流程步驟' })).toHaveTextContent('測試抽血')
    expect(screen.getByRole('list', { name: '服務台' })).toHaveTextContent('測試服務台')
    expect(screen.getByRole('list', { name: '地標' })).toHaveTextContent('測試大型時鐘')
  })
})
