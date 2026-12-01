import { useState } from 'react'
import { useApp } from '../AppContext'
import { PlanView } from '../components/PlanView'
import { StartSelector } from '../components/StartSelector'
import { InlineMessage, SkeletonCard } from '../components/ui'
import type { PlanResult } from '../types'

/** 服務台代填今日事務(FR-27、D-033)：只能輸入今日事務，送出後與病人自行輸入相同。 */
export function ProxyInputTab() {
  const { api } = useApp()
  const [mockId, setMockId] = useState('')
  const [text, setText] = useState('')
  const [result, setResult] = useState<PlanResult | null>(null)
  const [hint, setHint] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(start?: string) {
    setBusy(true)
    setError('')
    setHint('')
    try {
      setResult(await api.proxyPlan(`VISIT-${mockId.trim()}`, text.trim(), start))
    } catch (e) {
      setError(`送出失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <div className="admin-page-head">
        <h2 className="admin-page-title">代填今日事務</h2>
      </div>

      <div className="form-group">
        <div className="form-row">
          <label htmlFor="proxy-id">模擬身分</label>
          <input
            id="proxy-id"
            className="form-control-medium"
            value={mockId}
            onChange={(e) => {
              setMockId(e.target.value)
              if (hint) setHint('')
            }}
            placeholder="例如：MOCK-ABC123"
            autoComplete="off"
          />
        </div>
        <div className="form-row form-row-top">
          <label htmlFor="proxy-text">今日事務</label>
          <textarea
            id="proxy-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (hint) setHint('')
            }}
            placeholder="例如：看診後領藥"
          />
        </div>
        <div className="admin-actions">
          <button
            type="button"
            className="btn-filled btn-shimmer"
            disabled={busy}
            onClick={() => {
              if (!mockId.trim() || !text.trim()) {
                setHint('請先輸入模擬身分與今日事務。')
                return // 空白不觸發規劃(AC-27.2)
              }
              void run()
            }}
          >
            {busy ? '規劃中…' : '代填並規劃'}
          </button>
        </div>
      </div>

      {hint && <InlineMessage tone="status">{hint}</InlineMessage>}
      {error && <InlineMessage tone="error">{error}</InlineMessage>}
      {busy && (
        <div style={{ marginTop: '1rem' }}>
          <SkeletonCard rows={3} label="正在規劃病人路線" />
        </div>
      )}
      {result?.patient_name && <InlineMessage tone="success">病人：{result.patient_name}</InlineMessage>}
      {result?.status === 'need_clarification' && (
        <div role="status" className="bubble bubble-ai">
          <span className="badge">AI 說明</span>
          <p>{result.message}</p>
        </div>
      )}
      {result?.status === 'needs_start_selection' && (
        <StartSelector label="病人目前所在站點" message={result.message} onConfirm={(n) => void run(n)} />
      )}
      {result && <PlanView plan={result} />}
    </section>
  )
}
