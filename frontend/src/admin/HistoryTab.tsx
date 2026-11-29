import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import type { RequestsResponse } from '../types'

const STATUS = { pending: '待處理', approved: '已核准', rejected: '已駁回' } as const

export function HistoryTab() {
  const { api } = useApp()
  const [data, setData] = useState<RequestsResponse | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.requests().then(setData).catch((e) => setError(e instanceof Error ? e.message : '載入失敗'))
  }, [api])

  return (
    <section>
      <h2>版本紀錄</h2>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <p>
            目前生效：資料 {data.active.data_version}，設定 {data.active.settings_version}
          </p>
          <ul>
            {data.requests.map((r) => (
              <li key={r.id}>
                {r.id}（{r.kind === 'data' ? '部門資訊' : '模型設定'}）{STATUS[r.status]}
                <ul>
                  {r.history.map((h, i) => (
                    <li key={i}>
                      {h.action} by {h.by}
                      {h.reason ? `：${h.reason}` : ''}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
