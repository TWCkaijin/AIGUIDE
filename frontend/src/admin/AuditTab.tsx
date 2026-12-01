import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { AuditEntry } from '../types'

const ACTION_LABEL: Record<string, string> = {
  submit_data: '部門資料送審', submit_settings: '設定送簽', approve: '核准', reject: '駁回',
  station_complete: '站點登錄', resolve_help: '通報處理',
}

export function AuditTab() {
  const { api, staticData } = useApp()
  const [entries, setEntries] = useState<AuditEntry[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    api.audit().then(result => {
      if (active) setEntries(result.entries)
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : '無法載入操作紀錄')
    })
    return () => { active = false }
  }, [api, attempt])

  return (
    <section>
      <div className="admin-page-head"><h2 className="admin-page-title">操作紀錄</h2></div>
      {error && <><InlineMessage tone="error">{error}</InlineMessage>
        <button type="button" className="btn-tinted" onClick={() => { setError(''); setAttempt(n => n + 1) }}>重新載入</button></>}
      {!entries && !error && <SkeletonCard label="載入操作紀錄中" />}
      {entries?.length === 0 && <EmptyState icon="history" title="尚無操作紀錄" description="送審、審核、站點登錄與通報處理後，紀錄會顯示於此。" />}
      {!!entries?.length && <div className="grouped-card admin-table-wrap">
        <table className="admin-table" aria-label="操作紀錄">
          <thead><tr>{['時間', '操作人員', '動作', '對象', '說明'].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{entries.map((entry, index) => (
            <tr key={index}>
              <td><time dateTime={entry.at}>{new Date(entry.at).toLocaleString('zh-TW')}</time></td>
              <td>{entry.actor_name}（{entry.actor}）</td>
              <td>{ACTION_LABEL[entry.action] ?? entry.action}</td>
              <td>{entry.target}</td>
              <td>{entry.action === 'station_complete'
                ? staticData?.stations.find(st => st.id === entry.detail)?.name ?? entry.detail
                : entry.detail}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>}
    </section>
  )
}
