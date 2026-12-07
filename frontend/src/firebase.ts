import { initializeApp } from 'firebase/app'
import {
  browserSessionPersistence, connectAuthEmulator, getAuth, setPersistence, signInWithCustomToken, signOut, type Auth,
} from 'firebase/auth'

let auth: Auth | null = null

function getAuthOnce(): Auth {
  if (auth) return auth
  const app = initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'demo-key',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'demo-aiguide',
  })
  auth = getAuth(app)
  // D-074：登入狀態只保存在這個分頁，重新整理仍登入，關閉分頁就登出
  void setPersistence(auth, browserSessionPersistence).catch(() => undefined)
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

/** D-074：等 Firebase 還原完成，回傳目前登入者的 ID 憑證(必要時自動更新)；沒有登入回 null。 */
export async function restoreIdToken(): Promise<string | null> {
  const a = getAuthOnce()
  await a.authStateReady()
  return a.currentUser ? a.currentUser.getIdToken() : null
}

export async function signOutFirebase(): Promise<void> {
  if (auth) await signOut(auth)
}
