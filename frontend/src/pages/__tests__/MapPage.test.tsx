// NFR-05：TC-UI-16
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MapPage } from '../MapPage'
import { renderWithApp } from '../../test/render'

describe('醫院地圖頁', () => {
  it('TC-UI-16 依樓層列出節點與路段，名稱取自靜態資料', async () => {
    renderWithApp(<MapPage />)
    const f1 = await screen.findByRole('region', { name: '一樓' })
    const f2 = screen.getByRole('region', { name: '二樓' })
    expect(within(f1).getByText('測試掛號櫃檯')).toBeInTheDocument()
    expect(within(f1).getByText('測試一樓大廳')).toBeInTheDocument()
    expect(within(f2).getByText('測試抽血站')).toBeInTheDocument()
    const edges = screen.getByRole('list', { name: '路段' })
    expect(edges).toHaveTextContent('測試一樓大廳')
    expect(edges).toHaveTextContent('30')
    expect(edges).toHaveTextContent('無法使用輪椅')
  })
})
