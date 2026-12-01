import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { InlineMessage, SkeletonCard } from '../components/ui'
import { setPref, usePrefs, type Accent, type Size, type Theme } from '../prefs'
import type { Me } from '../types'

function UserIdRow({ userId }: { userId: string }) {
  const [label, setLabel] = useState('複製')

  useEffect(() => {
    if (label !== '已複製') return
    const timer = window.setTimeout(() => setLabel('複製'), 2000)
    return () => window.clearTimeout(timer)
  }, [label])

  async function copyId() {
    setLabel('複製中…')
    try {
      await navigator.clipboard.writeText(userId)
      setLabel('已複製')
    } catch {
      setLabel('無法複製')
    }
  }

  return (
    <div className="profile-id">
      <span>使用者 ID：<code>{userId}</code></span>
      <button type="button" className="btn-plain" aria-live="polite"
        disabled={label === '複製中…'} onClick={copyId}>
        {label}
      </button>
    </div>
  )
}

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
                  <UserIdRow userId={me.user_id} />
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
