/** D-076：由流程依賴表推算各就醫目的的完整流程(規則程式，結果固定)。 */
import type { StaticData } from './types'

type Step = StaticData['steps'][number]

export interface FlowStage {
  main: Step[]
  /** 一般門診中依醫囑才需要的步驟(order:) */
  conditional: Step[]
  /** 同一站序有多個主要步驟，順序不限 */
  anyOrder: boolean
}

export interface Flow {
  purpose: string
  label: string
  stages: FlowStage[]
  /** 總覽：每站主要步驟名稱(多個以「、」連接) */
  summary: string[]
}

export const PURPOSE_ORDER: [string, string][] = [
  ['regular', '一般門診'],
  ['checkup', '自費健康檢查'],
  ['vaccine', '疫苗接種'],
  ['certificate', '申請診斷證明'],
  ['refill', '慢性病連續處方箋領藥'],
  ['military', '兵役體檢'],
]
const HIDDEN = new Set(['morgue']) // D-071：不主動列出

function purposeOf(when: string): string {
  return when.startsWith('purpose:') ? when.slice(8) : 'regular' // always 與 order: 屬一般門診
}

export function buildFlows(steps: Step[]): Flow[] {
  const groups = new Map<string, Step[]>()
  for (const st of steps) {
    const p = purposeOf(st.when)
    if (HIDDEN.has(p)) continue
    groups.set(p, [...(groups.get(p) ?? []), st])
  }
  const known = PURPOSE_ORDER.map(([p]) => p)
  const order = [...known.filter((p) => groups.has(p)), ...[...groups.keys()].filter((p) => !known.includes(p))]
  return order.map((p) => {
    const list = groups.get(p)!
    const byId = new Map(list.map((x) => [x.id, x]))
    const depth = new Map<string, number>()
    const level = (st: Step, seen: Set<string>): number => {
      if (depth.has(st.id)) return depth.get(st.id)!
      if (seen.has(st.id)) return 0
      seen.add(st.id)
      const reqs = st.requires.map((r) => byId.get(r)).filter((x): x is Step => Boolean(x))
      const d = reqs.length ? Math.max(...reqs.map((r) => level(r, seen))) + 1 : 0
      depth.set(st.id, d)
      return d
    }
    list.forEach((st) => level(st, new Set()))
    const max = Math.max(0, ...depth.values())
    const stages: FlowStage[] = []
    for (let i = 0; i <= max; i++) {
      const at = list.filter((st) => depth.get(st.id) === i)
      const main = at.filter((st) => !st.when.startsWith('order:'))
      const conditional = at.filter((st) => st.when.startsWith('order:'))
      if (main.length || conditional.length) stages.push({ main, conditional, anyOrder: main.length > 1 })
    }
    const summary = stages.filter((sg) => sg.main.length).map((sg) => sg.main.map((x) => x.name).join('、'))
    return { purpose: p, label: PURPOSE_ORDER.find(([k]) => k === p)?.[1] ?? p, stages, summary }
  })
}
