// 測試用假資料：只是畫面測試的輸入，不是醫院資料(醫院資料一律來自後端 API，D-045)。
export const STATIC = {
  data_version: 'v1',
  hospital_name: '測試醫院',
  floors: [
    { id: '1F', name: '一樓' },
    { id: '2F', name: '二樓' },
  ],
  nodes: [
    { id: 'N1_REGISTRATION', name: '測試掛號櫃檯', floor: '1F', kind: 'station' },
    { id: 'N1_LOBBY', name: '測試一樓大廳', floor: '1F', kind: 'junction' },
    { id: 'N1_SERVICE_DESK', name: '測試服務台', floor: '1F', kind: 'station' },
    { id: 'N2_BLOOD_DRAW', name: '測試抽血站', floor: '2F', kind: 'station' },
  ],
  edges: [
    { id: 'E1', from: 'N1_REGISTRATION', to: 'N1_LOBBY', length_m: 10, accessible: true, open: true },
    { id: 'E2', from: 'N1_LOBBY', to: 'N2_BLOOD_DRAW', length_m: 30, accessible: false, open: true },
  ],
  stations: [
    { id: 'ST_REGISTRATION', name: '測試掛號櫃檯', node_id: 'N1_REGISTRATION', role: 'step' },
    { id: 'ST_BLOOD_DRAW', name: '測試抽血站', node_id: 'N2_BLOOD_DRAW', role: 'step' },
    { id: 'ST_SERVICE_DESK', name: '測試服務台', node_id: 'N1_SERVICE_DESK', role: 'service_desk' },
  ],
  service_desks: [{ id: 'ST_SERVICE_DESK', name: '測試服務台', node_id: 'N1_SERVICE_DESK', primary: true }],
  landmarks: [{ id: 'LM_CLOCK', name: '測試大型時鐘', node_id: 'N1_LOBBY' }],
  steps: [
    { id: 'STEP_REG', name: '測試掛號報到', station: 'ST_REGISTRATION', requires: [], when: 'always' },
    { id: 'STEP_BLOOD', name: '測試抽血', station: 'ST_BLOOD_DRAW', requires: ['STEP_REG'], when: 'order:EXAM_BLOOD' },
  ],
}

export const SETTINGS = {
  settings_version: 's1',
  settings: {
    model: 'claude-haiku-5-5', effort: 'auto', checker_mode: 'rules', retry_limit: 3,
    call_timeout_seconds: 30, max_tokens: 16000, total_wait_cap_seconds: 60,
    tools: { mock_queue: true }, prompts: { planner: '測試規劃文字', checker: '測試檢查文字' },
    flow: { steps: STATIC.steps },
  },
  protected: ['route_check', 'whitelist', 'scope_permission'],
}

export const ME = {
  user_id: 'MOCK-TEST01',
  name: '測試病人',
  accessibility_need: true,
  today_text: null,
  itinerary: [
    { step_id: 'STEP_REG', name: '測試掛號報到', station_name: '測試掛號櫃檯', done: true },
    { step_id: 'STEP_BLOOD', name: '測試抽血', station_name: '測試抽血站', done: false },
  ],
}

export const TAG = 'AI 估計（原型示意）'

export const PUBLISHED = {
  status: 'published',
  plan_id: 'PLAN-1',
  next_station: { id: 'ST_BLOOD_DRAW', name: '測試抽血站' },
  route_node_ids: ['N1_REGISTRATION', 'N1_LOBBY', 'N2_BLOOD_DRAW'],
  explanation: '請先往大廳，再搭電梯到二樓。',
  walk_estimate: { text: '3', tag: TAG },
  total_estimate: { text: '20', tag: TAG },
  queue: { wait_text: '12', number_text: 'C035', source_label: '模擬叫號資料' },
  show_help_button: false,
}

export const FALLBACK = {
  status: 'desk_fallback',
  plan_id: 'PLAN-2',
  fallback: {
    kind: 'out_of_scope',
    text: '這個問題請向服務台詢問。',
    route_node_ids: ['N1_REGISTRATION', 'N1_LOBBY', 'N1_SERVICE_DESK'],
    needs_start_selection: false,
  },
}

// 畫面測試用的示意座標(D-050)：一樓有一道牆；E1 沿走廊轉彎；E2 是跨樓層路段(沒有折線)。
export const LAYOUT = {
  floors: {
    '1F': { width: 400, height: 300, walls: [[200, 0, 200, 100], [200, 200, 200, 300]] },
    '2F': { width: 400, height: 300, walls: [] as number[][] },
  },
  nodes: {
    N1_REGISTRATION: [100, 300],
    N1_LOBBY: [300, 200],
    N1_SERVICE_DESK: [350, 250],
    N2_BLOOD_DRAW: [150, 150],
  } as Record<string, number[]>,
  paths: { E1: [[100, 300], [100, 200], [300, 200]] } as Record<string, number[][]>,
}

export const STATIC_WITH_LAYOUT = { ...STATIC, layout: LAYOUT }
