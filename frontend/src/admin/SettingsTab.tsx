import { useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { InlineMessage, Modal } from '../components/ui'
import type { DemoExample } from '../types'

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
  const [tone, setTone] = useState<'success' | 'status'>('success')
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
      setTone('status')
      setMessage(`送簽失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">模型設定</h2>
      </div>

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
    </section>
  )
}
