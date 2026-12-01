import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setAuthToken } from './api'
import type { Api, PlanResult, Session, StaticData } from './types'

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
}

const Ctx = createContext<AppValue | null>(null)

interface Props {
  api: Api
  exchangeToken: (customToken: string) => Promise<string>
  initialSession?: Session | null
  initialPlan?: PlanResult | null
  children: ReactNode
}

export function AppProvider({ api, exchangeToken, initialSession = null, initialPlan = null, children }: Props) {
  const [session, setSession] = useState<Session | null>(initialSession)
  const [plan, setPlan] = useState<PlanResult | null>(initialPlan)
  const [staticData, setStaticData] = useState<StaticData | null>(null)
  const [stationId, setStationId] = useState<string | null>(null)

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
      setSession({ kind: 'patient', idToken, uid: mockId })
    },
    [api, exchangeToken],
  )

  const loginStaff = useCallback(
    async (accountId: string, code: string) => {
      const res = await api.staffLogin(accountId, code)
      const idToken = await exchangeToken(res.token)
      setAuthToken(idToken)
      setSession({ kind: 'staff', idToken, uid: accountId, role: res.role, tabs: res.tabs, department: res.department ?? null })
    },
    [api, exchangeToken],
  )

  const logout = useCallback(() => {
    setAuthToken(null)
    setSession(null)
    setPlan(null)
    setStationId(null)
  }, [])

  const value = useMemo(
    () => ({ api, session, plan, setPlan, staticData, stationId, setStationId, loginPatient, loginStaff, logout }),
    [api, session, plan, staticData, stationId, loginPatient, loginStaff, logout],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useApp(): AppValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('需要 AppProvider')
  return v
}
