import { useEffect, useState, type CSSProperties } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { HelpAlert } from '../types'

const POLL_MS = 5000

export function HelpAlertsTab() {
  const { api } = useApp()
  const [alerts, setAlerts] = useState<HelpAlert[]>([])
  const [loaded, setLoaded] = useState(false)
  const [updatedAt, setUpdatedAt] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    const load = () =>
      api
        .helpAlerts()
        .then((r) => {
          if (!alive) return
          setAlerts(r.alerts)
          setError('')
          setLoaded(true)
          setUpdatedAt(new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }))
        })
        .catch((e) => {
          if (!alive) return
          setError(e instanceof Error ? e.message : '載入失敗')
          setLoaded(true)
        })
    load()
    const timer = setInterval(load, POLL_MS) // 原型以輪詢取代即時推送
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [api])

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">求助通報</h2>
        {updatedAt && <span className="pill pill-neutral">更新於 {updatedAt}</span>}
      </div>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}

      {!loaded ? (
        <SkeletonCard rows={2} label="載入求助通報中" />
      ) : alerts.length === 0 && !error ? (
        <EmptyState icon="bell" title="目前沒有通報。" description="病人送出求助後，通報會顯示於此清單。" />
      ) : (
        <ul className="card-list">
          {alerts.map((a, i) => (
            <li key={i} className="alert-card stagger-item" style={{ '--stagger-i': i } as CSSProperties}>
              <div className="alert-card-top">
                <div className="alert-card-who">
                  <span className="pill pill-danger">新</span>
                  <strong className="headline">{a.name}</strong>
                  {a.accessibility_need && (
                    <em className="pill pill-accent">
                      <Icon name="accessibility" size={13} />
                      需要無障礙路線
                    </em>
                  )}
                </div>
                {updatedAt && <span className="caption">{updatedAt}</span>}
              </div>
              <span className="alert-card-location">
                <Icon name="mapPin" size={15} />
                <span>{a.location_text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
