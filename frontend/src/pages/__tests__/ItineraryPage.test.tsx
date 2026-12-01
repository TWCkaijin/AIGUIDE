// FR-15：TC-UI-12～14；TC-PROP-M5
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ItineraryPage } from '../ItineraryPage'
import { PUBLISHED, TAG } from '../../test/fixtures'
import { renderWithApp } from '../../test/render'

const NONE = { text: '暫無估計', tag: null }

describe('今日行程頁', () => {
  it('TC-UI-38 時間數字補「分鐘」；叫號不加單位', async () => {
    renderWithApp(<ItineraryPage />, { plan: PUBLISHED })
    await screen.findAllByText(TAG)
    expect(screen.getByTestId('walk')).toHaveTextContent('3 分鐘')
    expect(screen.getByTestId('total')).toHaveTextContent('20 分鐘')
    expect(screen.getByText('12 分鐘')).toBeInTheDocument()
    expect(screen.getByText('C035')).toBeInTheDocument()
  })

  it('TC-UI-39 「暫無估計」不加單位', async () => {
    renderWithApp(<ItineraryPage />, { plan: { ...PUBLISHED, walk_estimate: NONE, total_estimate: NONE } })
    expect(await screen.findAllByText('暫無估計')).toHaveLength(2)
    expect(screen.queryByText('暫無估計 分鐘')).toBeNull()
  })

  it('TC-UI-12 (a)(d) 有值：各附「AI 估計（原型示意）」', async () => {
    renderWithApp(<ItineraryPage />, { plan: PUBLISHED })
    expect(await screen.findAllByText(TAG)).toHaveLength(2)
    expect(screen.getByTestId('walk')).toHaveTextContent('3')
    expect(screen.getByTestId('total')).toHaveTextContent('20')
  })

  it('TC-UI-13 只有 (a)：(d) 顯示「暫無估計」且不附標示', async () => {
    renderWithApp(<ItineraryPage />, { plan: { ...PUBLISHED, total_estimate: NONE } })
    expect(await screen.findAllByText(TAG)).toHaveLength(1)
    expect(screen.getByTestId('total')).toHaveTextContent('暫無估計')
    expect(screen.getByTestId('total')).not.toHaveTextContent(TAG)
  })

  it('TC-UI-14 (a)(d) 都沒有：(b)(c) 照常顯示並標示模擬叫號資料', async () => {
    renderWithApp(<ItineraryPage />, { plan: { ...PUBLISHED, walk_estimate: NONE, total_estimate: NONE } })
    expect(await screen.findByTestId('walk')).toHaveTextContent('暫無估計')
    expect(screen.getByTestId('total')).toHaveTextContent('暫無估計')
    expect(screen.queryByText(TAG)).toBeNull()
    expect(screen.getByTestId('wait')).toHaveTextContent('12')
    expect(screen.getByTestId('number')).toHaveTextContent('C035')
    expect(screen.getAllByText('模擬叫號資料').length).toBeGreaterThan(0)
  })

  it('叫號缺資料顯示「暫無資料」(AC-15.7)', async () => {
    const queue = { wait_text: '暫無資料', number_text: 'C035', source_label: '模擬叫號資料' }
    renderWithApp(<ItineraryPage />, { plan: { ...PUBLISHED, queue } })
    expect(await screen.findByTestId('wait')).toHaveTextContent('暫無資料')
    expect(screen.getByTestId('number')).toHaveTextContent('C035')
  })

  it('還沒有導引時提示先到 AI 對話，仍列出今日行程步驟', async () => {
    renderWithApp(<ItineraryPage />)
    expect(await screen.findByText(/尚無導引/)).toBeInTheDocument()
    expect(screen.getByText('測試抽血')).toBeInTheDocument()
  })
})
