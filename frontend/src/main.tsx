import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import AppRoutes from './App.tsx'
import { AppProvider } from './AppContext.tsx'
import { createApi } from './api.ts'
import { exchangeCustomToken, restoreIdToken, signOutFirebase } from './firebase.ts'
import { applyPrefs } from './prefs.ts'

applyPrefs()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider api={createApi()} exchangeToken={exchangeCustomToken} restoreToken={restoreIdToken} signOut={signOutFirebase}>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
)
