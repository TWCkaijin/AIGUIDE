import { useState } from 'react'
import { useApp } from '../AppContext'
import { PlanView } from '../components/PlanView'
import { StartSelector } from '../components/StartSelector'
import type { PlanResult } from '../types'

/** 服務台代填今日事務(FR-27、D-033)：只能輸入今日事務，送出後與病人自行輸入相同。 */
export function ProxyInputTab() {
  const { api } = useApp()
  const [mockId, setMockId] = useState('')
  const [text, setText] = useState('')
  const [result, setResult] = useState<PlanResult | null>(null)
  const [error, setError] = useState('')

  async function run(start?: string) {
    setError('')
    try {
      setResult(await api.proxyPlan(`VISIT-${mockId.trim()}`, text.trim(), start))
    } catch (e) {
      setError(`送出失敗：${e instanceof Error ? e.message : '未知錯誤'}`)
    }
  }

  return (
    <section>
      <h2>代填今日事務</h2>
      <label htmlFor="proxy-id">模擬身分</label>
      <input id="proxy-id" value={mockId} onChange={(e) => setMockId(e.target.value)} autoComplete="off" />
      <label htmlFor="proxy-text">今日事務</label>
      <textarea id="proxy-text" value={text} onChange={(e) => setText(e.target.value)} />
      <button
        type="button"
        onClick={() => {
          if (mockId.trim() && text.trim()) run() // 空白不觸發規劃(AC-27.2)
        }}
      >
        代填並規劃
      </button>
      {error && <p role="alert">{error}</p>}
      {result?.patient_name && <p>病人：{result.patient_name}</p>}
      {result?.status === 'needs_start_selection' && (
        <StartSelector label="病人目前所在站點" message={result.message} onConfirm={(n) => run(n)} />
      )}
      {result && <PlanView plan={result} />}
    </section>
  )
}
