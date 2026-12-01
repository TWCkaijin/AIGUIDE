import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { HelpButton } from './HelpButton'
import { Icon } from './Icon'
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
  const { pathname } = useLocation()
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const currentTab = TABS.find(([to]) => pathname.startsWith(to))

  return (
    <div className="patient-viewport">
      <div className="app" data-scrolled={scrolled ? 'true' : 'false'}>
        <header className="topbar">
          <HelpButton
            leading={
              <div className="topbar-leading">
                <span className="brand-mark" aria-hidden="true">
                  <Icon name="hospital" size={16} />
                </span>
                <span className="brand">{scrolled && currentTab ? currentTab[1] : '醫院通'}</span>
              </div>
            }
          />
        </header>
        <main>
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
        <nav className="tabbar" aria-label="病人端導覽">
          {TABS.map(([to, text, icon]) => (
            <NavLink key={to} to={to}>
              <span className="tabbar-icon-pill" aria-hidden="true">
                <TabIcon name={icon} />
              </span>
              <span>{text}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
