import { useState } from 'react'
import { useApp } from '../AppContext'
import type { DemoExample } from '../types'

/** 模型設定(FR-24)：「使用範例」只放在檢查者模式欄位旁(D-038)。 */
export function SettingsTab() {
  const { api } = useApp()
  const [mode, setMode] = useState('')
  const [retry, setRetry] = useState('')
  const [examples, setExamples] = useState<DemoExample[] | null>(null)
  const [exampleLabel, setExampleLabel] = useState('')
  const [message, setMessage] = useState('')

  async function showExamples() {
    try {
      setExamples((await api.demoExamples()).examples)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '載入範例失敗')
    }
  }

  async function submit() {
    const changes: Record<string, unknown> = {}
    if (mode) changes.checker_mode = mode
    if (retry !== '') changes.retry_limit = Number(retry)
    if (Object.keys(changes).length === 0) return setMessage('沒有要送簽的修改')
    try {
      const r = await api.submitSettings(changes)
      setMessage(`已送簽，申請編號 ${r.request_id}，需由另一位護理行政人員簽核後才會套用。`)
    } catch (e) {
      setMessage(`送簽失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    }
  }

  return (
    <section>
      <h2>模型設定</h2>
      <div className="field">
        <label htmlFor="checker-mode">檢查者模式</label>
        <select
          id="checker-mode"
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
        <button type="button" onClick={showExamples}>
          使用範例
        </button>
        {exampleLabel && <span data-testid="example-label">{exampleLabel}</span>}
      </div>
      {examples && (
        <ul aria-label="範例清單">
          {examples.map((ex) => (
            <li key={ex.id}>
              <button
                type="button"
                onClick={() => {
                  setMode(ex.value)
                  setExampleLabel(ex.label)
                  setExamples(null)
                }}
              >
                {ex.title}
              </button>
              <small>{ex.description}</small>
            </li>
          ))}
        </ul>
      )}
      <div className="field">
        <label htmlFor="retry-limit">重試上限</label>
        <input id="retry-limit" type="number" min={0} max={3} value={retry} onChange={(e) => setRetry(e.target.value)} />
      </div>
      <button type="button" onClick={submit}>
        送簽
      </button>
      {message && <p role="status">{message}</p>}
    </section>
  )
}
