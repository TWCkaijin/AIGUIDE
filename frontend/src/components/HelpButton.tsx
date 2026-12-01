import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useApp } from '../AppContext'
import type { Landmark } from '../types'
import { Icon } from './Icon'

interface Props {
  /** 在頂部列使用時傳入左側品牌／標題區，讓求助回覆橫幅可自然撐滿頂部列下方。 */
  leading?: ReactNode
  /** 頂部列右側、求助鈕左邊的內容(例如使用者標示) */
  trailing?: ReactNode
}

const HELP_RESEND_MS = 8000

/** 我需要求助(FR-23)：固定在病人端頂部求助列，一次點擊直接通報(ui-design.md Q2、10.3)。 */
export function HelpButton({ leading, trailing }: Props) {
  const { api, stationId, staticData } = useApp()
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle')
  const [sending, setSending] = useState(false)
  const [landmark, setLandmark] = useState<Landmark | null>(null)

  // D-061：按下後每 8 秒續報一次，後台通報才不會在 10 秒後消失；關閉、卸載或登出時停止
  const locationRef = useRef(stationId)
  useEffect(() => {
    locationRef.current = stationId
  }, [stationId])
  useEffect(() => {
    if (state !== 'sent') return
    const timer = setInterval(() => {
      const id = locationRef.current
      api.help(id ? { kind: 'station', station_id: id } : undefined).catch(() => undefined)
    }, HELP_RESEND_MS)
    return () => clearInterval(timer)
  }, [state, api])

  async function press() {
    setSending(true)
    try {
      const res = await api.help(stationId ? { kind: 'station', station_id: stationId } : undefined)
      setLandmark(res.landmark ?? null)
      setState('sent')
    } catch {
      setState('error')
    } finally {
      setSending(false)
    }
  }

  function dismiss() {
    setState('idle')
  }

  const name = (id: string) => staticData?.nodes.find((n) => n.id === id)?.name ?? id

  const button = (
    <button type="button" className="help-button" disabled={sending} onClick={press}>
      <Icon name="help" size={18} />
      <span>我需要求助</span>
    </button>
  )

  const banner =
    state === 'sent' ? (
      <div role="status" className="help-banner">
        <div className="help-banner-head">
          <div className="help-banner-msg">
            <Icon name="checkCircle" size={18} />
            <p>已通報護理站與服務台，會有人前往協助。</p>
          </div>
          <button type="button" className="help-close-btn" onClick={dismiss} aria-label="關閉">
            <Icon name="close" size={14} />
            <span>關閉</span>
          </button>
        </div>
        <div className="help-banner-body">
          {landmark ? (
            <>
              <p className="help-landmark-title">請前往附近的顯眼地標：{landmark.name}</p>
              <ol aria-label="前往地標的路線" className="route-timeline">
                {landmark.route_node_ids.map((id, i) => {
                  const isStart = i === 0
                  const isEnd = i === landmark.route_node_ids.length - 1
                  return (
                    <li key={`${id}-${i}`} className="route-step">
                      <span
                        className={`route-dot ${isEnd ? 'route-dot-end' : isStart ? 'route-dot-start' : ''}`}
                        aria-hidden="true"
                      >
                        {isEnd && <Icon name="mapPin" size={12} />}
                      </span>
                      <div className="route-step-content">
                        <span className="route-step-name">{name(id)}</span>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </>
          ) : (
            <p className="help-wait-note">請在原地稍候。</p>
          )}
        </div>
      </div>
    ) : state === 'error' ? (
      <div role="alert" className="help-banner">
        <div className="help-banner-head">
          <div className="help-banner-msg">
            <Icon name="alertCircle" size={18} />
            <p>通報失敗，請直接前往服務台求助。</p>
          </div>
          <button type="button" className="help-close-btn" onClick={dismiss} aria-label="關閉">
            <Icon name="close" size={14} />
            <span>關閉</span>
          </button>
        </div>
      </div>
    ) : null

  if (leading) {
    return (
      <>
        <div className="topbar-row">
          {leading}
          <div className="topbar-actions">
            {trailing}
            {button}
          </div>
        </div>
        {banner}
      </>
    )
  }

  return (
    <div className="help-standalone">
      {button}
      {banner}
    </div>
  )
}
