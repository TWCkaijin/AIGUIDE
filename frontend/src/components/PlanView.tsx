import { useApp } from '../AppContext'
import type { PlanResult } from '../types'

function RouteList({ ids }: { ids: string[] }) {
  const { staticData } = useApp()
  if (!staticData) return <p>路線載入中…</p>
  // 站點、樓層名稱一律由靜態資料依 id 查出(TC-PROP-M4)
  const name = (id: string) => staticData.nodes.find((n) => n.id === id)?.name ?? id
  return (
    <ol aria-label="路線">
      {ids.map((id, i) => (
        <li key={`${id}-${i}`}>{name(id)}</li>
      ))}
    </ol>
  )
}

export function PlanView({ plan }: { plan: PlanResult }) {
  if (plan.status === 'published' && plan.next_station) {
    return (
      <section className="plan">
        <p>
          下一站：<strong data-testid="next-station">{plan.next_station.name}</strong>
        </p>
        <RouteList ids={plan.route_node_ids ?? []} />
        <p>
          <span className="badge">AI 說明</span>
          {plan.explanation}
        </p>
      </section>
    )
  }
  if (plan.fallback) {
    return (
      <section className="plan fallback">
        <p>{plan.fallback.text}</p>
        <RouteList ids={plan.fallback.route_node_ids} />
      </section>
    )
  }
  if (plan.status === 'no_candidates') {
    return <p>目前沒有需要前往的下一站；若有疑問，請向服務台詢問。</p>
  }
  return null
}
