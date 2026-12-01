import { useEffect, useRef } from 'react'
import { useApp } from '../AppContext'

const POLL_MS = 5000

/** D-068：每 5 秒取一次這次就醫最近的規劃結果；規劃編號不同(例如服務台代填)就更新畫面。 */
export function PlanSync() {
  const { api, plan, setPlan, session } = useApp()
  const planId = useRef<string | undefined>(plan?.plan_id)
  useEffect(() => {
    planId.current = plan?.plan_id
  }, [plan])

  useEffect(() => {
    if (session?.kind !== 'patient') return
    let alive = true
    const timer = setInterval(() => {
      api
        .createVisit()
        .then(({ visit_id }) => api.currentPlan(visit_id))
        .then((cur) => {
          if (!alive || !cur || cur.status === 'none' || !cur.plan_id) return
          if (cur.plan_id !== planId.current) setPlan(cur)
        })
        .catch(() => undefined)
    }, POLL_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [api, session, setPlan])

  return null
}
