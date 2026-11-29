import { useState } from 'react'
import { useApp } from '../AppContext'
import { HelpButton } from '../components/HelpButton'
import { PlanView } from '../components/PlanView'
import { StartSelector } from '../components/StartSelector'

export function ChatPage() {
  const { api, plan, setPlan, staticData, setStationId } = useApp()
  const [text, setText] = useState('')
  const [supplement, setSupplement] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action: (vid: string) => Promise<import('../types').PlanResult>) {
    setBusy(true)
    setError('')
    try {
      const { visit_id } = await api.createVisit()
      setPlan(await action(visit_id))
    } catch (e) {
      setError(e instanceof Error ? e.message : '送出失敗')
    } finally {
      setBusy(false)
    }
  }

  const planText = (start?: string) => () => {
    if (start) setStationId(staticData?.stations.find((s) => s.node_id === start)?.id ?? null)
    return run((vid) => api.plan(vid, text.trim(), start))
  }

  return (
    <div>
      <h1>AI 對話</h1>
      <label htmlFor="today">今日事務</label>
      <textarea id="today" value={text} onChange={(e) => setText(e.target.value)} placeholder="例如：看診後想抽血" />
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (text.trim()) planText()() // 空白或只有空格視為沒有輸入，不送出(D-032)
        }}
      >
        送出
      </button>
      {error && <p role="alert">{error}</p>}

      {plan?.status === 'needs_start_selection' && (
        <StartSelector label="目前所在站點" message={plan.message} onConfirm={(node) => planText(node)()} />
      )}
      {plan && <PlanView plan={plan} />}
      {plan?.show_help_button && (
        <div role="alert">
          <p>需要協助嗎？</p>
          <HelpButton />
        </div>
      )}

      {plan && plan.status !== 'needs_start_selection' && (
        <div className="supplement">
          <label htmlFor="supplement">補充需求</label>
          <input id="supplement" value={supplement} onChange={(e) => setSupplement(e.target.value)} />
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (supplement.trim()) run((vid) => api.replan(vid, supplement.trim()))
            }}
          >
            補充並重新規劃
          </button>
        </div>
      )}
    </div>
  )
}
