import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import type { Me } from '../types'

export function ProfilePage() {
  const { api, logout, stationId, staticData } = useApp()
  const navigate = useNavigate()
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api
      .me()
      .then((m) => {
        if (!alive) return
        setMe(m)
        setError('')
      })
      .catch((e) => {
        if (alive) setError(e instanceof Error ? e.message : '無法載入使用者資訊，請稍後再試。')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [api])

  const currentStation = stationId ? staticData?.stations.find((s) => s.id === stationId)?.name ?? null : null
  const initial = me?.name ? me.name.trim().slice(0, 1) : '病'

  return (
    <div>
      <h1 className="large-title">使用者資訊</h1>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}

      {loading && !me ? (
        <SkeletonCard rows={3} label="使用者資訊載入中" />
      ) : me ? (
        <>
          <div className="grouped-card profile-card stagger-card">
            <div className="profile-avatar" aria-hidden="true">
              {initial}
            </div>
            <div className="profile-info">
              <p data-testid="name" className="profile-name">
                {me.name}
              </p>
              <p className="profile-station">
                <Icon name="mapPin" size={14} />
                <span>目前站點：{currentStation ?? '尚未選擇'}</span>
              </p>
            </div>
          </div>

          <h2 className="section-header">導引設定</h2>
          <dl className="grouped-dl">
            <div>
              <dt>
                <Icon name="accessibility" size={16} />
                <span>無障礙路線需求</span>
              </dt>
              <dd data-testid="accessibility">
                <span className={me.accessibility_need ? 'pill pill-accent' : 'pill pill-neutral'}>
                  {me.accessibility_need ? '需要無障礙路線' : '不需要無障礙路線'}
                </span>
              </dd>
            </div>
          </dl>

          <h2 className="section-header">今日行程</h2>
          {me.itinerary.length === 0 ? (
            <EmptyState icon="list" description="目前沒有已安排的今日行程。" />
          ) : (
            <div className="grouped-card">
              <ul className="grouped-list">
                {me.itinerary.map((s) => (
                  <li key={s.step_id} data-testid={`step-${s.step_id}`} className="grouped-list-item">
                    <span>
                      <strong>{s.name}</strong>（{s.station_name}）
                    </span>
                    <span className={s.done ? 'pill pill-success' : 'pill pill-neutral'}>
                      {s.done ? '已完成' : '尚未完成'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : null}

      <div className="grouped-card logout-card">
        <button
          type="button"
          className="btn-destructive logout-card-btn"
          onClick={() => {
            logout()
            navigate('/login')
          }}
        >
          <Icon name="logout" size={18} />
          <span>登出</span>
        </button>
      </div>
    </div>
  )
}
