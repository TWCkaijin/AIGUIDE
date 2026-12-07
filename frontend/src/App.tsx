import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AdminApp } from './admin/AdminApp'
import { useApp } from './AppContext'
import { PatientLayout } from './components/PatientLayout'
import { ChatPage } from './pages/ChatPage'
import { GuidePage } from './pages/GuidePage'
import { ItineraryPage } from './pages/ItineraryPage'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { ProfilePage } from './pages/ProfilePage'

function RestoringScreen() {
  return (
    <div role="status" className="app-restoring">
      <p>載入中…</p>
    </div>
  )
}

function RequirePatient() {
  const { session, ready } = useApp()
  if (!ready) return <RestoringScreen />
  return session?.kind === 'patient' ? <Outlet /> : <Navigate to="/login" replace />
}

/** 病人端 6 個畫面在 `/`，後台在 `/admin`(design.md 第 5 節)。 */
export function AppRoutes() {
  // D-055：admin 站台以 VITE_APP_MODE=admin 建置，根網址直接進後台
  const home = import.meta.env.VITE_APP_MODE === 'admin' ? '/admin' : '/chat'
  return (
    <Routes>
      <Route path="/" element={<Navigate to={home} replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin/*" element={<AdminApp />} />
      <Route element={<RequirePatient />}>
        <Route element={<PatientLayout />}>
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/itinerary" element={<ItineraryPage />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/guide" element={<GuidePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/chat" replace />} />
    </Routes>
  )
}

export default AppRoutes
