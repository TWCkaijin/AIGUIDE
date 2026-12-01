import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { EmptyState, InlineMessage, SkeletonCard } from '../components/ui'
import { setPref, usePrefs, type Accent, type Size, type Theme } from '../prefs'
import type { Me } from '../types'

function PrefGroup<T extends string>({
  label,
  value,
  options,
  onPick,
}: {
  label: string
  value: T
  options: [T, string][]
  onPick: (v: T) => void
}) {
  return (
    <div className="pref-row">
      <span className="pref-label" id={`pref-${label}`}>
        {label}
      </span>
      <div className="pref-options" role="group" aria-labelledby={`pref-${label}`}>
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            className="pref-btn"
            aria-pressed={value === v}
            onClick={() => onPick(v)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** D-059：偏好設定，存在這台裝置的瀏覽器，不送後端。 */
function PrefsCard() {
  const prefs = usePrefs()
  return (
    <>
      <h2 className="section-header">偏好設定</h2>
      <div className="grouped-card pref-card">
        <PrefGroup<Theme>
          label="色系"
          value={prefs.theme}
          options={[['system', '跟隨系統'], ['light', '亮色'], ['dark', '暗色']]}
          onPick={(v) => setPref('theme', v)}
        />
        <PrefGroup<Accent>
          label="強調色"
          value={prefs.accent}
          options={[['blue', '藍'], ['teal', '青'], ['purple', '紫']]}
          onPick={(v) => setPref('accent', v)}
        />
        <PrefGroup<Size>
          label="文字大小"
          value={prefs.size}
          options={[['sm', '小'], ['md', '標準'], ['lg', '大'], ['xl', '特大']]}
          onPick={(v) => setPref('size', v)}
        />
      </div>
    </>
  )
}

export function ProfilePage() {
  const { api, logout, stationId, staticData, plan } = useApp()
  const navigate = useNavigate()
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAllSteps, setShowAllSteps] = useState(false)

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
  const published = plan?.status === 'published' ? plan : null
  const doneCount = me ? me.itinerary.filter((s) => s.done).length : 0
  const currentStep = me
    ? (me.itinerary.find((s) => !s.done && published?.next_station && s.station_name === published.next_station.name) ??
       me.itinerary.find((s) => !s.done) ??
       null)
    : null

  return (
    <div className="profile-page">
      <h1 className="large-title">使用者資訊</h1>

      {error && <InlineMessage tone="error">{error}</InlineMessage>}

      <div className="profile-grid">
        <div className="profile-col-left">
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

              <div className="profile-section">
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
              </div>

              <div className="profile-section">
                <h2 className="section-header">今日行程</h2>
                {me.itinerary.length === 0 ? (
                  <EmptyState icon="list" description="目前沒有已安排的今日行程。" />
                ) : (
                  <div className="grouped-card profile-itinerary-card">
                    <div className="profile-itinerary-summary">
                      <div className="profile-itinerary-stats">
                        <span className="profile-itinerary-current">
                          {currentStep ? `目前站：${currentStep.name}（${currentStep.station_name}）` : '目前站：已全部完成'}
                        </span>
                        <span className="profile-itinerary-count">
                          已完成 {doneCount}／共 {me.itinerary.length} 站
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn-tinted profile-itinerary-toggle"
                        aria-expanded={showAllSteps}
                        onClick={() => setShowAllSteps((v) => !v)}
                      >
                        <span>{showAllSteps ? '收合清單' : '展開完整清單'}</span>
                        <Icon
                          name="chevronDown"
                          size={16}
                          className={showAllSteps ? 'profile-toggle-chevron profile-toggle-chevron-open' : 'profile-toggle-chevron'}
                        />
                      </button>
                    </div>
                    <div className="profile-itinerary-list-wrap" data-open={showAllSteps ? 'true' : 'false'}>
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
                  </div>
                )}
              </div>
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

        <div className="profile-col-right">
          <PrefsCard />
        </div>
      </div>
    </div>
  )
}
