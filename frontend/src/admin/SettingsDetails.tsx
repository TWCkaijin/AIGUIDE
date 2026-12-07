import type { EffectiveSettings, StaticData } from '../types'

type Values = EffectiveSettings['settings']

const TOOL_LABELS: Record<string, string> = {
  dept_station_lookup: '部門與站點查詢', flow_dependency_lookup: '流程依賴查詢',
  route_candidates: '候選路線查詢', mock_queue: '模擬叫號',
  route_check: '路線核查', whitelist: '資料白名單', scope_permission: '就醫範圍權限',
}
const MODE_LABELS: Record<string, string> = { rules: '只用規則程式', agent: '只用專用 Agent', both: '兩者都用' }
const EFFORT_LABELS: Record<string, string> = { auto: '自動', low: '低', medium: '中', high: '高' }
const PURPOSE_LABELS: Record<string, string> = {
  regular: '一般門診', military: '兵役體檢', checkup: '健康檢查',
  vaccine: '疫苗接種', certificate: '申請診斷證明', refill: '慢箋領藥', morgue: '太平間',
}

function conditionLabel(when: string) {
  if (when === 'always') return '所有就醫'
  if (when.startsWith('order:')) return `有檢查醫囑 ${when.slice(6)}`
  return PURPOSE_LABELS[when.slice(8)] ?? when
}

export function SettingsSummary({ data }: { data: EffectiveSettings }) {
  const s = data.settings
  const values = [
    ['版本', data.settings_version], ['模型', s.model], ['思考等級', EFFORT_LABELS[s.effort] ?? s.effort],
    ['檢查者模式', MODE_LABELS[s.checker_mode] ?? s.checker_mode], ['重試上限', `${s.retry_limit} 次`],
    ['單次呼叫逾時', `${s.call_timeout_seconds} 秒`], ['輸出長度上限', `${s.max_tokens} tokens`],
    ['總等待上限', `${s.total_wait_cap_seconds} 秒`],
  ]
  return (
    <section className="grouped-card grouped-pad settings-summary">
      <h3 className="headline">目前生效</h3>
      <dl>{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    </section>
  )
}

export function ToolSettings({ tools, protectedTools, onChange }: {
  tools: Values['tools']
  protectedTools: string[]
  onChange: (name: string, enabled: boolean) => void
}) {
  return (
    <fieldset className="settings-tools grouped-pad">
      <legend className="headline">工具啟停</legend>
      {[...new Set([...Object.keys(tools), ...protectedTools])].map((name) => {
        const locked = protectedTools.includes(name)
        return (
          <label key={name}>
            <input type="checkbox" checked={locked || tools[name]} disabled={locked}
              onChange={(e) => onChange(name, e.target.checked)} />
            {TOOL_LABELS[name] ?? name}{locked && '（固定啟用）'}
          </label>
        )
      })}
    </fieldset>
  )
}

export function FlowTable({ flow, staticData }: { flow: Values['flow']; staticData: StaticData | null }) {
  if (!flow?.steps.length) return <p>目前沒有流程步驟</p>
  const steps = new Map(flow.steps.map(s => [s.id, s.name]))
  const stations = new Map(staticData?.stations.map(s => [s.id, s.name]))
  return (
    <div className="admin-table-wrap">
      <table className="admin-table" aria-label="生效中的流程依賴表">
        <thead><tr><th scope="col">步驟</th><th scope="col">站點</th><th scope="col">前置步驟</th><th scope="col">適用條件</th></tr></thead>
        <tbody>{flow.steps.map(s => (
          <tr key={s.id}>
            <th scope="row">{s.name}</th><td>{stations.get(s.station) ?? s.station}</td>
            <td>{s.requires.map(id => steps.get(id) ?? id).join('、') || '無'}</td><td>{conditionLabel(s.when)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}
