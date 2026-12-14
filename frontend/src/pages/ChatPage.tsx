import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useApp } from '../AppContext'
import { HelpButton } from '../components/HelpButton'
import { Icon } from '../components/Icon'
import { PlanSide, PlanView } from '../components/PlanView'
import { StartSelector } from '../components/StartSelector'
import { loadChat, saveChat } from '../chatHistory'
import { pickPlaceholder } from '../placeholders'
import { useMediaQuery } from '../useMediaQuery'
import { useFitToViewport } from '../useFitToViewport'
import { InlineMessage, OrbitLoader } from '../components/ui'
import type { PlanResult } from '../types'

interface Bubble {
  id: number
  role: 'user' | 'note'
  text: string
  afterPlan?: boolean // 規則回覆與其提問顯示在規劃卡片下方，不用捲回上面找
  suggestions?: string[]
  aiQuestion?: boolean
  confirm?: boolean // D-082：抵達提示(舊紀錄可能有)；完成只用卡片上的「我已抵達，完成這一站」
  help?: boolean // D-072：身體不適，顯示「我需要求助」
  route?: { ids: string[]; distance: number } // D-073：直接前往某地點的路線
}

// 這些回覆顯示為對話訊息，保留目前的規劃卡片。
const SIDE_STATUSES = ['queue_answer', 'arrival_confirm', 'need_intent', 'need_clarification', 'need_help', 'direct_route']

// D-049：介面示範用範例問題(不含病人個資、診斷、醫囑代碼)
const EXAMPLE_PROMPTS = [
  '我剛到醫院，請帶我去下一站',
  '我今天要看診，下一步要去哪裡',
  '我今天要做自費健康檢查',
  '我要打流感疫苗',
  '我要開診斷證明',
  '我來領慢性病連續處方箋',
] as const

export function ChatPage() {
  const { api, plan, setPlan, staticData, setStationId, session } = useApp()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [lastPrompt, setLastPrompt] = useState('')
  const uid = session?.uid
  const [messages, setMessages] = useState<Bubble[]>(() => loadChat<Bubble>(uid)) // D-080：重新整理後還原
  useEffect(() => saveChat(uid, messages), [uid, messages])
  const [placeholder, setPlaceholder] = useState(() => pickPlaceholder())
  const [hint, setHint] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [nudgeArrival, setNudgeArrival] = useState(false) // D-082：抵達提示後提醒完成按鈕
  const sideRef = useFitToViewport<HTMLElement>() // D-085
  const wide = useMediaQuery('(min-width: 1024px)') // D-078：桌面改右側懸浮側欄

  async function run(action: (vid: string) => Promise<PlanResult>) {
    setBusy(true)
    setError('')
    try {
      const { visit_id } = await api.createVisit()
      const result = await action(visit_id)
      if (result.status === 'arrival_confirm') setNudgeArrival(true)
      if (SIDE_STATUSES.includes(result.status)) {
        setMessages((prev) => [
          ...prev.map((m, i) => (i === prev.length - 1 && m.role === 'user' ? { ...m, afterPlan: true } : m)),
          {
            id: prev.length + 1, role: 'note', text: result.message ?? '', afterPlan: true,
            confirm: result.status === 'arrival_confirm', aiQuestion: result.status === 'need_clarification',
            help: result.status === 'need_help',
            route: result.status === 'direct_route' && result.route_node_ids?.length
              ? { ids: result.route_node_ids, distance: result.distance_m ?? 0 } : undefined,
            suggestions: ['need_intent', 'need_clarification'].includes(result.status) ? result.suggestions ?? [] : undefined,
          },
        ])
      } else {
        setMessages((prev) => prev.map((m) => (m.afterPlan ? { ...m, afterPlan: false } : m)))
        setNudgeArrival(false)
        setPlan(result)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '送出失敗')
    } finally {
      setBusy(false)
    }
  }

  function submitQuery(rawQuery: string) {
    const query = rawQuery.trim()
    if (!query) {
      setHint('請先輸入今日事務再送出。')
      return
    }
    setHint('')
    setLastPrompt(query)
    setMessages((prev) => [...prev, { id: prev.length + 1, role: 'user', text: query }])
    setText('')
    setPlaceholder(pickPlaceholder())
    void run((vid) => api.plan(vid, query))
  }

  function submitText(start?: string) {
    if (!start) {
      submitQuery(text)
      return
    }
    const query = text.trim() || lastPrompt
    if (!query) {
      setHint('請先輸入今日事務再送出。')
      return
    }
    setHint('')
    setStationId(staticData?.stations.find((s) => s.node_id === start)?.id ?? null)
    void run((vid) => api.plan(vid, query, start))
  }

  function renderBubble(m: Bubble) {
    return (
      m.role === 'user' ? (
            <div key={m.id} className="bubble-row bubble-row-user bubble-enter">
              <div className="bubble bubble-user">{m.text}</div>
            </div>
          ) : (
            <div key={m.id} className="bubble-row bubble-row-ai bubble-enter">
              <div className="bubble bubble-ai">
                <div role="status">
                  {m.aiQuestion && <span className="badge">AI 說明</span>}
                  <p>{m.text}</p>
                </div>
                {m.help && <HelpButton />}
                {m.route && (
                  <div className="direct-route">
                    <ol aria-label="前往路線" className="route-timeline">
                      {m.route.ids.map((id, i) => {
                        const isEnd = i === m.route!.ids.length - 1
                        return (
                          <li key={`${id}-${i}`} className="route-step">
                            <span className={`route-dot ${isEnd ? 'route-dot-end' : i === 0 ? 'route-dot-start' : ''}`} aria-hidden="true">
                              {isEnd && <Icon name="mapPin" size={12} />}
                            </span>
                            <div className="route-step-content">
                              <span className="route-step-name">{staticData?.nodes.find((n) => n.id === id)?.name ?? id}</span>
                            </div>
                          </li>
                        )
                      })}
                    </ol>
                    {m.route.distance > 0 && <p className="direct-route-distance">約 {m.route.distance} 公尺</p>}
                  </div>
                )}
                {m.suggestions && (
                  <div className="intent-suggestions" role="group" aria-label="建議意圖">
                    {m.suggestions.map((sg) => (
                      <button key={sg} type="button" className="btn-tinted" disabled={busy} onClick={() => submitQuery(sg)}>
                        {sg}
                      </button>
                    ))}
                    <button type="button" className="btn-tinted" disabled={busy} onClick={() => inputRef.current?.focus()}>
                      其他（請自行輸入）
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
    )
  }

  // D-075：開啟新行程；先確認，伺服器封存舊狀態後清空畫面
  async function startNew() {
    if (!window.confirm('開啟新行程會清除目前的對話與今日行程，確定嗎？')) return
    setBusy(true)
    setError('')
    try {
      const { visit_id } = await api.createVisit()
      await api.resetVisit(visit_id)
      setMessages([])
      setNudgeArrival(false)
      setPlan(null)
      setStationId(null)
      setText('')
      setLastPrompt('')
      setHint('')
    } catch (e) {
      setError(e instanceof Error ? e.message : '開啟新行程失敗')
    } finally {
      setBusy(false)
    }
  }

  // D-081、D-082：模擬走到終點，顯示一句提示並提醒完成按鈕(同一段只出現一次)
  const nextName = plan?.status === 'published' ? plan.next_station?.name : undefined
  const onArrive = useCallback(() => {
    if (!nextName) return
    const text = `已模擬走到${nextName}。辦完後請按「我已抵達，完成這一站」。`
    setNudgeArrival(true)
    setMessages((prev) =>
      prev.some((m) => m.text === text && m.afterPlan)
        ? prev
        : [...prev, { id: prev.length + 1, role: 'note', text, confirm: true, afterPlan: true }],
    )
  }, [nextName])

  function submitComplete() {
    void run((vid) => api.complete(vid))
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // D-059：Enter 送出；Shift+Enter 換行；輸入法組字中(選字)的 Enter 不送出
    if (e.key !== 'Enter' || e.shiftKey) return
    if (e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    submitText()
  }

  const isPublished = plan?.status === 'published' && Boolean(plan.next_station)
  const sidePanel = wide && plan && isPublished

  return (
    <div className={`chat-page${sidePanel ? ' chat-page-has-side' : ''}`} data-has-plan={isPublished ? 'true' : 'false'}>
      <div className="chat-title-row">
        <h1 className="large-title">AI 對話</h1>
        <button type="button" className="btn-tinted new-itinerary-btn" disabled={busy} onClick={startNew}>
          <Icon name="compose" size={16} />
          <span>開啟新行程</span>
        </button>
      </div>

      <div className="chat-stream">
        {!plan && messages.length === 0 && !busy && (
          <section className="chat-welcome" aria-label="歡迎與範例問題">
            <div className="chat-welcome-hero">
              <div className="chat-welcome-emblem" aria-hidden="true">
                <Icon name="sparkle" size={26} />
              </div>
              <h2 className="chat-welcome-title">今天想去哪裡？</h2>
              <p className="chat-welcome-desc">
                告訴我今日的就醫事務，或直接點選下方範例，立即為您規劃下一站與建議路線。
              </p>
            </div>

            <div className="prompt-section">
              <p className="prompt-section-label" aria-hidden="true">
                常見就醫情境
              </p>
              <ul aria-label="範例問題" className="prompt-grid">
                {EXAMPLE_PROMPTS.map((prompt, idx) => (
                  <li key={prompt} className="prompt-item" style={{ '--stagger-i': idx } as CSSProperties}>
                    <button
                      type="button"
                      className="prompt-card"
                      disabled={busy}
                      onClick={() => submitQuery(prompt)}
                    >
                      <span className="prompt-card-icon" aria-hidden="true">
                        <Icon name="sparkle" size={16} />
                      </span>
                      <span className="prompt-card-text">{prompt}</span>
                      <span className="prompt-card-arrow" aria-hidden="true">
                        <Icon name="arrowRight" size={15} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {messages.filter((m) => !m.afterPlan).map(renderBubble)}

        {busy && (
          <div className="bubble-row bubble-row-ai bubble-enter">
            <div className="ai-thinking-card">
              <OrbitLoader label="規劃路線中" caption="正在為您規劃下一站與建議路線" />
            </div>
          </div>
        )}

        {error && <InlineMessage tone="error">{error}</InlineMessage>}

        {plan?.status === 'needs_start_selection' && (
          <StartSelector label="目前所在站點" message={plan.message} onConfirm={(node) => submitText(node)} />
        )}

        {plan && plan.status !== 'all_done' && (
          <PlanView
            plan={plan}
            showMap
            sideOutside={Boolean(sidePanel)}
            onArrive={onArrive}
            arrivalAction={
              plan.status === 'published' ? (
                <div className="arrival-bar stagger-card">
                  <button
                    type="button"
                    className={`btn-filled btn-shimmer arrival-btn${nudgeArrival ? ' arrival-attention' : ''}`}
                    disabled={busy}
                    onClick={submitComplete}
                  >
                    <Icon name="mapPin" size={16} />
                    <span>我已抵達，完成這一站</span>
                  </button>
                </div>
              ) : undefined
            }
          />
        )}

        {plan?.status === 'all_done' && (
          <InlineMessage tone="success">{plan.message ?? '今日行程已全部完成'}</InlineMessage>
        )}

        {plan?.show_help_button && (
          <div role="alert" className="chat-help-callout">
            <p>需要協助嗎？</p>
            <HelpButton />
          </div>
        )}

        {messages.filter((m) => m.afterPlan).map(renderBubble)}
      </div>

      {sidePanel && (
        <aside ref={sideRef} className="chat-side" aria-label="路線地圖與時間資訊">
          <PlanSide plan={plan} showMap className="chat-side-inner" onArrive={onArrive} tiles />
        </aside>
      )}

      <div className="chat-composer">
        <label htmlFor="today" className="composer-label sr-only">
          今日事務
        </label>
        <div className="composer-pill">
          <textarea
            id="today"
            ref={inputRef}
            className="composer-input"
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (hint) setHint('')
            }}
            placeholder={placeholder}
            onKeyDown={onKeyDown}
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
