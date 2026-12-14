import { useState, type CSSProperties, type ReactNode } from 'react'
import { useApp } from '../AppContext'
import { withMinutes } from '../format'
import type { PlanResult } from '../types'
import { Icon } from './Icon'
import { RouteMap } from './RouteMap'
import { EmptyState, SkeletonCard } from './ui'

const COLLAPSE_AT = 5 // D-081：5 個以上地點時中間收合

function RouteList({ ids }: { ids: string[] }) {
  const { staticData } = useApp()
  const [expanded, setExpanded] = useState(false)
  if (!staticData) return <SkeletonCard rows={2} label="路線載入中" />

  // 站點、樓層名稱一律由靜態資料依 id 查出(TC-PROP-M4)
  const findNode = (id: string) => staticData.nodes.find((n) => n.id === id)
  const floorName = (floorId: string) => staticData.floors.find((f) => f.id === floorId)?.name ?? floorId
  const findEdge = (a: string, b: string) =>
    staticData.edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a))

  const steps = ids.map((id, i) => {
    const node = findNode(id)
    const prevNode = i > 0 ? findNode(ids[i - 1]) : undefined
    const edge = i > 0 ? findEdge(ids[i - 1], id) : undefined
    return { id, i, node, edge, floorChanged: Boolean(node && prevNode && node.floor !== prevNode.floor) }
  })
  type Step = (typeof steps)[number]

  const tags = (s: Step) => (
    <>
      {s.floorChanged && s.node && (
        <span className="pill pill-accent">
          <Icon name="layers" size={12} />
          <span>跨樓層（{floorName(s.node.floor)}）</span>
        </span>
      )}
      {s.edge && !s.edge.accessible && (
        <span className="pill pill-warning">
          <Icon name="accessibility" size={12} />
          <span>無法使用輪椅</span>
        </span>
      )}
      {s.edge && s.edge.accessible && (
        <span className="pill pill-success">
          <Icon name="accessibility" size={12} />
          <span>無障礙可通行</span>
        </span>
      )}
    </>
  )

  const row = (s: Step) => {
    const isStart = s.i === 0
    const isEnd = s.i === ids.length - 1
    return (
      <li key={`${s.id}-${s.i}`} className="route-step" style={{ '--stagger-i': s.i } as CSSProperties}>
        <span className={`route-dot ${isEnd ? 'route-dot-end' : isStart ? 'route-dot-start' : ''}`} aria-hidden="true">
          {isEnd && <Icon name="mapPin" size={12} />}
        </span>
        <div className="route-step-content route-step-inline">
          <span className="route-step-name">{s.node?.name ?? s.id}</span>
          {tags(s)}
        </div>
      </li>
    )
  }

  const collapsible = ids.length >= COLLAPSE_AT
  const middle = steps.slice(1, -1)
  const toggle = (
    <li key="toggle" className="route-step route-step-toggle">
      <span className="route-dot route-dot-more" aria-hidden="true" />
      <div className="route-step-content route-step-inline">
        <button type="button" className="route-toggle-btn" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          <Icon name="chevronDown" size={14} className={expanded ? 'route-toggle-open' : undefined} />
          <span>{expanded ? '收合中間地點' : `經過 ${middle.length} 個地點`}</span>
        </button>
        {!expanded && middle.some((s) => s.floorChanged) && (
          <span className="pill pill-accent">
            <Icon name="layers" size={12} />
            <span>跨樓層</span>
          </span>
        )}
        {!expanded && middle.some((s) => s.edge && !s.edge.accessible) && (
          <span className="pill pill-warning">
            <Icon name="accessibility" size={12} />
            <span>含無法使用輪椅路段</span>
          </span>
        )}
      </div>
    </li>
  )

  return (
    <ol aria-label="路線" className="route-timeline route-timeline-compact">
      {!collapsible
        ? steps.map(row)
        : expanded
          ? [row(steps[0]), toggle, ...middle.map(row), row(steps[steps.length - 1])]
          : [row(steps[0]), toggle, row(steps[steps.length - 1])]}
    </ol>
  )
}

/** 規劃的附屬資訊：路線地圖(D-077)＋時間與叫號資訊。手機在卡片內，桌面對話頁放在右側懸浮側欄(D-078)。 */
export function PlanSide({ plan, showMap = false, className = 'plan-side', onArrive, tiles = false }: { plan: PlanResult; showMap?: boolean; className?: string; onArrive?: () => void; tiles?: boolean }) {
  const hasTiming = Boolean(plan.walk_estimate || plan.queue || plan.total_estimate)
  const routeIds = plan.route_node_ids ?? []
  const hasMap = showMap && routeIds.length >= 2
  const isEmptyText = (t: string) => t.startsWith('暫無')
  if (!hasMap && !hasTiming) return null
  return (
    <div className={className}>
      {hasMap && <RouteMap key={routeIds.join('>')} ids={routeIds} onArrive={onArrive} />}
      {hasTiming && <p className="plan-side-title">時間與叫號資訊</p>}
      {hasTiming && <dl className={`grouped-dl timing-dl${tiles ? ' timing-tiles' : ''}`}>
        {plan.walk_estimate && (
          <div data-empty={isEmptyText(plan.walk_estimate.text) ? 'true' : undefined}>
            <dt>
              <Icon name="clock" size={16} />
              <span>走到下一站需要多久</span>
            </dt>
            <dd>
              <span>{withMinutes(plan.walk_estimate.text)}</span>
              {plan.walk_estimate.tag && <small className="tag">{plan.walk_estimate.tag}</small>}
            </dd>
          </div>
        )}
        {plan.queue && (
          <>
            <div data-empty={isEmptyText(plan.queue.wait_text) ? 'true' : undefined}>
              <dt>
                <Icon name="clock" size={16} />
                <span>到站後預計要等多久</span>
              </dt>
              <dd>
                <span>{withMinutes(plan.queue.wait_text)}</span>
                <small className="tag">{plan.queue.source_label}</small>
              </dd>
            </div>
            <div data-empty={isEmptyText(plan.queue.number_text) ? 'true' : undefined}>
              <dt>
                <Icon name="ticket" size={16} />
                <span>目前叫到幾號</span>
              </dt>
              <dd>
                <span>{plan.queue.number_text}</span>
                <small className="tag">{plan.queue.source_label}</small>
              </dd>
            </div>
          </>
        )}
        {plan.total_estimate && (
          <div data-empty={isEmptyText(plan.total_estimate.text) ? 'true' : undefined}>
            <dt>
              <Icon name="clock" size={16} />
              <span>整趟就醫預計多久完成</span>
            </dt>
            <dd>
              <span>{withMinutes(plan.total_estimate.text)}</span>
              {plan.total_estimate.tag && <small className="tag">{plan.total_estimate.tag}</small>}
            </dd>
          </div>
        )}
      </dl>}
    </div>
  )
}

interface PlanViewProps {
  plan: PlanResult
  arrivalAction?: ReactNode
  showMap?: boolean
  sideOutside?: boolean // D-078：附屬資訊由外層(桌面側欄)顯示，卡片內不重複
  onArrive?: () => void // D-081：模擬走到終點
}

export function PlanView({ plan, arrivalAction, showMap = false, sideOutside = false, onArrive }: PlanViewProps) {
  if (plan.status === 'published' && plan.next_station) {
    return (
      <section className="plan-card plan-card-published" aria-label="規劃結果">
        <div className="plan-main">
          <div className="plan-hero">
            <p className="plan-hero-kicker">
              <Icon name="navigation" size={14} />
              <span>下一站</span>
            </p>
            <strong data-testid="next-station" className="plan-next-station">
              {plan.next_station.name}
            </strong>
            {(plan.route_node_ids?.length ?? 0) > 0 && (
              <>
                <p className="plan-section-label">建議路線</p>
                <RouteList ids={plan.route_node_ids ?? []} />
              </>
            )}
          </div>

          {arrivalAction && <div className="plan-arrival-slot">{arrivalAction}</div>}

          {plan.explanation && (
            <div className="bubble-row bubble-row-ai bubble-enter plan-explanation">
              <div className="bubble bubble-ai bubble-ai-reveal">{plan.explanation}</div>
              <div className="bubble-meta">
                <span className="badge">
                  <Icon name="sparkle" size={12} />
                  <span>AI 說明</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {!sideOutside && <PlanSide plan={plan} showMap={showMap} onArrive={onArrive} />}
      </section>
    )
  }

  if (plan.fallback) {
    return (
      <section className="plan-fallback-card" aria-label="服務台引導">
        <div className="plan-fallback-head">
          <Icon name="info" size={20} className="plan-fallback-icon" />
          <p>{plan.fallback.text}</p>
        </div>
        {plan.fallback.route_node_ids.length > 0 && <RouteList ids={plan.fallback.route_node_ids} />}
      </section>
    )
  }

  if (plan.status === 'no_candidates') {
    return (
      <EmptyState
        icon="info"
        description="目前沒有需要前往的下一站；若有疑問，請向服務台詢問。"
      />
    )
  }

  return null
}
