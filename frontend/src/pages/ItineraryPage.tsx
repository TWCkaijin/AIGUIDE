import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import type { Estimate, Me } from '../types'

function Value({ id, label, value }: { id: string; label: string; value: Estimate }) {
  return (
    <div data-testid={id}>
      <dt>{label}</dt>
      <dd>
        {value.text}
        {value.tag && <small className="tag">{value.tag}</small>}
      </dd>
    </div>
  )
}

export function ItineraryPage() {
  const { api, plan } = useApp()
  const [me, setMe] = useState<Me | null>(null)
  useEffect(() => {
    let alive = true
    api.me().then((m) => alive && setMe(m)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [api])

  const published = plan?.status === 'published' ? plan : null
  return (
    <div>
      <h1>今日行程</h1>
      <ol aria-label="今日行程步驟">
        {(me?.itinerary ?? []).map((s) => (
          <li key={s.step_id}>
            <span>{s.name}</span>（{s.station_name}）{s.done ? ' ✓' : ''}
          </li>
        ))}
      </ol>
      {published ? (
        <dl>
          <Value id="walk" label="走到下一站需要多久" value={published.walk_estimate!} />
          <div data-testid="wait">
            <dt>到站後預計要等多久</dt>
            <dd>
              {published.queue!.wait_text}
              <small className="tag">{published.queue!.source_label}</small>
            </dd>
          </div>
          <div data-testid="number">
            <dt>目前叫到幾號</dt>
            <dd>
              {published.queue!.number_text}
              <small className="tag">{published.queue!.source_label}</small>
            </dd>
          </div>
          <Value id="total" label="整趟就醫預計多久完成" value={published.total_estimate!} />
        </dl>
      ) : (
        <p>尚無導引，請先到「AI 對話」輸入今日事務。</p>
      )}
    </div>
  )
}
