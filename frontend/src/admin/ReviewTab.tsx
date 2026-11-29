import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import type { ChangeRequest } from '../types'

interface Props {
  kind: 'data' | 'settings'
  title: string
}

function Row({ req, onDone }: { req: ChangeRequest; onDone: () => void }) {
  const { api } = useApp()
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')

  async function act(fn: () => Promise<unknown>) {
    try {
      await fn()
      setMessage('')
      onDone()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '操作失敗')
    }
  }

  return (
    <li data-testid={`request-${req.id}`}>
      <p>
        {req.id}，送件人 {req.submitter}
      </p>
      <pre>{JSON.stringify(req.payload)}</pre>
      <button type="button" onClick={() => act(() => api.approve(req.id))}>
        核准
      </button>
      <label htmlFor={`reason-${req.id}`}>駁回理由</label>
      <input id={`reason-${req.id}`} value={reason} onChange={(e) => setReason(e.target.value)} />
      <button
        type="button"
        onClick={() => {
          if (!reason.trim()) return setMessage('請填寫駁回理由')
          void act(() => api.reject(req.id, reason.trim()))
        }}
      >
        駁回
      </button>
      {message && <p role="alert">{message}</p>}
    </li>
  )
}

/** 部門更新審核(kind=data)與模型設定簽核(kind=settings)：不能審自己送的(後端強制，D-016)。 */
export function ReviewTab({ kind, title }: Props) {
  const { api } = useApp()
  const [list, setList] = useState<ChangeRequest[]>([])
  const [error, setError] = useState('')

  const load = useCallback(
    () =>
      api
        .requests()
        .then((r) => setList(r.requests))
        .catch((e) => setError(e instanceof Error ? e.message : '載入失敗')),
    [api],
  )
  useEffect(() => {
    void load()
  }, [load])

  const pending = list.filter((r) => r.kind === kind && r.status === 'pending')
  return (
    <section>
      <h2>{title}</h2>
      {error && <p role="alert">{error}</p>}
      {pending.length === 0 && <p>目前沒有待處理的申請。</p>}
      <ul>
        {pending.map((r) => (
          <Row key={r.id} req={r} onDone={() => void load()} />
        ))}
      </ul>
    </section>
  )
}
