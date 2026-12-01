import { useState } from 'react'
import { useApp } from '../AppContext'
import { InlineMessage, SkeletonCard } from '../components/ui'

/** 部門資訊(FR-19)：部門人員只能送本部門；護理行政可填任一部門。送出後待他人審核。 */
export function DepartmentTab() {
  const { api, session, staticData } = useApp()
  const fixed = session?.kind === 'staff' ? session.department : null
  const [department, setDepartment] = useState(fixed ?? '')
  const [edgeId, setEdgeId] = useState('')
  const [status, setStatus] = useState('open')
  const [message, setMessage] = useState('')
  const [tone, setTone] = useState<'success' | 'error'>('success')
  const [busy, setBusy] = useState(false)

  if (!staticData) {
    return (
      <section>
        <div className="admin-page-head">
          <h2 className="admin-page-title">部門資訊</h2>
        </div>
        <SkeletonCard rows={3} label="載入部門與路段資料中" />
      </section>
    )
  }

  const name = (id: string) => staticData.nodes.find((n) => n.id === id)?.name ?? id

  async function submit() {
    if (!department.trim() || !edgeId) {
      setTone('error')
      return setMessage('請選擇部門與路段')
    }
    setBusy(true)
    try {
      const r = await api.submitDataChange(department.trim(), { edges: { [edgeId]: { open: status === 'open' } } })
      setTone('success')
      setMessage(`已送審，申請編號 ${r.request_id}，等待他人審核。`)
    } catch (e) {
      setTone('error')
      setMessage(`送審失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">部門資訊</h2>
      </div>

      <div className="form-group">
        <div className="form-row">
          <label htmlFor="dept">部門</label>
          {fixed ? (
            <output id="dept">{fixed}</output>
          ) : (
            <input
              id="dept"
              className="form-control-medium"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="輸入部門名稱"
            />
          )}
        </div>
        <div className="form-row">
          <label htmlFor="edge">路段</label>
          <select id="edge" value={edgeId} onChange={(e) => setEdgeId(e.target.value)}>
            <option value="">請選擇</option>
            {staticData.edges.map((e) => (
              <option key={e.id} value={e.id}>
                {name(e.from)} ↔ {name(e.to)}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row">
          <label htmlFor="edge-status">狀態</label>
          <select
            id="edge-status"
            className="form-control-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="open">開放</option>
            <option value="closed">暫停開放</option>
          </select>
        </div>
        <div className="admin-actions">
          <button type="button" className="btn-filled btn-shimmer" disabled={busy} onClick={submit}>
            {busy ? '送審中…' : '送審'}
          </button>
        </div>
      </div>

      {message && <InlineMessage tone={tone}>{message}</InlineMessage>}
    </section>
  )
}
