import { useEffect, useState, type FormEvent } from 'react'
import { useApp } from '../AppContext'
import { ApiError } from '../api'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { StaticData } from '../types'
import type { StaffVisit } from './visitTypes'

export function StationRegistrationTab() {
  const { api } = useApp()
  const [visits, setVisits] = useState<StaffVisit[]>([])
  const [stations, setStations] = useState<StaticData['stations']>([])
  const [visitId, setVisitId] = useState('')
  const [stationId, setStationId] = useState('')
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.all([api.visits(), api.staticData()]).then(([current, data]) => {
      if (alive) {
        setVisits(current.visits)
        setStations(data.stations)
      }
    }).catch(err => {
      if (alive) setError(err instanceof Error ? err.message : '載入站點登錄資料失敗')
    }).finally(() => {
      if (alive) setLoading(false)
    })
    return () => { alive = false }
  }, [api, revision])

  function refresh() {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
  }

  const ongoing = visits.filter(visit => visit.completed < visit.total)
  const current = ongoing.find(visit => visit.visit_id === visitId)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!current || !stationId || busy || loading) return
    setBusy(true)
    setError('')
    setSuccess(false)
    try {
      await api.stationComplete(current.visit_id, stationId)
      setSuccess(true)
      setStationId('')
      refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : '登錄失敗'
      setError(err instanceof ApiError && err.status === 409 ? message + ' 請由站務人員引導病人至正確站點' : message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">站點登錄</h2>
        <button type="button" className="btn-tinted" disabled={loading || busy} onClick={refresh}>重新整理</button>
      </div>
      {success && <InlineMessage tone="success">已登錄</InlineMessage>}
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {loading ? <SkeletonCard rows={2} label="載入就醫與站點中" /> : ongoing.length === 0 ? (
        !error && <EmptyState icon="list" title="尚無進行中的就醫" description="病人確認行程後，可在此登錄站點完成。" />
      ) : (
        <form className="form-group" onSubmit={submit}>
          <div className="form-row">
            <label htmlFor="registration-visit">就醫</label>
            <select id="registration-visit" disabled={busy} value={current?.visit_id ?? ''} onChange={event => {
              setVisitId(event.target.value)
              setStationId('')
              setError('')
              setSuccess(false)
            }}>
              <option value="">請選擇就醫</option>
              {ongoing.map(visit => (
                <option key={visit.visit_id} value={visit.visit_id}>
                  {visit.patient_name}（{visit.next_station ? '下一站：' + visit.next_station.name : '待確認下一站'}）
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="registration-station">站點</label>
            <select id="registration-station" disabled={!current || busy} value={stationId} onChange={event => {
              setStationId(event.target.value)
              setError('')
              setSuccess(false)
            }}>
              <option value="">請選擇實際抵達的站點</option>
              {stations.map(station => <option key={station.id} value={station.id}>{station.name}</option>)}
            </select>
          </div>
          <div className="admin-actions">
            <button type="submit" className="btn-filled" disabled={!current || !stationId || busy}>{busy ? '登錄中…' : '登錄完成'}</button>
          </div>
        </form>
      )}
    </section>
  )
}
