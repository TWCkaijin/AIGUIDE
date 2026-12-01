import { useEffect, useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { InlineMessage, Modal, SkeletonCard } from '../components/ui'
import type { DemoExample, EffectiveSettings } from '../types'
import { FlowTable, SettingsSummary, ToolSettings } from './SettingsDetails'

// D-056：可選模型(白名單，與後端 MODEL_CHOICES 一致)
const MODELS: [string, string][] = [
  ['claude-haiku-5-5', 'Haiku 5.5（預設，最快）'],
  ['claude-sonnet-5-5', 'Sonnet 5.5'],
  ['claude-opus-5-5', 'Opus 5.5'],
  ['claude-fable-5-2', 'Fable 5.2'],
]

/** 模型設定(FR-24)：「使用範例」只放在檢查者模式欄位旁(D-038)。 */
export function SettingsTab() {
  const { api } = useApp()
  const [data, setData] = useState<EffectiveSettings | null>(null)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    api.settings().then(result => {
      if (active) setData(result)
    }).catch(e => {
      if (active) setLoadError(e instanceof Error ? e.message : '載入設定失敗')
    })
    return () => { active = false }
  }, [api, attempt])
  return (
    <section>
      <div className="admin-page-head"><h2 className="admin-page-title">模型設定</h2></div>
      {loadError && <><InlineMessage tone="error">{loadError}</InlineMessage>
        <button className="btn-tinted" onClick={() => { setLoadError(''); setAttempt(n => n + 1) }}>重新載入</button></>}
      {!data && !loadError && <SkeletonCard label="載入目前生效設定中" />}
      {data && <SettingsEditor data={data} />}
    </section>
  )
}

function SettingsEditor({ data }: { data: EffectiveSettings }) {
  const { api, staticData } = useApp()
  const current = data.settings
  const [prompts, setPrompts] = useState(current.prompts)
  const [tools, setTools] = useState(current.tools)
  const initialFlow = JSON.stringify(current.flow ?? { steps: [] }, null, 2)
  const [flowText, setFlowText] = useState(initialFlow)
  const [mode, setMode] = useState('')
  const [retry, setRetry] = useState('')
  const [model, setModel] = useState('')
  const [effort, setEffort] = useState('')
  const [timeout, setTimeoutSec] = useState('')
  const [maxTokens, setMaxTokens] = useState('')
  const [waitCap, setWaitCap] = useState('')
  const [examples, setExamples] = useState<DemoExample[] | null>(null)
  const [exampleLabel, setExampleLabel] = useState('')
  const [message, setMessage] = useState('')
  const [tone, setTone] = useState<'success' | 'status' | 'error'>('success')
  const [busy, setBusy] = useState(false)

  async function showExamples() {
    try {
      setExamples((await api.demoExamples()).examples)
    } catch (e) {
      setTone('status')
      setMessage(e instanceof Error ? e.message : '載入範例失敗')
    }
  }

  async function submit() {
    const changes: Record<string, unknown> = {}
    if (Object.values(prompts).some(text => !text.trim())) {
      setTone('error')
      return setMessage('提示詞不可為空，請填寫後再送簽。')
    }
    const changedPrompts = Object.fromEntries(Object.entries(prompts).filter(
      ([key, value]) => current.prompts[key as keyof typeof prompts] !== value))
    const changedTools = Object.fromEntries(Object.entries(tools).filter(([key, value]) => current.tools[key] !== value))
    if (Object.keys(changedPrompts).length) changes.prompts = changedPrompts
    if (Object.keys(changedTools).length) changes.tools = changedTools
    if (flowText !== initialFlow) {
      try {
        const flow = parseFlow(flowText)
        if (JSON.stringify(current.flow) !== JSON.stringify(flow)) changes.flow = flow
      } catch (e) {
        setTone('error')
        return setMessage(e instanceof Error ? e.message : '請檢查流程依賴表。')
      }
    }
    if (mode) changes.checker_mode = mode
    if (retry !== '') changes.retry_limit = Number(retry)
    if (model) changes.model = model
    if (effort) changes.effort = effort
    if (timeout !== '') changes.call_timeout_seconds = Number(timeout)
    if (maxTokens !== '') changes.max_tokens = Number(maxTokens)
    if (waitCap !== '') changes.total_wait_cap_seconds = Number(waitCap)
    if (Object.keys(changes).length === 0) {
      setTone('status')
      return setMessage('沒有要送簽的修改')
    }
    setBusy(true)
    try {
      const r = await api.submitSettings(changes)
      setTone('success')
      setMessage(`已送簽，申請編號 ${r.request_id}，需由另一位護理行政人員簽核後才會套用。`)
    } catch (e) {
      setTone('error')
      setMessage(`送簽失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <SettingsSummary data={data} />

      <div className="form-group">
        <div className="form-row field">
          <label htmlFor="checker-mode">檢查者模式</label>
          <div className="field-inline-bar">
            <select
              id="checker-mode"
              className="form-control-medium"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value)
                setExampleLabel('')
              }}
            >
              <option value="">不修改</option>
              <option value="rules">只用規則程式</option>
              <option value="agent">只用專用 Agent</option>
              <option value="both">兩者都用</option>
            </select>
            <button type="button" className="btn-tinted" onClick={showExamples}>
              使用範例
            </button>
            {exampleLabel && (
              <span data-testid="example-label" className="pill pill-accent">
                {exampleLabel}
              </span>
            )}
          </div>
        </div>

        <div className="form-row field">
          <label htmlFor="retry-limit">重試上限</label>
          <input
            id="retry-limit"
            className="form-control-short"
            type="number"
            min={0}
            max={3}
            value={retry}
            onChange={(e) => setRetry(e.target.value)}
            placeholder="0 至 3（留空不修改）"
          />
        </div>

        <div className="form-row field">
          <label htmlFor="model-id">模型代號</label>
          <select id="model-id" className="form-control-medium" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">不修改</option>
            {MODELS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row field">
          <label htmlFor="effort">思考等級</label>
          <select id="effort" className="form-control-status" value={effort} onChange={(e) => setEffort(e.target.value)}>
            <option value="">不修改</option>
            <option value="auto">自動（不指定）</option>
            <option value="low">低</option>
            <option value="medium">中</option>
            <option value="high">高</option>
          </select>
        </div>

        <div className="form-row field">
          <label htmlFor="call-timeout">單次呼叫逾時（秒）</label>
          <input
            id="call-timeout"
            className="form-control-short"
            type="number"
            min={1}
            value={timeout}
            onChange={(e) => setTimeoutSec(e.target.value)}
            placeholder="正整數（留空不修改）"
          />
        </div>

        <div className="form-row field">
          <label htmlFor="max-tokens">輸出長度上限（tokens）</label>
          <input
            id="max-tokens"
            className="form-control-short"
            type="number"
            min={1}
            value={maxTokens}
            onChange={(e) => setMaxTokens(e.target.value)}
            placeholder="正整數（留空不修改）"
          />
        </div>

        <div className="form-row field">
          <label htmlFor="wait-cap">總等待上限（秒）</label>
          <input
            id="wait-cap"
            className="form-control-short"
            type="number"
            min={1}
            value={waitCap}
            onChange={(e) => setWaitCap(e.target.value)}
            placeholder="正整數（留空不修改）"
          />
        </div>

        {(['planner', 'checker'] as const).map(name => (
          <div key={name} className="form-row form-row-top field">
            <label htmlFor={`prompt-${name}`}>{name === 'planner' ? '規劃者提示詞' : '檢查者提示詞'}</label>
            <textarea id={`prompt-${name}`} rows={5} value={prompts[name]}
              onChange={e => setPrompts({ ...prompts, [name]: e.target.value })} />
          </div>
        ))}
        <ToolSettings tools={tools} protectedTools={data.protected}
          onChange={(name, enabled) => setTools({ ...tools, [name]: enabled })} />
        <div className="grouped-pad">
          <h3 className="headline">生效中的流程依賴表</h3>
          <FlowTable flow={current.flow} staticData={staticData} />
        </div>
        <div className="form-row form-row-top field">
          <label htmlFor="flow-json">編輯流程依賴表（JSON）</label>
          <textarea id="flow-json" rows={8} spellCheck={false} value={flowText}
            onChange={e => setFlowText(e.target.value)} />
        </div>
        <div className="admin-actions">
          <button type="button" className="btn-filled btn-shimmer" disabled={busy} onClick={submit}>
            {busy ? '送簽中…' : '送簽'}
          </button>
        </div>
      </div>

      {message && <InlineMessage tone={tone}>{message}</InlineMessage>}

      <Modal open={examples !== null} title="選擇檢查者模式範例" variant="dialog" onClose={() => setExamples(null)}>
        {examples && (
          <ul aria-label="範例清單" className="example-list">
            {examples.map((ex) => (
              <li key={ex.id} className="example-item">
                <button
                  type="button"
                  className="btn-tinted example-item-btn"
                  onClick={() => {
                    setMode(ex.value)
                    setExampleLabel(ex.label)
                    setExamples(null)
                  }}
                >
                  <span>{ex.title}</span>
                  <Icon name="chevronRight" size={16} />
                </button>
                <small className="example-item-desc">{ex.description}</small>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  )
}

type Flow = NonNullable<EffectiveSettings['settings']['flow']>

/** 送簽前檢查可在編輯區辨識的結構；由後端依當時的生效版本核對站點及檢查項目。 */
function parseFlow(input: string): Flow {
  let flow
  try {
    flow = JSON.parse(input)
  } catch {
    throw new Error('流程依賴表的 JSON 格式有誤，請檢查括號、引號與逗號。')
  }
  if (!Array.isArray(flow?.steps)) throw new Error('流程依賴表必須包含 steps 陣列。')
  const ids = new Set<string>()
  for (const step of flow.steps) {
    if (!step || !['id', 'name', 'station', 'when'].every(key => typeof step[key] === 'string' && step[key].trim())
      || !Array.isArray(step.requires) || !step.requires.every((dep: unknown) => typeof dep === 'string')) {
      throw new Error('流程依賴表的步驟需填寫 id、name、station、when 及 requires 陣列。')
    }
    if (ids.has(step.id)) throw new Error(`流程依賴表有重複的步驟識別碼：${step.id}`)
    ids.add(step.id)
  }
  for (const step of flow.steps as Flow['steps']) {
    if (step.requires.some(id => !ids.has(id))) throw new Error(`流程依賴表步驟 ${step.id} 有不存在的前置步驟。`)
  }
  return flow
}
