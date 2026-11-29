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

function RequirePatient() {
  const { session } = useApp()
  return session?.kind === 'patient' ? <Outlet /> : <Navigate to="/login" replace />
}

/** 病人端 6 個畫面在 `/`，後台在 `/admin`(design.md 第 5 節)。 */
export function AppRoutes() {
  return (
    <Routes>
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
