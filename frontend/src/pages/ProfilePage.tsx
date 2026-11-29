import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import type { Me } from '../types'

export function ProfilePage() {
  const { api, logout } = useApp()
  const navigate = useNavigate()
  const [me, setMe] = useState<Me | null>(null)
  useEffect(() => {
    let alive = true
    api.me().then((m) => alive && setMe(m)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [api])

  return (
    <div>
      <h1>使用者資訊</h1>
      {me && (
        <>
          <p data-testid="name">{me.name}</p>
          <p data-testid="accessibility">{me.accessibility_need ? '需要無障礙路線' : '不需要無障礙路線'}</p>
          <h2>今日行程</h2>
          <ul>
            {me.itinerary.map((s) => (
              <li key={s.step_id} data-testid={`step-${s.step_id}`}>
                <span>{s.name}</span>（{s.station_name}）— {s.done ? '已完成' : '尚未完成'}
              </li>
            ))}
          </ul>
        </>
      )}
      <button
        type="button"
        className="secondary"
        onClick={() => {
          logout()
          navigate('/login')
        }}
      >
        登出
      </button>
    </div>
  )
}
