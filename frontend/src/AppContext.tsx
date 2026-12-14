import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAuthToken } from './api'
import type { Api, PlanResult, Session, StaticData } from './types'
import { clearChat } from './chatHistory'

interface AppValue {
  api: Api
  session: Session | null
  plan: PlanResult | null
  setPlan: (p: PlanResult | null) => void
  staticData: StaticData | null
  /** 使用者最近選的起點站(求助時帶上，ui-design.md Q5)；沒選過為 null */
  stationId: string | null
  setStationId: (id: string | null) => void
  loginPatient: (mockId: string, code: string) => Promise<void>
  loginStaff: (accountId: string, code: string) => Promise<void>
  logout: () => void
  /** 啟動時的登入還原是否完成(完成前不要判斷成未登入) */
  ready: boolean
}

/** D-074：登入資料(不含憑證)存在分頁範圍的 sessionStorage，關閉分頁就清除 */
export const SESSION_KEY = 'aiguide.session'
const TOKEN_REFRESH_MS = 30 * 60 * 1000

function readStored(): Omit<Session, 'idToken'> | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? (JSON.parse(raw) as Omit<Session, 'idToken'>) : null
  } catch {
    return null
  }
}

function writeStored(session: Session | null) {
  try {
    if (!session) sessionStorage.removeItem(SESSION_KEY)
    else {
      const { idToken: _omit, ...meta } = session
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(meta))
    }
  } catch {
    /* 無法使用儲存空間時只是不保存 */
  }
}

const Ctx = createContext<AppValue | null>(null)

interface Props {
  api: Api
  exchangeToken: (customToken: string) => Promise<string>
  initialSession?: Session | null
  initialPlan?: PlanResult | null
  /** 向 Firebase 取回(並自動更新)目前登入者的憑證；沒有登入回 null */
  restoreToken?: () => Promise<string | null>
  signOut?: () => Promise<void>
  children: ReactNode
}

export function AppProvider({ api, exchangeToken, initialSession = null, initialPlan = null, restoreToken, signOut, children }: Props) {
  const [session, setSession] = useState<Session | null>(initialSession)
  const [plan, setPlan] = useState<PlanResult | null>(initialPlan)
  const [staticData, setStaticData] = useState<StaticData | null>(null)
  const [stationId, setStationId] = useState<string | null>(null)
  const [ready, setReady] = useState(() => !restoreToken || initialSession !== null || readStored() === null)

  // D-074：啟動時還原登入；成功前 ready=false，畫面顯示載入中而不是登入頁
  useEffect(() => {
    if (ready || !restoreToken) return
    const meta = readStored()
    let alive = true
    restoreToken()
      .then((token) => {
        if (!alive) return
        if (token && meta) {
          setAuthToken(token)
          setSession({ ...meta, idToken: token } as Session)
        } else writeStored(null)
      })
      .catch(() => writeStored(null))
      .finally(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [ready, restoreToken])

  // 憑證約 1 小時過期，登入中定時向 Firebase 取新的
  useEffect(() => {
    if (!session || !restoreToken) return
    const timer = setInterval(() => {
      restoreToken()
        .then((token) => token && setSession((cur) => (cur ? ({ ...cur, idToken: token } as Session) : cur)))
        .catch(() => undefined)
    }, TOKEN_REFRESH_MS)
    return () => clearInterval(timer)
  }, [session?.uid, restoreToken]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setAuthToken(session?.idToken ?? null)
    if (!session) {
      setStaticData(null)
      return
    }
    let alive = true
    api.staticData().then((d) => alive && setStaticData(d)).catch(() => undefined)
    return () => {
      alive = false
    }
  }, [api, session])

  const loginPatient = useCallback(
    async (mockId: string, code: string) => {
      const { token } = await api.login(mockId, code)
      const idToken = await exchangeToken(token)
      setAuthToken(idToken)
      const next: Session = { kind: 'patient', idToken, uid: mockId }
      clearChat() // D-080：重新登入清除舊對話
      writeStored(next)
      setSession(next)
    },
    [api, exchangeToken],
  )

  const loginStaff = useCallback(
    async (accountId: string, code: string) => {
      const res = await api.staffLogin(accountId, code)
      const idToken = await exchangeToken(res.token)
      setAuthToken(idToken)
      const next: Session = { kind: 'staff', idToken, uid: accountId, role: res.role, tabs: res.tabs, department: res.department ?? null }
      writeStored(next)
      setSession(next)
    },
    [api, exchangeToken],
  )

  const logout = useCallback(() => {
    writeStored(null)
    clearChat() // D-080
    void signOut?.().catch(() => undefined)
    setAuthToken(null)
    setSession(null)
    setPlan(null)
    setStationId(null)
  }, [signOut])

  const value = useMemo(
    () => ({ api, session, plan, setPlan, staticData, stationId, setStationId, loginPatient, loginStaff, logout, ready }),
    [api, session, plan, staticData, stationId, loginPatient, loginStaff, logout, ready],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('需要 AppProvider')
  return v
}
