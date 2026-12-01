// TC-UI-32～34：示意平面圖排版(ui-design.md 10.7)
import { describe, expect, it } from 'vitest'
import { layoutFloor, LABEL_H, LABEL_W } from '../mapLayout'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `N${i}`)
const chain = (n: number) => ids(n).slice(1).map((id, i) => ({ from: `N${i}`, to: id, length_m: 10 + i }))
const SIZE = { width: 360, height: 420 }

describe('示意平面圖排版', () => {
  it('TC-UI-32 每個節點都有座標且在畫布內；同樣輸入結果完全相同', () => {
    const nodes = ids(12)
    const edges = [...chain(12), { from: 'N0', to: 'N6', length_m: 20 }, { from: 'N3', to: 'N9', length_m: 15 }]
    const a = layoutFloor(nodes, edges, SIZE)
    const b = layoutFloor(nodes, edges, SIZE)
    expect(a).toEqual(b)
    expect(Object.keys(a).sort()).toEqual([...nodes].sort())
    for (const p of Object.values(a)) {
      expect(p.x - LABEL_W / 2).toBeGreaterThanOrEqual(0)
      expect(p.x + LABEL_W / 2).toBeLessThanOrEqual(SIZE.width)
      expect(p.y).toBeGreaterThanOrEqual(0)
      expect(p.y + LABEL_H).toBeLessThanOrEqual(SIZE.height)
    }
  })

  it('TC-UI-33 任兩個節點標籤方塊不重疊(星狀、很擠的圖也一樣)', () => {
    const nodes = ids(12)
    const star = nodes.slice(1).map((id) => ({ from: 'N0', to: id, length_m: 5 }))
    const pos = layoutFloor(nodes, star, SIZE)
    const list = Object.values(pos)
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const dx = Math.abs(list[i].x - list[j].x)
        const dy = Math.abs(list[i].y - list[j].y)
        expect(dx >= LABEL_W || dy >= LABEL_H, `${i} 與 ${j} 重疊`).toBe(true)
      }
    }
  })

  it('TC-UI-34 只有 1 個節點置中；沒有節點回傳空；路段指到不存在的節點時忽略', () => {
    expect(layoutFloor([], [], SIZE)).toEqual({})
    const one = layoutFloor(['A'], [], SIZE)
    expect(Math.abs(one.A.x - SIZE.width / 2)).toBeLessThan(1)
    const two = layoutFloor(['A', 'B'], [{ from: 'A', to: 'GHOST', length_m: 5 }], SIZE)
    expect(Object.keys(two).sort()).toEqual(['A', 'B'])
  })
})
