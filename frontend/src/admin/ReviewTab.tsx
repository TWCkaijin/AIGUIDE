import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { ChangeRequest } from '../types'

interface Props {
  kind: 'data' | 'settings'
  title: string
}

function Row({ req, onDone }: { req: ChangeRequest; onDone: () => void }) {
  const { api } = useApp()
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
    <li data-testid={`request-${req.id}`} className="review-card">
      <div className="review-card-head">
        <div>
          <p className="headline">{req.id}</p>
          <p className="footnote">送件人 {req.submitter}</p>
        </div>
        <span className="pill pill-warning">待處理</span>
      </div>

      <div className="review-card-body">
        <pre className="payload-pre">{JSON.stringify(req.payload, null, 2)}</pre>

        <div className="field">
          <label htmlFor={`reason-${req.id}`}>駁回理由</label>
          <input
            id={`reason-${req.id}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="駁回時請填寫理由"
          />
        </div>

        <div className="review-actions">
          <button type="button" className="btn-filled" disabled={busy} onClick={() => void act(() => api.approve(req.id))}>
            核准
          </button>
          <button
            type="button"
            className="btn-tinted"
            disabled={busy}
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
          {pending.map((r) => (
            <Row key={r.id} req={r} onDone={() => void load()} />
          ))}
        </ul>
      )}
    </section>
  )
}
