// TC-UI-38、TC-UI-39：時間數字顯示時補「分鐘」(D-048)
import { describe, expect, it } from 'vitest'
import { withMinutes } from '../format'

describe('時間單位', () => {
  it('TC-UI-38 純數字補「分鐘」', () => {
    expect(withMinutes('3')).toBe('3 分鐘')
    expect(withMinutes('20')).toBe('20 分鐘')
    expect(withMinutes('12.5')).toBe('12.5 分鐘')
  })
  it('TC-UI-39 「暫無估計」「暫無資料」與非數字不加單位', () => {
    expect(withMinutes('暫無估計')).toBe('暫無估計')
    expect(withMinutes('暫無資料')).toBe('暫無資料')
    expect(withMinutes('')).toBe('')
  })
})
