import { useState } from 'react'
import { useApp } from '../AppContext'

interface Props {
  label: string
  message?: string
  onConfirm: (nodeId: string) => void
}

/** 沒有最近確認的站點時，讓使用者(或服務台)選擇目前所在站點(AC-04.4)。 */
export function StartSelector({ label, message, onConfirm }: Props) {
  const { staticData } = useApp()
  const [node, setNode] = useState('')
  return (
    <div className="start-selector">
      {message && <p>{message}</p>}
      <label htmlFor="start-node">{label}</label>
      <select id="start-node" value={node} onChange={(e) => setNode(e.target.value)}>
        <option value="">請選擇</option>
        {(staticData?.stations ?? []).map((s) => (
          <option key={s.id} value={s.node_id}>
            {s.name}
          </option>
        ))}
      </select>
      <button type="button" disabled={!node} onClick={() => onConfirm(node)}>
        確認起點
      </button>
    </div>
  )
}
