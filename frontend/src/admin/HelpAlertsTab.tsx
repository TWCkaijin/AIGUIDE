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

/** D-086：年齡性別，例如「78 歲・男」；兩者皆無時回空字串 */
function ageSex(a: HelpAlert): string {
  return [a.age != null ? `${a.age} 歲` : '', a.sex ?? ''].filter(Boolean).join('・')
}

/** D-086：今日行程進度文字(由後端規則程式算出的數字組成，不經 AI) */
function progressText(p: HelpAlert['progress']): string {
  if (!p || !p.confirmed) return '今日行程尚未確認'
  if (p.next_station === null) return `今日行程已全部完成(共 ${p.total} 站)`
  return `已完成 ${p.done}／${p.total} 站，下一站：${p.next_station}`
}

function AlertFacts({ alert }: { alert: HelpAlert }) {
  const orders = alert.orders ?? []
  return (
    <dl className="alert-card-facts">
      <div>
        <dt>醫囑</dt>
        <dd>{orders.length ? orders.map(o => o.name).join('、') : '無醫囑'}</dd>
      </div>
      <div>
        <dt>無障礙需求</dt>
        <dd>{alert.accessibility_need ? '需要無障礙路線' : '無'}</dd>
      </div>
      <div>
        <dt>今日行程</dt>
        <dd>{progressText(alert.progress)}</dd>
      </div>
    </dl>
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
                  {ageSex(a) && <span className="alert-card-meta">{ageSex(a)}</span>}
                  {a.accessibility_need && (
                    <em className="pill pill-accent" aria-hidden="true">
                      <Icon name="accessibility" size={13} />
                      無障礙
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
              <AlertFacts alert={a} />
              <button type="button" className="btn-tinted" disabled={resolving !== null || !a.id}
                onClick={() => void resolve(a)}>
                {resolving === a.id ? '處理中…' : '標記已處理'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {loaded && !error && <section className="resolved-help" aria-labelledby="resolved-help-title">
        <h3 className="headline" id="resolved-help-title">最近已處理</h3>
        {resolved.length === 0 ? <p className="caption">尚無已處理通報</p> : <ul className="card-list">
          {resolved.map((a, i) => <li className="resolved-card" key={a.id ?? i}>
            <div className="resolved-card-who">
              <strong>{a.name}</strong>
              {ageSex(a) && <span className="alert-card-meta">{ageSex(a)}</span>}
            </div>
            <span className="alert-card-location">
              <Icon name="mapPin" size={15} />
              <span>{a.location_text}</span>
            </span>
            <p className="caption">處理人員 {a.resolved_by} · <time dateTime={a.resolved_at}>
              {new Date(a.resolved_at).toLocaleString('zh-TW')}
            </time></p>
          </li>)}
        </ul>}
      </section>}
    </section>
  )
}
