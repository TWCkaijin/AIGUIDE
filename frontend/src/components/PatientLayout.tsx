import { useEffect, useState, type CSSProperties } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../AppContext'
import type { Me } from '../types'
import { PlanSync } from './PlanSync'
import { HelpButton } from './HelpButton'
import { NotificationBanners } from './NotificationBanners'
import { ClientLogo } from './Brand'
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
  const { api, session } = useApp()
  const [me, setMe] = useState<Me | null>(null)

  useEffect(() => {
    let alive = true
    api.me().then((m) => alive && setMe(m)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [api])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const activeIdx = TABS.findIndex(([to]) => pathname.startsWith(to))
  const currentTab = activeIdx >= 0 ? TABS[activeIdx] : undefined

  return (
    <div className="patient-viewport">
      <div className="app" data-scrolled={scrolled ? 'true' : 'false'}>
        <PlanSync />
        <header className="topbar">
          <HelpButton
            trailing={
              me ? (
                <span className="user-chip" data-testid="user-chip">
                  <span className="user-avatar" aria-hidden="true">
                    {me.name.trim().slice(0, 1)}
                  </span>
                  <span className="user-name">{me.name}</span>
                </span>
              ) : null
            }
            leading={
              <div className="topbar-leading">
                <span className="brand-mark brand-mark-logo" aria-hidden="true">
                  <ClientLogo size={30} />
                </span>
                <span className="brand">{scrolled && currentTab ? currentTab[1] : '醫院通'}</span>
              </div>
            }
          />
        </header>
        <main>
          <NotificationBanners key={session?.uid} />
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
        <nav
          className="tabbar"
          aria-label="病人端導覽"
          style={
            {
              '--tab-count': TABS.length,
              '--tab-idx': Math.max(0, activeIdx),
            } as CSSProperties
          }
        >
          <span
            className="tabbar-slider"
            aria-hidden="true"
            data-visible={activeIdx >= 0 ? 'true' : 'false'}
          />
          {TABS.map(([to, text, icon]) => (
            <NavLink key={to} to={to}>
              <span className="tabbar-icon-pill" aria-hidden="true">
                <TabIcon name={icon} />
              </span>
              <span className="tabbar-label">{text}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
