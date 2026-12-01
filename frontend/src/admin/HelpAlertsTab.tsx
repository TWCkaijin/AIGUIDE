import { useEffect, useState, type CSSProperties } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { HelpAlert, ResolvedAlert } from '../types'

const POLL_MS = 3000 // D-061：通報 10 秒沒續報就消失，輪詢間隔 3 秒

function Countdown({ remaining, ttl }: { remaining: number; ttl?: number }) {
  const seconds = Math.max(0, Math.ceil(remaining))
  if (!ttl) return <span className="caption pill pill-neutral">剩餘 {seconds} 秒</span>
  const fraction = Math.min(1, Math.max(0, remaining / ttl))
  const style = {
    '--remaining-angle': `${fraction}turn`,
    '--whole-second-angle': `${Math.min(1, seconds / ttl)}turn`,
  } as CSSProperties
  return (
    <span className="help-countdown" role="timer" data-fraction={fraction}
      data-expiring={remaining <= POLL_MS / 1000} style={style}>
      <span aria-hidden="true" className="help-countdown-number"><b>{seconds}</b><small>秒</small></span>
      <span className="sr-only">剩餘 {seconds} 秒</span>
    </span>
  )
}

export function HelpAlertsTab() {
  const { api } = useApp()
  const [alerts, setAlerts] = useState<HelpAlert[]>([])
  const [resolved, setResolved] = useState<ResolvedAlert[]>([])
  const [resolving, setResolving] = useState<string | null>(null)
  const [result, setResult] = useState<{ text: string; tone: 'error' | 'success' } | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [updatedAt, setUpdatedAt] = useState('')
  const [error, setError] = useState('')
  const [clock, setClock] = useState<{ offset: number; ttl?: number }>({ offset: 0 })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    let pending = false
    async function load() {
      if (pending) return
      pending = true
      try {
        const data = await api.helpAlerts(true)
        if (!active) return
        const received = Date.now()
        const serverTime = data.server_time ?? received / 1000
        setClock({ offset: serverTime - received / 1000, ttl: data.ttl_seconds })
        // D-061 的舊回應只有剩餘秒數，也以同一個時鐘倒數。
        setAlerts(data.alerts.map(a => a.expires_at === undefined && a.remaining_seconds !== undefined
          ? { ...a, expires_at: serverTime + a.remaining_seconds } : a))
        setResolved(data.resolved ?? [])
        setNow(received)
        setUpdatedAt(new Date(received).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }))
        setError('')
        setLoaded(true)
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : '載入通報失敗')
          setLoaded(true)
        }
      } finally {
        pending = false
      }
    }
    void load()
    const timer = setInterval(load, POLL_MS)
    const tick = setInterval(() => setNow(Date.now()), 250)
    return () => {
      active = false
      clearInterval(timer)
      clearInterval(tick)
    }
  }, [api, refresh])

  async function resolve(alert: HelpAlert) {
    setResolving(alert.id)
    setResult(null)
    try {
      await api.resolveHelp(alert.id)
      setAlerts(items => items.filter(item => item.id !== alert.id))
      setResult({ tone: 'success', text: `${alert.name}的通報已標記為已處理。` })
    } catch (err) {
      setResult({ tone: 'error', text: err instanceof Error ? err.message : '通報處理失敗，請再試一次。' })
    } finally {
      setRefresh(n => n + 1)
      setResolving(null)
    }
  }

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">求助通報</h2>
        {updatedAt && <span className="pill pill-neutral">更新於 {updatedAt}</span>}
      </div>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {result && <InlineMessage tone={result.tone}>{result.text}</InlineMessage>}

      {!loaded ? (
        <SkeletonCard rows={2} label="載入求助通報中" />
      ) : alerts.length === 0 && !error ? (
        <EmptyState icon="bell" title="目前沒有通報。" description="病人送出求助後，通報會顯示於此清單。" />
      ) : (
        <ul className="card-list">
          {alerts.map((a, i) => (
            <li key={a.id ?? i} className="alert-card stagger-item" style={{ '--stagger-i': i } as CSSProperties}>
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
                {a.expires_at !== undefined && (
                  <Countdown remaining={a.expires_at - (now / 1000 + clock.offset)} ttl={clock.ttl} />
                )}
              </div>
              <span className="alert-card-location">
                <Icon name="mapPin" size={15} />
                <span>{a.location_text}</span>
              </span>
              <button type="button" className="btn-tinted" disabled={resolving !== null || !a.id}
                onClick={() => void resolve(a)}>
                {resolving === a.id ? '處理中…' : '標記已處理'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {loaded && !error && <section aria-labelledby="resolved-help-title">
        <h3 id="resolved-help-title">最近已處理</h3>
        {resolved.length === 0 ? <p>尚無已處理通報</p> : <ul className="card-list">
          {resolved.map(a => <li className="review-card" key={a.id}>
            <strong>{a.name}</strong><p>{a.location_text}</p>
            <p className="caption">處理人員 {a.resolved_by} · <time dateTime={a.resolved_at}>
              {new Date(a.resolved_at).toLocaleString('zh-TW')}
            </time></p>
          </li>)}
        </ul>}
      </section>}
    </section>
  )
}
