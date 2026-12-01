import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useApp } from '../AppContext'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { ChangeRequest, StaticData } from '../types'

const MODE_LABEL: Record<string, string> = { rules: '只用規則程式', agent: '只用專用 Agent', both: '兩者都用' }

/** 白話摘要；看不懂的欄位不猜，只留在原始內容(ui-design.md 10.8)。 */
function summarize(req: ChangeRequest, data: StaticData | null): string[] {
  const p = req.payload as Record<string, unknown>
  const lines: string[] = []
  if (req.kind === 'data') {
    const edges = (p.edges ?? {}) as Record<string, { open?: boolean }>
    const name = (id: string) => data?.nodes.find((n) => n.id === id)?.name ?? id
    for (const [id, v] of Object.entries(edges)) {
      const e = data?.edges.find((x) => x.id === id)
      if (typeof v?.open !== 'boolean') continue
      lines.push(`${e ? `${name(e.from)} ↔ ${name(e.to)}` : id}：${v.open ? '開放' : '暫停開放'}`)
    }
  } else {
    if (typeof p.checker_mode === 'string') lines.push(`檢查者模式：${MODE_LABEL[p.checker_mode] ?? p.checker_mode}`)
    if (p.retry_limit !== undefined) lines.push(`重試上限：${String(p.retry_limit)}`)
  }
  return lines
}

interface Props {
  kind: 'data' | 'settings'
  title: string
}

function Row({ req, index, onDone }: { req: ChangeRequest; index: number; onDone: () => void }) {
  const { api, session, staticData } = useApp()
  const own = session?.kind === 'staff' && session.uid === req.submitter
  const summary = summarize(req, staticData)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function act(fn: () => Promise<unknown>) {
    setBusy(true)
    try {
      await fn()
      setMessage('')
      onDone()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '操作失敗')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li data-testid={`request-${req.id}`} className="review-card stagger-item" style={{ '--stagger-i': index } as CSSProperties}>
      <div className="review-card-head">
        <div>
          <p className="headline">{req.id}</p>
          <p className="footnote">送件人 {req.submitter}</p>
        </div>
        <span className="pill pill-warning">待處理</span>
      </div>

      <div className="review-card-body">
        {summary.length > 0 && (
          <ul className="summary-list">
            {summary.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
        <details>
          <summary className="footnote">原始內容</summary>
          <pre className="payload-pre">{JSON.stringify(req.payload, null, 2)}</pre>
        </details>
        {own && <InlineMessage tone="status">這是您自己送出的申請，需由另一位人員處理。</InlineMessage>}

        <div className="field review-reason-field">
          <label htmlFor={`reason-${req.id}`}>駁回理由</label>
          <input
            id={`reason-${req.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="駁回時請填寫理由"
          />
        </div>

        <div className="review-actions">
          <button type="button" className="btn-filled" disabled={busy || own} onClick={() => void act(() => api.approve(req.id))}>
            核准
          </button>
          <button
            type="button"
            className="btn-tinted"
            disabled={busy || own}
            onClick={() => {
              if (!reason.trim()) return setMessage('請填寫駁回理由')
              void act(() => api.reject(req.id, reason.trim()))
            }}
          >
            駁回
          </button>
        </div>

        {message && <InlineMessage tone="error">{message}</InlineMessage>}
      </div>
    </li>
  )
}

/** 部門更新審核(kind=data)與模型設定簽核(kind=settings)：不能審自己送的(後端強制，D-016)。 */
export function ReviewTab({ kind, title }: Props) {
  const { api } = useApp()
  const [list, setList] = useState<ChangeRequest[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(
    () =>
      api
        .requests()
        .then((r) => {
          setList(r.requests)
          setError('')
          setLoaded(true)
        })
        .catch((e) => {
          setError(e instanceof Error ? e.message : '載入失敗')
          setLoaded(true)
        }),
    [api],
  )
  useEffect(() => {
    void load()
  }, [load])

  const pending = list.filter((r) => r.kind === kind && r.status === 'pending')
  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">{title}</h2>
        {loaded && <span className="pill pill-neutral">待審核 {pending.length} 筆</span>}
      </div>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}

      {!loaded ? (
        <SkeletonCard rows={3} label="載入申請清單中" />
      ) : pending.length === 0 ? (
        <EmptyState icon="checkCircle" title="目前沒有待處理的申請。" description="所有變更申請都已處理完成。" />
      ) : (
        <ul className="card-list">
          {pending.map((r, idx) => (
            <Row key={r.id} req={r} index={idx} onDone={() => void load()} />
          ))}
        </ul>
      )}
    </section>
  )
}
