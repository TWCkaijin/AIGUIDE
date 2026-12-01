import { useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { InlineMessage, Modal } from '../components/ui'
import type { DemoExample } from '../types'

/** 模型設定(FR-24)：「使用範例」只放在檢查者模式欄位旁(D-038)。 */
export function SettingsTab() {
  const { api } = useApp()
  const [mode, setMode] = useState('')
  const [retry, setRetry] = useState('')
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
            type="number"
            min={0}
            max={3}
            value={retry}
            onChange={(e) => setRetry(e.target.value)}
            placeholder="0 至 3（留空不修改）"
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
