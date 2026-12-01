// 路線折線與逐步導覽文字(TC-MAP-05、TC-UI-46)：由規則(純函式)依路線節點與地圖資料組出，不交給 AI。
import type { MapLayout } from './types'

type Pt = number[]
interface EdgeRef {
  id: string
  from: string
  to: string
}

/** 依行進方向串接各路段折線；相鄰段共用的端點只保留一個。任一路段缺折線(例如跨樓層)就從該處斷開，只回傳第一段連續折線。 */
export function routePoints(route: string[], paths: MapLayout['paths'], edges: EdgeRef[]): number[][] {
  const out: number[][] = []
  for (let i = 0; i + 1 < route.length; i++) {
    const a = route[i]
    const b = route[i + 1]
    const e = edges.find((x) => (x.from === a && x.to === b) || (x.from === b && x.to === a))
    const p = e ? paths[e.id] : undefined
    if (!e || !p) break
    const pts: Pt[] = e.from === a ? p : [...p].reverse()
    out.push(...(out.length ? pts.slice(1) : pts))
  }
  return out
}

export interface GuideStep {
  from: string
  to: string
  floor: string
  toFloor: string
  text: string
}

export function buildGuideSteps(
  route: string[],
  nodes: { id: string; name: string; floor: string; kind: string }[],
  floors: { id: string; name: string }[],
): GuideStep[] {
  const node = (id: string) => nodes.find((n) => n.id === id)
  const floorName = (id: string) => floors.find((f) => f.id === id)?.name ?? id
  const steps: GuideStep[] = []
  for (let i = 0; i + 1 < route.length; i++) {
    const a = node(route[i])
    const b = node(route[i + 1])
    if (!a || !b) continue
    let text = `從${a.name}走到${b.name}`
    if (a.floor !== b.floor) {
      if (a.kind === 'elevator') text = `從${a.name}搭電梯到${floorName(b.floor)}`
      else if (a.kind === 'stairs') text = `從${a.name}走樓梯到${floorName(b.floor)}`
      else text = `從${a.name}前往${floorName(b.floor)}的${b.name}`
    }
    steps.push({ from: a.id, to: b.id, floor: a.floor, toFloor: b.floor, text })
  }
  return steps
}
