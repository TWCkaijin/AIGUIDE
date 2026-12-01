import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../AppContext'
import { withMinutes } from '../format'
import { Icon } from '../components/Icon'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { Estimate, Me } from '../types'

function TimeRow({ id, label, value }: { id: string; label: string; value: Estimate }) {
  const isEmpty = value.text.startsWith('暫無')
  return (
    <div data-testid={id} data-empty={isEmpty ? 'true' : undefined}>
      <dt>
        <Icon name="clock" size={16} />
        <span>{label}</span>
      </dt>
      <dd>
        <span>{withMinutes(value.text)}</span>
        {value.tag && <small className="tag">{value.tag}</small>}
      </dd>
    </div>
  )
}

export function ItineraryPage() {
  const { api, plan } = useApp()
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api
      .me()
      .then((m) => {
        if (!alive) return
        setMe(m)
        setError('')
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : '無法載入今日行程，請稍後再試。')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [api])

  const published = plan?.status === 'published' ? plan : null
  const items = me?.itinerary ?? []
  const currentStepId =
    items.find((s) => !s.done && published?.next_station && s.station_name === published.next_station.name)?.step_id ??
    items.find((s) => !s.done)?.step_id ??
    null

  return (
    <div className="itinerary-page">
      <h1 className="large-title">今日行程</h1>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}

      <div className="itinerary-layout">
        <div className="itinerary-main">
          <h2 className="section-header">行程進度</h2>
          {loading && !me ? (
            <SkeletonCard rows={3} label="今日行程載入中" />
          ) : items.length === 0 ? (
            <EmptyState
              icon="list"
              description="目前尚無排定的就醫步驟，可先到「AI 對話」輸入今日事務。"
              action={
                <Link to="/chat" className="btn btn-tinted">
                  前往 AI 對話
                </Link>
              }
            />
          ) : (
            <div className="grouped-card">
              <ol aria-label="今日行程步驟" className="itinerary-timeline">
                {items.map((s, idx) => {
                  const isCurrent = !s.done && s.step_id === currentStepId
                  return (
                    <li
                      key={s.step_id}
                      className={`itinerary-item ${s.done ? 'itinerary-item-done' : ''}${isCurrent ? ' itinerary-item-current' : ''}`}
                      style={{ '--stagger-i': idx } as CSSProperties}
                    >
                      <span
                        className={`timeline-marker ${
                          s.done
                            ? 'timeline-marker-done'
                            : isCurrent
                              ? 'timeline-marker-current'
                              : 'timeline-marker-todo'
                        }`}
                        aria-hidden="true"
                      >
                        {s.done && <Icon name="check" size={14} className="timeline-check-icon" />}
                      </span>
                      <div className="itinerary-body">
                        <div className="itinerary-head">
                          <span className="itinerary-name">{s.name}</span>
                          {s.done ? (
                            <span className="pill pill-success">已完成</span>
                          ) : isCurrent ? (
                            <span className="pill pill-accent">目前</span>
                          ) : (
                            <span className="pill pill-neutral">待辦</span>
                          )}
                        </div>
                        <span className="itinerary-station">（{s.station_name}）</span>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          )}
        </div>

        <div className="itinerary-side">
          <h2 className="section-header">時間與叫號資訊</h2>
          {published ? (
            <dl className="grouped-dl timing-dl">
              <TimeRow id="walk" label="走到下一站需要多久" value={published.walk_estimate!} />
              <div data-testid="wait" data-empty={published.queue!.wait_text.startsWith('暫無') ? 'true' : undefined}>
                <dt>
                  <Icon name="clock" size={16} />
                  <span>到站後預計要等多久</span>
                </dt>
                <dd>
                  <span>{withMinutes(published.queue!.wait_text)}</span>
                  <small className="tag">{published.queue!.source_label}</small>
                </dd>
              </div>
              <div data-testid="number" data-empty={published.queue!.number_text.startsWith('暫無') ? 'true' : undefined}>
                <dt>
                  <Icon name="ticket" size={16} />
                  <span>目前叫到幾號</span>
                </dt>
                <dd>
                  <span>{published.queue!.number_text}</span>
                  <small className="tag">{published.queue!.source_label}</small>
                </dd>
              </div>
              <TimeRow id="total" label="整趟就醫預計多久完成" value={published.total_estimate!} />
            </dl>
          ) : (
            <EmptyState
              icon="clock"
              description="尚無導引，請先到「AI 對話」輸入今日事務。"
              action={
                <Link to="/chat" className="btn btn-tinted">
                  前往 AI 對話
                </Link>
              }
            />
          )}
        </div>
      </div>
    </div>
  )
}
