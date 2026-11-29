import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import type { HelpAlert } from '../types'

const POLL_MS = 5000

export function HelpAlertsTab() {
  const { api } = useApp()
  const [alerts, setAlerts] = useState<HelpAlert[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    const load = () =>
      api
        .helpAlerts()
        .then((r) => alive && (setAlerts(r.alerts), setError('')))
        .catch((e) => alive && setError(e instanceof Error ? e.message : '載入失敗'))
    load()
    const timer = setInterval(load, POLL_MS) // 原型以輪詢取代即時推送
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [api])

  return (
    <section>
      <h2>求助通報</h2>
      {error && <p role="alert">{error}</p>}
      {alerts.length === 0 && !error && <p>目前沒有通報。</p>}
      <ul>
        {alerts.map((a, i) => (
          <li key={i}>
            <strong>{a.name}</strong>
            <span>{a.location_text}</span>
            {a.accessibility_need && <em>需要無障礙路線</em>}
          </li>
        ))}
      </ul>
    </section>
  )
}
