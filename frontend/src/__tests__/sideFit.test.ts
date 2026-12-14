// D-085：桌面右側欄最大高度依實際上緣計算(TC-SIDE-FIT-01)
import { describe, expect, it } from 'vitest'
import { sideMaxHeight } from '../useFitToViewport'

describe('TC-SIDE-FIT-01 側欄最大高度', () => {
  it('頁面頂端時以實際上緣計算(1280×800、上緣 131 → 645)', () => {
    expect(sideMaxHeight(800, 131)).toBe(645)
  })
  it('捲動後黏在上方，上緣較小，可用高度變大', () => {
    expect(sideMaxHeight(800, 76)).toBe(700)
  })
  it('上緣不會小於 0；結果至少 160 以免視窗極矮時看不到', () => {
    expect(sideMaxHeight(800, -50)).toBe(776)
    expect(sideMaxHeight(200, 131)).toBe(160)
  })
})
