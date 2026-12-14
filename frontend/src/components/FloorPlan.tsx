// 醫院平面圖 v3(ui-design.md 10.7、11.3；D-050)：
// - staticData.layout 存在時：畫牆壁(data-wall)、走廊折線(paths)、沿走廊的圓角描繪路線(route-line-{floorId})。
// - 沒有 layout 時：退回 layoutFloor 演算法示意圖(TC-UI-35～37 向後相容)。
import { useMemo, type CSSProperties } from 'react'
import { layoutFloor } from '../mapLayout'
import { routePoints, type GuideStep } from '../mapRoute'
import type { StaticData } from '../types'

const NODE_SCALE = 1.5 // v3 畫布(寬約 1000)縮到手機寬度時，節點與文字放大才看得清楚
const FALLBACK_SIZE = { width: 360, height: 420 }
const DOT_Y = 12 // 舊版排版：圓點中心在標籤方塊內的高度

interface Props {
  data: StaticData
  floorId: string
  currentNodeId: string | null
  destNodeId: string | null
  routeNodeIds: string[]
  activeStep?: GuideStep | null
  walkerPoint?: number[] | null // D-083：模擬走動行進中的位置(地圖座標)
}

function formatPoints(pts: number[][]): string {
  return pts.map(([x, y]) => `${x},${y}`).join(' ')
}

function polylineLength(pts: number[][]): number {
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  return Math.max(Math.round(total), 1)
}

function polylineMidpoint(pts: number[][]): [number, number] {
  const mid = Math.floor((pts.length - 1) / 2)
  const a = pts[mid]
  const b = pts[Math.min(mid + 1, pts.length - 1)]
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
}

function Shape({ kind, x, y, cls }: { kind: string; x: number; y: number; cls: string }) {
  if (kind === 'station') return <rect className={cls} x={x - 8} y={y - 8} width={16} height={16} rx={4} />
  if (kind === 'landmark') return <polygon className={cls} points={`${x},${y - 10} ${x + 10},${y} ${x},${y + 10} ${x - 10},${y}`} />
  if (kind === 'elevator' || kind === 'stairs')
    return <polygon className={cls} points={`${x},${y - 9} ${x + 9},${y + 8} ${x - 9},${y + 8}`} />
  return <circle className={cls} cx={x} cy={y} r={7} />
}

export function FloorPlan({ data, floorId, currentNodeId, destNodeId, routeNodeIds, activeStep = null, walkerPoint = null }: Props) {
  const floor = data.floors.find((f) => f.id === floorId)
  const nodes = useMemo(() => data.nodes.filter((n) => n.floor === floorId), [data, floorId])
  const floorOf = useMemo(() => new Map(data.nodes.map((n) => [n.id, n.floor])), [data])
  const inFloor = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes])
  const edges = useMemo(() => data.edges.filter((e) => inFloor.has(e.from) && inFloor.has(e.to)), [data, inFloor])

  const layout = data.layout
  const floorLayout = layout?.floors[floorId]

  const fallbackPos = useMemo(
    () => (floorLayout ? null : layoutFloor(nodes.map((n) => n.id), edges, FALLBACK_SIZE)),
    [floorLayout, nodes, edges],
  )

  const routePairs = useMemo(() => {
    const pairs = new Set<string>()
    for (let i = 0; i + 1 < routeNodeIds.length; i++) {
      pairs.add(`${routeNodeIds[i]}|${routeNodeIds[i + 1]}`)
      pairs.add(`${routeNodeIds[i + 1]}|${routeNodeIds[i]}`)
    }
    return pairs
  }, [routeNodeIds])

  // 跨樓層路段：在電梯／樓梯／連接節點旁標「往○樓」
  const goTo = useMemo(() => {
    const map = new Map<string, string>()
    const other = (id: string) => data.floors.find((f) => f.id === id)?.name ?? id
    for (const e of data.edges) {
      const a = floorOf.get(e.from)
      const b = floorOf.get(e.to)
      if (!a || !b || a === b) continue
      if (a === floorId) map.set(e.from, `往${other(b)}`)
      if (b === floorId) map.set(e.to, `往${other(a)}`)
    }
    return map
  }, [data, floorId, floorOf])

  // 依樓層切出本層的連續路線折線段(使用 routePoints，TC-MAP-05、TC-UI-47)
  const floorRoutePolylines = useMemo(() => {
    if (!layout || !floorLayout || routeNodeIds.length < 2) return []
    const segments: string[][] = []
    let current: string[] = []
    for (const id of routeNodeIds) {
      if (inFloor.has(id)) {
        current.push(id)
      } else {
        if (current.length >= 2) segments.push(current)
        current = []
      }
    }
    if (current.length >= 2) segments.push(current)

    const out: number[][][] = []
    for (const seg of segments) {
      const pts = routePoints(seg, layout.paths, edges)
      if (pts.length >= 2) out.push(pts)
    }
    return out
  }, [layout, floorLayout, routeNodeIds, inFloor, edges])

  // 逐步導覽目前步驟的高亮折線(同層步驟時)
  const activeStepPoints = useMemo(() => {
    if (!layout || !floorLayout || !activeStep) return null
    if (!inFloor.has(activeStep.from) || !inFloor.has(activeStep.to)) return null
    const pts = routePoints([activeStep.from, activeStep.to], layout.paths, edges)
    if (pts.length >= 2) return pts
    const a = layout.nodes[activeStep.from]
    const b = layout.nodes[activeStep.to]
    return a && b ? [a, b] : null
  }, [layout, floorLayout, activeStep, inFloor, edges])

  const isEdgeActive = (from: string, to: string) =>
    Boolean(
      activeStep &&
        ((activeStep.from === from && activeStep.to === to) || (activeStep.from === to && activeStep.to === from)),
    )

  const isNodeGuideActive = (nodeId: string) =>
    Boolean(
      activeStep &&
        (activeStep.to === nodeId || (activeStep.floor !== activeStep.toFloor && activeStep.from === nodeId)),
    )

  const label = `${floor?.name ?? floorId}示意平面圖：${nodes.length} 個地點、${edges.length} 條路段。完整內容見下方清單。`

  // ---- v3 模式：使用 staticData.layout(牆壁＋走廊折線＋描繪動畫路線) ----
  if (layout && floorLayout) {
    const padX = 52
    const padTop = 34
    const padBottom = 56
    const viewBox = `${-padX} ${-padTop} ${floorLayout.width + padX * 2} ${floorLayout.height + padTop + padBottom}`

    return (
      <svg className="floor-plan floor-plan-v3" viewBox={viewBox} role="img" aria-label={label}>
        {/* 樓層建築底板 */}
        <rect
          className="fp-slab"
          x={0}
          y={0}
          width={floorLayout.width}
          height={floorLayout.height}
          rx={14}
        />

        {/* 牆壁線段(TC-UI-47) */}
        <g className="fp-walls">
          {floorLayout.walls.map((w, idx) => (
            <line
              key={`wall-${idx}`}
              className="fp-wall"
              data-wall={idx}
              x1={w[0]}
              y1={w[1]}
              x2={w[2]}
              y2={w[3]}
            />
          ))}
        </g>

        {/* 同層走廊折線 */}
        <g className="fp-corridors">
          {edges.map((e) => {
            const pathPts = layout.paths[e.id]
            const a = layout.nodes[e.from]
            const b = layout.nodes[e.to]
            const pts = pathPts && pathPts.length >= 2 ? pathPts : a && b ? [a, b] : null
            if (!pts) return null
            const ptsStr = formatPoints(pts)
            const onRoute = routePairs.has(`${e.from}|${e.to}`)
            const guideActive = isEdgeActive(e.from, e.to)
            const closed = !e.open
            const note = [closed ? '暫停開放' : null, !e.accessible ? '無法使用輪椅' : null].filter(Boolean).join('／')
            const dash = closed ? '3 6' : !e.accessible ? '8 5' : undefined
            const [mx, my] = polylineMidpoint(pts)
            return (
              <g key={e.id}>
                <polyline
                  className={`fp-corridor${onRoute ? ' fp-corridor-on-route' : ''}${closed ? ' fp-edge-closed' : ''}${guideActive ? ' fp-edge-guide-active' : ''}`}
                  data-edge={e.id}
                  data-route={onRoute ? 'true' : undefined}
                  data-guide-active={guideActive ? 'true' : undefined}
                  points={ptsStr}
                  fill="none"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeDasharray={dash}
                />
                {note && (
                  <text className={`fp-note${closed ? ' fp-note-closed' : ''}`} x={mx} y={my - 6} textAnchor="middle">
                    {note}
                  </text>
                )}
              </g>
            )
          })}
        </g>

        {/* 規劃路線折線(沿走廊圓角轉彎＋起點到終點描繪動畫，TC-UI-47) */}
        {floorRoutePolylines.length > 0 && (
          <g className="fp-routes">
            {floorRoutePolylines.map((pts, idx) => {
              const ptsStr = formatPoints(pts)
              const len = polylineLength(pts)
              return (
                <g key={`route-${idx}-${ptsStr}`}>
                  <polyline
                    className="fp-route-glow"
                    points={ptsStr}
                    fill="none"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <polyline
                    className="fp-route-polyline"
                    data-testid={idx === 0 ? `route-line-${floorId}` : undefined}
                    data-route="true"
                    data-points={ptsStr}
                    points={ptsStr}
                    fill="none"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    style={{ '--route-len': len } as CSSProperties}
                  />
                </g>
              )
            })}
          </g>
        )}

        {/* 逐步導覽目前步驟的高亮路段 */}
        {activeStepPoints && (
          <polyline
            className="fp-guide-highlight"
            points={formatPoints(activeStepPoints)}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* 節點與標籤 */}
        <g className="fp-nodes">
          {nodes.map((n) => {
            const p = layout.nodes[n.id]
            if (!p) return null
            const [x, y] = p
            const isHere = n.id === currentNodeId
            const isDest = n.id === destNodeId
            const isStart = routeNodeIds.length > 0 && n.id === routeNodeIds[0]
            const guideNode = isNodeGuideActive(n.id)
            const tag = isHere ? '目前位置' : isDest ? '目的地' : (goTo.get(n.id) ?? null)
            return (
              <g
                key={n.id}
                data-node={n.id}
                data-guide-active={guideNode ? 'true' : undefined}
                transform={`translate(${x} ${y}) scale(${NODE_SCALE}) translate(${-x} ${-y})`}
              >
                {guideNode && (
                  <>
                    <circle className="fp-pulse-beacon fp-pulse-guide" cx={x} cy={y} r={20} />
                    <circle className="fp-ring fp-ring-guide" cx={x} cy={y} r={16} />
                  </>
                )}
                {(isHere || isDest) && (
                  <>
                    <circle
                      className={isHere ? 'fp-pulse-beacon fp-pulse-here' : 'fp-pulse-beacon fp-pulse-dest'}
                      cx={x}
                      cy={y}
                      r={18}
                    />
                    <circle className={isHere ? 'fp-ring fp-ring-here' : 'fp-ring fp-ring-dest'} cx={x} cy={y} r={15} />
                  </>
                )}
                {isStart && !isHere && !isDest && <circle className="fp-ring fp-ring-start" cx={x} cy={y} r={13} />}
                <Shape
                  kind={n.kind}
                  x={x}
                  y={y}
                  cls={`fp-node fp-${n.kind}${isHere ? ' fp-here' : ''}${isDest ? ' fp-dest' : ''}${guideNode ? ' fp-guide-node' : ''}`}
                />
                <text className="fp-name" x={x} y={y + 24} textAnchor="middle">
                  {n.name}
                </text>
                {tag && (
                  <text
                    className={`fp-tag${isHere ? ' fp-tag-here' : isDest ? ' fp-tag-dest' : ''}`}
                    x={x}
                    y={y + 39}
                    textAnchor="middle"
                  >
                    {tag}
                  </text>
                )}
              </g>
            )
          })}
        </g>

        {/* D-083：模擬走動行進中的「目前位置」 */}
        {walkerPoint && (
          <g
            className="fp-walker"
            data-testid="route-walker"
            transform={`translate(${walkerPoint[0]} ${walkerPoint[1]}) scale(${NODE_SCALE})`}
          >
            <circle className="fp-pulse-beacon fp-pulse-here" cx={0} cy={0} r={18} />
            <circle className="fp-ring fp-ring-here" cx={0} cy={0} r={15} />
            <circle className="fp-node fp-here" cx={0} cy={0} r={7} />
            <text className="fp-tag fp-tag-here" x={0} y={-22} textAnchor="middle">
              目前位置
            </text>
          </g>
        )}
      </svg>
    )
  }

  // ---- 舊版模式：無 layout 時維持 mapLayout.ts 演算法(TC-UI-35～37) ----
  const pos = fallbackPos ?? {}
  return (
    <svg className="floor-plan" viewBox={`0 0 ${FALLBACK_SIZE.width} ${FALLBACK_SIZE.height}`} role="img" aria-label={label}>
      {edges.map((e) => {
        const a = pos[e.from]
        const b = pos[e.to]
        if (!a || !b) return null
        const onRoute = routePairs.has(`${e.from}|${e.to}`)
        const guideActive = isEdgeActive(e.from, e.to)
        const closed = !e.open
        const note = [closed ? '暫停開放' : null, !e.accessible ? '無法使用輪椅' : null].filter(Boolean).join('／')
        const dash = closed ? '2 5' : !e.accessible ? '7 5' : undefined
        const mx = (a.x + b.x) / 2
        const my = (a.y + b.y) / 2 + DOT_Y
        return (
          <g key={e.id}>
            <line
              className={`fp-edge${onRoute ? ' fp-edge-route' : ''}${closed ? ' fp-edge-closed' : ''}${guideActive ? ' fp-edge-guide-active' : ''}`}
              data-edge={e.id}
              data-route={onRoute ? 'true' : undefined}
              data-guide-active={guideActive ? 'true' : undefined}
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
        const guideNode = isNodeGuideActive(n.id)
        const tag = isHere ? '目前位置' : isDest ? '目的地' : (goTo.get(n.id) ?? null)
        return (
          <g key={n.id} data-node={n.id} data-guide-active={guideNode ? 'true' : undefined}>
            {guideNode && <circle className="fp-ring fp-ring-guide" cx={p.x} cy={p.y + DOT_Y} r={17} />}
            {(isHere || isDest) && (
              <circle className={isHere ? 'fp-ring fp-ring-here' : 'fp-ring fp-ring-dest'} cx={p.x} cy={p.y + DOT_Y} r={15} />
            )}
            <Shape
              kind={n.kind}
              x={p.x}
              y={p.y + DOT_Y}
              cls={`fp-node fp-${n.kind}${isHere ? ' fp-here' : ''}${isDest ? ' fp-dest' : ''}`}
            />
            <text className="fp-name" x={p.x} y={p.y + DOT_Y + 25} textAnchor="middle">
              {n.name}
            </text>
            {tag && (
              <text
                className={`fp-tag${isHere ? ' fp-tag-here' : isDest ? ' fp-tag-dest' : ''}`}
                x={p.x}
                y={p.y + DOT_Y + 40}
                textAnchor="middle"
              >
                {tag}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
