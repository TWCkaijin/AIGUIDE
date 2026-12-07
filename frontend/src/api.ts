import type { Api } from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let idToken: string | null = null

/** 目前登入者的 Firebase ID 憑證；由 AppProvider 在登入狀態變動時設定。 */
export function setAuthToken(token: string | null) {
  idToken = token
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (idToken) headers.Authorization = `Bearer ${idToken}`
  const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data?.error ?? data?.message ?? '發生錯誤，請稍後再試')
  return data as T
}

const withStart = (base: Record<string, unknown>, startNode?: string) =>
  startNode ? { ...base, start_node: startNode } : base

export function createApi(): Api {
  return {
    login: (mockId, code) => request('POST', '/api/auth/login', { mock_id: mockId, code }),
    staffLogin: (accountId, code) => request('POST', '/api/staff/login', { account_id: accountId, code }),
    me: () => request('GET', '/api/me'),
    notifications: () => request('GET', '/api/me/notifications'),
    dismissNotification: (id) => request('POST', `/api/me/notifications/${encodeURIComponent(id)}/dismiss`),
    staffNotifications: () => request('GET', '/api/staff/notifications'),
    staticData: () => request('GET', '/api/static'),
    createVisit: () => request('POST', '/api/visits'),
    plan: (vid, text, startNode) => request('POST', `/api/visits/${vid}/plan`, withStart({ text }, startNode)),
    replan: (vid, supplement, startNode) =>
      request('POST', `/api/visits/${vid}/replan`, withStart({ supplement }, startNode)),
    currentPlan: (vid) => request('GET', `/api/visits/${vid}/current-plan`),
    complete: (vid) => request('POST', `/api/visits/${vid}/complete`, {}),
    resetVisit: (vid) => request('POST', `/api/visits/${vid}/reset`, {}),
    proxyPlan: (vid, text, startNode) =>
      request('POST', `/api/visits/${vid}/proxy-plan`, withStart({ text }, startNode)),
    help: (location) => request('POST', '/api/help', location ? { location } : {}),
    helpAlerts: (includeResolved = false) =>
      request('GET', '/api/staff/help-alerts' + (includeResolved ? '?include=resolved' : '')),
    resolveHelp: (id) => request('POST', `/api/staff/help-alerts/${encodeURIComponent(id)}/resolve`),
    audit: () => request('GET', '/api/staff/audit'),
    metrics: () => request('GET', '/api/staff/metrics'),
    visits: () => request('GET', '/api/staff/visits'),
    stationComplete: (vid, stationId) =>
      request('POST', `/api/staff/visits/${encodeURIComponent(vid)}/station-complete`, { station_id: stationId }),
    demoExamples: () => request('GET', '/api/staff/demo-examples'),
    settings: () => request('GET', '/api/staff/settings'),
    requests: () => request('GET', '/api/staff/requests'),
    submitSettings: (changes) => request('POST', '/api/staff/settings-changes', { changes }),
    submitDataChange: (department, patch) => request('POST', '/api/staff/data-changes', { department, patch }),
    approve: (rid) => request('POST', `/api/staff/requests/${rid}/approve`, {}),
    reject: (rid, reason) => request('POST', `/api/staff/requests/${rid}/reject`, { reason }),
  }
}
