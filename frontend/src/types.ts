import type { MetricsResponse, StaffVisit } from './admin/visitTypes'

export type Session =
  | { kind: 'patient'; idToken: string; uid: string }
  | { kind: 'staff'; idToken: string; uid: string; role: string; tabs: string[]; department: string | null }

export interface Estimate {
  text: string
  tag: string | null
}

export interface QueueDisplay {
  wait_text: string
  number_text: string
  source_label: string
}

export interface Fallback {
  kind: string
  text: string
  route_node_ids: string[]
  needs_start_selection: boolean
}

export interface PlanResult {
  status: string
  plan_id?: string
  message?: string
  patient_name?: string
  next_station?: { id: string; name: string }
  route_node_ids?: string[]
  explanation?: string
  walk_estimate?: Estimate
  total_estimate?: Estimate
  queue?: QueueDisplay
  show_help_button?: boolean
  fallback?: Fallback
  /** need_intent 與 need_clarification 的建議意圖，點選等同輸入該句 */
  suggestions?: string[]
  /** direct_route(D-073)：目的地與路段長度加總 */
  destination?: { id: string; name: string }
  distance_m?: number
}

/** 地圖示意座標、牆壁與走廊折線(D-050)；只是畫面用資料，沒有時前端退回演算法示意圖。 */
export interface MapLayout {
  floors: Record<string, { width: number; height: number; walls: number[][] }>
  nodes: Record<string, number[]>
  paths: Record<string, number[][]>
}

export interface StaticData {
  layout?: MapLayout
  data_version: string
  hospital_name: string
  floors: { id: string; name: string }[]
  nodes: { id: string; name: string; floor: string; kind: string }[]
  edges: { id: string; from: string; to: string; length_m: number; accessible: boolean; open: boolean }[]
  stations: { id: string; name: string; node_id: string; role: string | null }[]
  service_desks: { id: string; name: string; node_id: string; primary: boolean }[]
  landmarks: { id: string; name: string; node_id: string }[]
  steps: { id: string; name: string; station: string; requires: string[]; when: string }[]
}

export interface Me {
  user_id: string
  name: string
  accessibility_need: boolean
  today_text: string | null
  itinerary: { step_id: string; name: string; station_name: string; done: boolean }[]
}

export interface Landmark {
  id: string
  name: string
  route_node_ids: string[]
  length_m: number
}

export interface PatientNotification {
  id: string
  kind: 'route_changed' | 'schedule_updated'
  text: string
  created_at?: string
}

export interface StaffNotification extends PatientNotification {
  patient_name: string
  dismissed: boolean
}

export interface AuditEntry {
  at: string
  actor: string
  actor_name: string
  action: string
  target: string
  detail: string
}

export interface HelpAlert {
  id: string
  name: string
  location_text: string
  /** D-086：年齡、性別、醫囑、今日行程進度；無障礙需求一律附上 */
  age?: number | null
  sex?: string | null
  orders?: { id: string; name: string }[]
  progress?: { confirmed: boolean; done: number; total: number; next_station: string | null }
  accessibility_need?: boolean
  /** D-061：距離自動消失還剩幾秒(伺服器回報時的值) */
  remaining_seconds?: number
  expires_at?: number
}

export interface ResolvedAlert extends HelpAlert {
  resolved_by: string
  resolved_at: string
}

export interface DemoExample {
  id: string
  value: string
  title: string
  description: string
  label: string
}

export interface EffectiveSettings {
  settings_version: string
  settings: {
    model: string
    effort: string
    checker_mode: string
    retry_limit: number
    call_timeout_seconds: number
    max_tokens: number
    total_wait_cap_seconds: number
    tools: Record<string, boolean>
    prompts: { planner: string; checker: string }
    flow: { steps: StaticData['steps'] } | null
  }
  protected: string[]
}

export interface ChangeRequest {
  id: string
  kind: 'data' | 'settings'
  submitter: string
  payload: unknown
  status: 'pending' | 'approved' | 'rejected'
  history: { action: string; by: string; reason?: string }[]
}

export interface RequestsResponse {
  active: { data_version: string; settings_version: string }
  requests: ChangeRequest[]
}

export interface Api {
  login(mockId: string, code: string): Promise<{ token: string }>
  staffLogin(accountId: string, code: string): Promise<{ token: string; role: string; tabs: string[]; department: string | null }>
  me(): Promise<Me>
  notifications(): Promise<{ notifications: PatientNotification[] }>
  dismissNotification(id: string): Promise<{ ok: boolean }>
  staffNotifications(): Promise<{ notifications: StaffNotification[] }>
  staticData(): Promise<StaticData>
  createVisit(): Promise<{ visit_id: string }>
  plan(visitId: string, text: string, startNode?: string): Promise<PlanResult>
  replan(visitId: string, supplement: string, startNode?: string): Promise<PlanResult>
  /** D-058：確認已抵達／完成目前的下一站，回傳下一站規劃(或 all_done) */
  complete(visitId: string): Promise<PlanResult>
  /** D-075：開啟新行程(封存舊狀態) */
  resetVisit(visitId: string): Promise<{ ok: boolean }>
  /** D-068：這次就醫最近一次的規劃結果(含服務台代填)；沒有時 status=none */
  currentPlan(visitId: string): Promise<PlanResult>
  proxyPlan(visitId: string, text: string, startNode?: string): Promise<PlanResult>
  help(location?: unknown): Promise<{ alert_id: string; landmark?: Landmark | null }>
  helpAlerts(includeResolved?: boolean): Promise<{
    alerts: HelpAlert[]; resolved?: ResolvedAlert[]; server_time: number; ttl_seconds: number
  }>
  resolveHelp(id: string): Promise<{ ok: boolean }>
  audit(): Promise<{ entries: AuditEntry[] }>
  metrics(): Promise<MetricsResponse>
  visits(): Promise<{ visits: StaffVisit[] }>
  stationComplete(vid: string, stationId: string): Promise<{ ok: boolean }>
  demoExamples(): Promise<{ examples: DemoExample[] }>
  settings(): Promise<EffectiveSettings>
  requests(): Promise<RequestsResponse>
  submitSettings(changes: Record<string, unknown>): Promise<{ request_id: string }>
  submitDataChange(department: string, patch: unknown): Promise<{ request_id: string }>
  approve(requestId: string): Promise<unknown>
  reject(requestId: string, reason: string): Promise<unknown>
}
