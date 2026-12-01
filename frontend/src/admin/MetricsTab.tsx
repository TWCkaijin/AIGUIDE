import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import { InlineMessage, SkeletonCard } from '../components/ui'
import type { MetricsResponse } from './visitTypes'

const formatNumber = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 })

export function MetricsTab() {
  const { api } = useApp()
  const [data, setData] = useState<MetricsResponse | null>(null)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api.metrics().then(result => {
      if (alive) setData(result)
    }).catch(err => {
      if (alive) setError(err instanceof Error ? err.message : '載入指標失敗')
    }).finally(() => {
      if (alive) setLoading(false)
    })
    return () => { alive = false }
  }, [api, revision])

  function refresh() {
    setError('')
    setLoading(true)
    setRevision(value => value + 1)
  }

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">指標</h2>
        <button type="button" className="btn-tinted" disabled={loading} onClick={refresh}>重新整理</button>
      </div>
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {loading && <SkeletonCard rows={2} label="載入指標中" />}
      {data && (
        <>
          <section className="grouped-card grouped-pad" aria-labelledby="indicator-a">
            <h3 className="headline" id="indicator-a">指標 A　站點間平均移動時間</h3>
            {data.indicator_a.length === 0 ? <p>尚無資料</p> : (
              <div className="admin-table-wrap">
                <table className="admin-table" aria-labelledby="indicator-a">
                  <thead><tr>{['起點', '迄點', '平均秒數', '有效筆數', '缺漏筆數', '中止筆數'].map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
                  <tbody>{data.indicator_a.map(row => (
                    <tr key={JSON.stringify([row.from, row.to])}>
                      <td>{row.from_name}</td><td>{row.to_name}</td>
                      <td>{row.avg_seconds === null ? '尚無資料' : formatNumber.format(row.avg_seconds)}</td>
                      <td>{row.valid}</td><td>{row.missing}</td><td>{row.aborted}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
          <section className="grouped-card grouped-pad" aria-labelledby="indicator-b">
            <h3 className="headline" id="indicator-b">指標 B　必要步驟正確完成率</h3>
            {data.indicator_b.rate_percent === null ? <p>尚無資料</p> : (
              <>
                <p className="headline">{formatNumber.format(data.indicator_b.rate_percent)}%</p>
                <p>正確完成 {data.indicator_b.numerator}／{data.indicator_b.denominator} 個必要步驟，缺少登錄 {data.indicator_b.missing_log_count} 筆。</p>
              </>
            )}
          </section>
        </>
      )}
    </section>
  )
}
