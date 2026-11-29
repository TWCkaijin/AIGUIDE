import { useState } from 'react'
import { useApp } from '../AppContext'

/** 部門資訊(FR-19)：部門人員只能送本部門；護理行政可填任一部門。送出後待他人審核。 */
export function DepartmentTab() {
  const { api, session, staticData } = useApp()
  const fixed = session?.kind === 'staff' ? session.department : null
  const [department, setDepartment] = useState(fixed ?? '')
  const [edgeId, setEdgeId] = useState('')
  const [status, setStatus] = useState('open')
  const [message, setMessage] = useState('')

  if (!staticData) return <p>載入中…</p>
  const name = (id: string) => staticData.nodes.find((n) => n.id === id)?.name ?? id

  async function submit() {
    if (!department.trim() || !edgeId) return setMessage('請選擇部門與路段')
    try {
      const r = await api.submitDataChange(department.trim(), { edges: { [edgeId]: { open: status === 'open' } } })
      setMessage(`已送審，申請編號 ${r.request_id}，等待他人審核。`)
    } catch (e) {
      setMessage(`送審失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    }
  }

  return (
    <section>
      <h2>部門資訊</h2>
      <label htmlFor="dept">部門</label>
      {fixed ? (
        <output id="dept">{fixed}</output>
      ) : (
        <input id="dept" value={department} onChange={(e) => setDepartment(e.target.value)} />
      )}
      <label htmlFor="edge">路段</label>
      <select id="edge" value={edgeId} onChange={(e) => setEdgeId(e.target.value)}>
        <option value="">請選擇</option>
        {staticData.edges.map((e) => (
          <option key={e.id} value={e.id}>
            {name(e.from)} ↔ {name(e.to)}
          </option>
        ))}
      </select>
      <label htmlFor="edge-status">狀態</label>
      <select id="edge-status" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="open">開放</option>
        <option value="closed">暫停開放</option>
      </select>
      <button type="button" onClick={submit}>
        送審
      </button>
      {message && <p role="status">{message}</p>}
    </section>
  )
}
