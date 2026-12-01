import { useState } from 'react'
import { useApp } from '../AppContext'
import { HelpButton } from '../components/HelpButton'
import { Icon } from '../components/Icon'
import { PlanView } from '../components/PlanView'
import { StartSelector } from '../components/StartSelector'
import { InlineMessage, SkeletonCard } from '../components/ui'
import type { PlanResult } from '../types'

interface UserBubble {
  id: number
  text: string
}

export function ChatPage() {
  const { api, plan, setPlan, staticData, setStationId } = useApp()
  const [text, setText] = useState('')
  const [lastPrompt, setLastPrompt] = useState('')
  const [messages, setMessages] = useState<UserBubble[]>([])
  const [supplement, setSupplement] = useState('')
  const [hint, setHint] = useState('')
  const [supplementHint, setSupplementHint] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action: (vid: string) => Promise<PlanResult>) {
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

  function submitText(start?: string) {
    const query = text.trim() || (start ? lastPrompt : '')
    if (!query) {
      setHint('請先輸入今日事務再送出。')
      return
    }
    setHint('')
    if (!start) {
      setLastPrompt(query)
      setMessages((prev) => [...prev, { id: prev.length + 1, text: query }])
      setText('')
    } else {
      setStationId(staticData?.stations.find((s) => s.node_id === start)?.id ?? null)
    }
    void run((vid) => api.plan(vid, query, start))
  }

  function submitSupplement() {
    const extra = supplement.trim()
    if (!extra) {
      setSupplementHint('請先輸入補充需求再重新規劃。')
      return
    }
    setSupplementHint('')
    setMessages((prev) => [...prev, { id: prev.length + 1, text: `補充：${extra}` }])
    setSupplement('')
    void run((vid) => api.replan(vid, extra))
  }

  return (
    <div className="chat-page">
      <h1 className="large-title">AI 對話</h1>

      <div className="chat-stream">
        {!plan && messages.length === 0 && !busy && (
          <div className="bubble-row bubble-row-ai">
            <div className="bubble bubble-ai">
              您好，請在下方輸入今日的就醫事務，系統會為您規劃下一站與建議路線。
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className="bubble-row bubble-row-user">
            <div className="bubble bubble-user">{m.text}</div>
          </div>
        ))}

        {busy && <SkeletonCard rows={3} label="規劃路線中" />}

        {error && <InlineMessage tone="error">{error}</InlineMessage>}

        {plan?.status === 'needs_start_selection' && (
          <StartSelector label="目前所在站點" message={plan.message} onConfirm={(node) => submitText(node)} />
        )}

        {plan && <PlanView plan={plan} />}

        {plan?.show_help_button && (
          <div role="alert" className="chat-help-callout">
            <p>需要協助嗎？</p>
            <HelpButton />
          </div>
        )}

        {plan && plan.status !== 'needs_start_selection' && (
          <div className="supplement">
            <div>
              <label htmlFor="supplement">補充需求</label>
              <input
                id="supplement"
                value={supplement}
                onChange={(e) => {
                  setSupplement(e.target.value)
                  if (supplementHint) setSupplementHint('')
                }}
                placeholder="例如：想先去洗手間"
              />
            </div>
            <div>
              <button type="button" className="btn-tinted" disabled={busy} onClick={submitSupplement}>
                補充並重新規劃
              </button>
              {supplementHint && (
                <p role="status" className="composer-hint">
                  {supplementHint}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="chat-composer">
        <label htmlFor="today" className="composer-label">
          今日事務
        </label>
        <div className="composer-row">
          <textarea
            id="today"
            className="composer-input"
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (hint) setHint('')
            }}
            placeholder="例如：看診後想抽血"
          />
          <button
            type="button"
            className="composer-send-btn btn-filled"
            aria-label="送出"
            title="送出"
            disabled={busy}
            onClick={() => submitText()}
          >
            <Icon name="arrowUp" size={20} />
          </button>
        </div>
        {hint && (
          <p role="status" className="composer-hint">
            {hint}
          </p>
        )}
      </div>
    </div>
  )
}
