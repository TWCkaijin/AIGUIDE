import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { StaffNotification } from '../types'

export function NotificationsTab() {
  const { api } = useApp()
  const [notes, setNotes] = useState<StaffNotification[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api.staffNotifications()
      .then((result) => { if (active) setNotes(result.notifications) })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : '無法載入通知紀錄') })
    return () => { active = false }
  }, [api])

  return (
    <section>
      <div className="admin-page-head"><h2 className="admin-page-title">通知紀錄</h2></div>
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {!notes && !error && <SkeletonCard label="載入通知紀錄中" />}
      {notes?.length === 0 && <EmptyState icon="bell" description="目前沒有通知紀錄" />}
      {notes && notes.length > 0 && (
        <div className="grouped-card admin-table-wrap">
          <table className="admin-table" aria-label="通知紀錄">
            <thead>
              <tr>{['通知時間', '收件者', '通知類別', '通知內容', '讀取狀態'].map((col) =>
                <th scope="col" key={col}>{col}</th>)}</tr>
            </thead>
            <tbody>
              {notes.map((n) => (
                <tr key={n.id}>
                  <td>{n.created_at ? new Date(n.created_at).toLocaleString('zh-TW') : '暫無資料'}</td>
                  <td>{n.patient_name}</td>
                  <td>{n.kind === 'route_changed' ? '路線變動' : '行程更新'}</td>
                  <td>{n.text}</td>
                  <td>{n.dismissed ? '已讀' : '未讀'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
