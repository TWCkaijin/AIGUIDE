// TC-MAP-05、TC-UI-46(逐步導覽文字)：路線折線串接與逐步文字，由規則程式(前端純函式)產生，不交給 AI。
import { describe, expect, it } from 'vitest'
import { buildGuideSteps, pointAlong, routePoints } from '../mapRoute'

const PATHS = {
  E1: [[0, 0], [10, 0]],
  E2: [[10, 10], [10, 0]], // 與 EDGES 一致：E2 由 C 到 B
}
const EDGES = [
  { id: 'E1', from: 'A', to: 'B' },
  { id: 'E2', from: 'C', to: 'B' }, // 故意反向定義
]

describe('TC-MAP-05 路線折線', () => {
  it('順向：依序串接各路段折線，相鄰段共用端點不重複', () => {
    expect(routePoints(['A', 'B', 'C'], PATHS, EDGES)).toEqual([[0, 0], [10, 0], [10, 10]])
  })
  it('反向：折線依行進方向反轉', () => {
    expect(routePoints(['C', 'B', 'A'], PATHS, EDGES)).toEqual([[10, 10], [10, 0], [0, 0]])
  })
  it('缺折線的路段(跨樓層)中斷：回傳依樓層分開的多段', () => {
    expect(routePoints(['A', 'B'], {}, EDGES)).toEqual([])
  })
})

describe('TC-MAP-08 折線不走回頭路(D-078)', () => {
  // 仿正門 → 大廳 → 掛號：大廳在走廊北端，大廳 → 掛號先沿走廊往南再左轉
  const P = { E01: [[500, 550], [500, 300]], E04: [[500, 300], [500, 450], [430, 450]] }
  const E = [
    { id: 'E01', from: 'ENT', to: 'LOBBY' },
    { id: 'E04', from: 'LOBBY', to: 'REG' },
  ]
  it('沿同一直線折返時刪掉折返點，線只畫到轉彎處', () => {
    expect(routePoints(['ENT', 'LOBBY', 'REG'], P, E)).toEqual([[500, 550], [500, 450], [430, 450]])
  })
  it('反方向也一樣', () => {
    expect(routePoints(['REG', 'LOBBY', 'ENT'], P, E)).toEqual([[430, 450], [500, 450], [500, 550]])
  })
  it('完全原路折返到起點以外：保留延伸後的終點', () => {
    const p2 = { X1: [[0, 0], [0, 10]], X2: [[0, 10], [0, -5]] }
    const e2 = [{ id: 'X1', from: 'A', to: 'B' }, { id: 'X2', from: 'B', to: 'C' }]
    expect(routePoints(['A', 'B', 'C'], p2, e2)).toEqual([[0, 0], [0, -5]])
  })
})

const FLOORS = [{ id: '1F', name: '一樓' }, { id: '2F', name: '二樓' }]
const NODES = [
  { id: 'N1_A', name: '掛號櫃檯', floor: '1F', kind: 'station' },
  { id: 'N1_EL', name: '一樓電梯廳', floor: '1F', kind: 'elevator' },
  { id: 'N2_EL', name: '二樓電梯廳', floor: '2F', kind: 'elevator' },
  { id: 'N1_ST', name: '一樓樓梯', floor: '1F', kind: 'stairs' },
  { id: 'N2_B', name: '抽血站', floor: '2F', kind: 'station' },
]

describe('TC-UI-46 逐步導覽文字', () => {
  it('同層走路、搭電梯、走樓梯各有文字，並記錄樓層', () => {
    const steps = buildGuideSteps(['N1_A', 'N1_EL', 'N2_EL', 'N2_B'], NODES, FLOORS)
    expect(steps.map((s) => s.text)).toEqual([
      '從掛號櫃檯走到一樓電梯廳',
      '從一樓電梯廳搭電梯到二樓',
      '從二樓電梯廳走到抽血站',
    ])
    expect(steps.map((s) => [s.floor, s.toFloor])).toEqual([['1F', '1F'], ['1F', '2F'], ['2F', '2F']])
    const stairs = buildGuideSteps(['N1_ST', 'N2_B'], NODES, FLOORS)
    expect(stairs[0].text).toBe('從一樓樓梯走樓梯到二樓')
  })
  it('只有一個節點或空路線：沒有步驟', () => {
    expect(buildGuideSteps(['N1_A'], NODES, FLOORS)).toEqual([])
    expect(buildGuideSteps([], NODES, FLOORS)).toEqual([])
  })
})

describe('TC-WALK-06 沿折線取點(D-083)', () => {
  const L = [[0, 0], [10, 0], [10, 10]] // 總長 20，轉角在 10
  it('0 是起點、1 是終點', () => {
    expect(pointAlong(L, 0)).toEqual([0, 0])
    expect(pointAlong(L, 1)).toEqual([10, 10])
  })
  it('依長度比例取點，可跨轉角', () => {
    expect(pointAlong(L, 0.25)).toEqual([5, 0])
    expect(pointAlong(L, 0.5)).toEqual([10, 0])
    expect(pointAlong(L, 0.75)).toEqual([10, 5])
  })
  it('超出範圍夾在兩端；單點或空陣列', () => {
    expect(pointAlong(L, -1)).toEqual([0, 0])
    expect(pointAlong(L, 2)).toEqual([10, 10])
    expect(pointAlong([[3, 4]], 0.5)).toEqual([3, 4])
    expect(pointAlong([], 0.5)).toBeNull()
  })
})
