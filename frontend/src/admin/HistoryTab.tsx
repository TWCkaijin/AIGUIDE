import { useEffect, useState, type CSSProperties } from 'react'
import { useApp } from '../AppContext'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { RequestsResponse } from '../types'

const STATUS = { pending: '待處理', approved: '已核准', rejected: '已駁回' } as const
const STATUS_PILL = { pending: 'pill-warning', approved: 'pill-success', rejected: 'pill-danger' } as const

export function HistoryTab() {
  const { api } = useApp()
  const [data, setData] = useState<RequestsResponse | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api
      .requests()
      .then((res) => {
        if (alive) {
          setData(res)
          setError('')
        }
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : '載入失敗')
      })
    return () => {
      alive = false
    }
  }, [api])

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">版本紀錄</h2>
      </div>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {!data && !error && <SkeletonCard rows={3} label="載入版本紀錄中" />}

      {data && (
        <>
          <div className="grouped-card version-summary">
            <p className="headline">目前生效版本</p>
            <div className="version-badges">
              <span className="pill pill-accent">資料 {data.active.data_version}</span>
              <span className="pill pill-neutral">設定 {data.active.settings_version}</span>
            </div>
          </div>

          {data.requests.length === 0 ? (
            <EmptyState icon="history" title="目前沒有變更紀錄" description="送審與簽核後的申請歷程會顯示於此。" />
          ) : (
            <ul className="card-list">
              {data.requests.map((r, idx) => (
                <li key={r.id} className="review-card stagger-item" style={{ '--stagger-i': idx } as CSSProperties}>
                  <div className="review-card-head">
                    <span className="headline">
                      {r.id}（{r.kind === 'data' ? '部門資訊' : '模型設定'}）
                    </span>
                    <span className={`pill ${STATUS_PILL[r.status]}`}>{STATUS[r.status]}</span>
                  </div>
                  <ul className="history-steps">
                    {r.history.map((h, i) => (
                      <li key={i} className="history-step">
                        <span>
                          {h.action} by {h.by}
                          {h.reason ? `：${h.reason}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
