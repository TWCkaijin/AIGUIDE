// NFR-03：TC-UI-17
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { GuidePage } from '../GuidePage'
import { renderWithApp } from '../../test/render'

describe('就醫導覽資料頁', () => {
  it('TC-UI-17 顯示站點、流程步驟、服務台與地標', async () => {
    renderWithApp(<GuidePage />)
    expect(await screen.findByRole('heading', { name: '就醫導覽資料' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: '站點' })).toHaveTextContent('測試抽血站')
    expect(screen.getByRole('list', { name: '服務台' })).toHaveTextContent('測試服務台')
    expect(screen.getByRole('list', { name: '地標' })).toHaveTextContent('測試大型時鐘')
  })
})

describe('完整流程(D-076)', () => {
  it('TC-GUIDE-02 每種目的一張卡片，有總覽；展開顯示第 N 站、站點與樓層', async () => {
    renderWithApp(<GuidePage />)
    const flows = await screen.findByRole('list', { name: '就醫流程' })
    const card = within(flows).getByRole('button', { name: /一般門診/ })
    expect(card).toHaveTextContent('測試掛號報到')
    await userEvent.setup().click(card)
    const timeline = screen.getByRole('list', { name: '一般門診流程' })
    expect(timeline).toHaveTextContent('第 1 站')
    expect(timeline).toHaveTextContent('測試掛號櫃檯')
    expect(timeline).toHaveTextContent('有醫囑時才需要')
    expect(timeline).toHaveTextContent('測試抽血')
  })
})
