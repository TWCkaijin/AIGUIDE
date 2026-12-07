import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { AppProvider } from '../AppContext'
import type { Api, PlanResult, Session } from '../types'
import { ME, SETTINGS, STATIC } from './fixtures'

export const PATIENT: Session = { kind: 'patient', idToken: 'id-token', uid: 'MOCK-TEST01' }

export function staffSession(role: string, tabs: string[], department: string | null = null): Session {
  return { kind: 'staff', idToken: 'id-token', uid: 'STAFF-X', role, tabs, department }
}

export function makeApi(overrides: Partial<Record<keyof Api, unknown>> = {}): Api {
  const base = {
    login: vi.fn().mockResolvedValue({ token: 'custom-token' }),
    staffLogin: vi.fn().mockResolvedValue({ token: 'custom-token', role: 'nursing_station', tabs: ['求助通報'], department: null }),
    me: vi.fn().mockResolvedValue(ME),
    notifications: vi.fn().mockResolvedValue({ notifications: [] }),
    dismissNotification: vi.fn().mockResolvedValue({ ok: true }),
    staffNotifications: vi.fn().mockResolvedValue({ notifications: [] }),
    staticData: vi.fn().mockResolvedValue(STATIC),
    createVisit: vi.fn().mockResolvedValue({ visit_id: 'VISIT-MOCK-TEST01' }),
    plan: vi.fn(),
    replan: vi.fn(),
    complete: vi.fn(),
    resetVisit: vi.fn().mockResolvedValue({ ok: true }),
    currentPlan: vi.fn().mockResolvedValue({ status: 'none' }),
    proxyPlan: vi.fn(),
    help: vi.fn().mockResolvedValue({ alert_id: 'HELP-1' }),
    helpAlerts: vi.fn().mockResolvedValue({ alerts: [], resolved: [] }),
    resolveHelp: vi.fn().mockResolvedValue({ ok: true }),
    audit: vi.fn().mockResolvedValue({ entries: [] }),
    metrics: vi.fn().mockResolvedValue({ indicator_a: [], indicator_b: { rate_percent: null, numerator: 0, denominator: 0, missing_log_count: 0 } }),
    visits: vi.fn().mockResolvedValue({ visits: [] }),
    stationComplete: vi.fn().mockResolvedValue({ ok: true }),
    demoExamples: vi.fn().mockResolvedValue({ examples: [] }),
    settings: vi.fn().mockResolvedValue(SETTINGS),
    requests: vi.fn().mockResolvedValue({ active: { data_version: 'v1', settings_version: 's1' }, requests: [] }),
    submitSettings: vi.fn().mockResolvedValue({ request_id: 'CR-1' }),
    submitDataChange: vi.fn().mockResolvedValue({ request_id: 'CR-2' }),
    approve: vi.fn().mockResolvedValue({}),
    reject: vi.fn().mockResolvedValue({}),
    ...overrides,
  }
  return base as unknown as Api
}

interface Options {
  api?: Api
  route?: string
  session?: Session | null
  plan?: PlanResult | null
  exchangeToken?: (customToken: string) => Promise<string>
}

export function renderWithApp(ui: ReactElement, opts: Options = {}) {
  const api = opts.api ?? makeApi()
  const exchangeToken = opts.exchangeToken ?? vi.fn().mockResolvedValue('id-token')
  const session = opts.session === undefined ? PATIENT : opts.session
  const result = render(
    <MemoryRouter initialEntries={[opts.route ?? '/']}>
      <AppProvider api={api} exchangeToken={exchangeToken} initialSession={session} initialPlan={opts.plan ?? null}>
        {ui}
      </AppProvider>
    </MemoryRouter>,
  )
  return { ...result, api, exchangeToken }
}
