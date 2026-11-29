import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useApp } from '../AppContext'
import { HelpButton } from './HelpButton'

const LINKS = [
  ['/profile', '使用者資訊'],
  ['/chat', 'AI 對話'],
  ['/itinerary', '今日行程'],
  ['/map', '醫院地圖'],
  ['/guide', '就醫導覽資料'],
] as const

export function PatientLayout() {
  const { logout } = useApp()
  const navigate = useNavigate()
  return (
    <div className="layout">
      <aside className="sidebar">
        <nav aria-label="病人端導覽">
          {LINKS.map(([to, text]) => (
            <NavLink key={to} to={to}>
              {text}
            </NavLink>
          ))}
          <button
            type="button"
            className="link"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            登入頁(登出)
          </button>
        </nav>
        <HelpButton />
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
