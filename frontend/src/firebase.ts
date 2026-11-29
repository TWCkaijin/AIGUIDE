import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, signInWithCustomToken, type Auth } from 'firebase/auth'

let auth: Auth | null = null

function getAuthOnce(): Auth {
  if (auth) return auth
  const app = initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'demo-key',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'demo-aiguide',
  })
  auth = getAuth(app)
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname)
  if (import.meta.env.VITE_USE_EMULATOR === 'true' || local) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  }
  return auth
}

/** 用登入 API 回傳的自訂憑證，換取之後呼叫 API 要用的 ID 憑證(D-043)。 */
export async function exchangeCustomToken(customToken: string): Promise<string> {
  const cred = await signInWithCustomToken(getAuthOnce(), customToken)
  return cred.user.getIdToken()
}
