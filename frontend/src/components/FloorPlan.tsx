// 示意平面圖(ui-design.md 10.7)：位置由 layoutFloor 依路段連線算出，不是醫院資料，也不是實際比例。
import { useMemo } from 'react'
import { layoutFloor } from '../mapLayout'
import type { StaticData } from '../types'

const SIZE = { width: 360, height: 420 }
const DOT_Y = 12 // 圓點中心在標籤方塊內的高度

interface Props {
  data: StaticData
  floorId: string
  currentNodeId: string | null
  destNodeId: string | null
  routeNodeIds: string[]
}

function Shape({ kind, x, y, cls }: { kind: string; x: number; y: number; cls: string }) {
  if (kind === 'station') return <rect className={cls} x={x - 8} y={y - 8} width={16} height={16} rx={4} />
  if (kind === 'landmark') return <polygon className={cls} points={`${x},${y - 10} ${x + 10},${y} ${x},${y + 10} ${x - 10},${y}`} />
  if (kind === 'elevator' || kind === 'stairs')
    return <polygon className={cls} points={`${x},${y - 9} ${x + 9},${y + 8} ${x - 9},${y + 8}`} />
  return <circle className={cls} cx={x} cy={y} r={7} />
}

export function FloorPlan({ data, floorId, currentNodeId, destNodeId, routeNodeIds }: Props) {
  const floor = data.floors.find((f) => f.id === floorId)
  const nodes = useMemo(() => data.nodes.filter((n) => n.floor === floorId), [data, floorId])
  const floorOf = useMemo(() => new Map(data.nodes.map((n) => [n.id, n.floor])), [data])
  const inFloor = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes])
  const edges = useMemo(() => data.edges.filter((e) => inFloor.has(e.from) && inFloor.has(e.to)), [data, inFloor])
  const pos = useMemo(() => layoutFloor(nodes.map((n) => n.id), edges, SIZE), [nodes, edges])

  const routePairs = new Set<string>()
  for (let i = 0; i + 1 < routeNodeIds.length; i++) {
    routePairs.add(`${routeNodeIds[i]}|${routeNodeIds[i + 1]}`)
    routePairs.add(`${routeNodeIds[i + 1]}|${routeNodeIds[i]}`)
  }

  // 跨樓層路段：在電梯／樓梯節點旁標「往○樓」
  const goTo = new Map<string, string>()
  for (const e of data.edges) {
    const a = floorOf.get(e.from)
    const b = floorOf.get(e.to)
    if (!a || !b || a === b) continue
    const other = (id: string) => data.floors.find((f) => f.id === id)?.name ?? id
    if (a === floorId) goTo.set(e.from, `往${other(b)}`)
    if (b === floorId) goTo.set(e.to, `往${other(a)}`)
  }

  const label = `${floor?.name ?? floorId}示意平面圖：${nodes.length} 個地點、${edges.length} 條路段。完整內容見下方清單。`

  return (
    <svg className="floor-plan" viewBox={`0 0 ${SIZE.width} ${SIZE.height}`} role="img" aria-label={label}>
      {edges.map((e) => {
        const a = pos[e.from]
        const b = pos[e.to]
        if (!a || !b) return null
        const onRoute = routePairs.has(`${e.from}|${e.to}`)
        const closed = !e.open
        const note = [closed ? '暫停開放' : null, !e.accessible ? '無法使用輪椅' : null].filter(Boolean).join('／')
        const dash = closed ? '2 5' : !e.accessible ? '7 5' : undefined
        const mx = (a.x + b.x) / 2
        const my = (a.y + b.y) / 2 + DOT_Y
        return (
          <g key={e.id}>
            <line
              className={`fp-edge${onRoute ? ' fp-edge-route' : ''}${closed ? ' fp-edge-closed' : ''}`}
              data-edge={e.id}
              data-route={onRoute ? 'true' : undefined}
              x1={a.x}
              y1={a.y + DOT_Y}
              x2={b.x}
              y2={b.y + DOT_Y}
              strokeDasharray={dash}
            />
            {note && (
              <text className={`fp-note${closed ? ' fp-note-closed' : ''}`} x={mx} y={my - 4} textAnchor="middle">
                {note}
              </text>
            )}
          </g>
        )
      })}
      {nodes.map((n) => {
        const p = pos[n.id]
        if (!p) return null
        const isHere = n.id === currentNodeId
        const isDest = n.id === destNodeId
        const tag = isHere ? '目前位置' : isDest ? '目的地' : (goTo.get(n.id) ?? null)
        return (
          <g key={n.id} data-node={n.id}>
            {(isHere || isDest) && (
              <circle className={isHere ? 'fp-ring fp-ring-here' : 'fp-ring fp-ring-dest'} cx={p.x} cy={p.y + DOT_Y} r={15} />
            )}
            <Shape kind={n.kind} x={p.x} y={p.y + DOT_Y} cls={`fp-node fp-${n.kind}${isHere ? ' fp-here' : ''}${isDest ? ' fp-dest' : ''}`} />
            <text className="fp-name" x={p.x} y={p.y + DOT_Y + 25} textAnchor="middle">
              {n.name}
            </text>
            {tag && (
              <text className={`fp-tag${isHere ? ' fp-tag-here' : isDest ? ' fp-tag-dest' : ''}`} x={p.x} y={p.y + DOT_Y + 40} textAnchor="middle">
                {tag}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
