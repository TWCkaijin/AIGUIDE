import { NavLink, Outlet } from 'react-router-dom'
import { HelpButton } from './HelpButton'
import { TabIcon, type TabIconName } from './TabIcon'

// 底部分頁列只放導覽、不放動作(ui-design.md Q1)；登出在使用者資訊頁
const TABS: [string, string, TabIconName][] = [
  ['/chat', 'AI 對話', 'chat'],
  ['/itinerary', '今日行程', 'list'],
  ['/map', '醫院地圖', 'map'],
  ['/guide', '就醫導覽資料', 'book'],
  ['/profile', '使用者資訊', 'person'],
]

export function PatientLayout() {
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">醫院通</span>
        <HelpButton />
      </header>
      <main>
        <Outlet />
      </main>
      <nav className="tabbar" aria-label="病人端導覽">
        {TABS.map(([to, text, icon]) => (
          <NavLink key={to} to={to}>
            <TabIcon name={icon} />
            <span>{text}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
