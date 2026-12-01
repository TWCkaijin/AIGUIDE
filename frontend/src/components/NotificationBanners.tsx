import { useEffect, useRef, useState } from 'react'
import { useApp } from '../AppContext'
import type { PatientNotification } from '../types'
import { Icon } from './Icon'
import { InlineMessage } from './ui'

// 原型沿用即時通報的輪詢間隔；上一個請求完成後才排下一次。
const POLL_MS = 3000

export function NotificationBanners() {
  const { api } = useApp()
  const [notes, setNotes] = useState<PatientNotification[]>([])
  const [loadError, setLoadError] = useState('')
  const [dismissError, setDismissError] = useState('')
  const [closing, setClosing] = useState<string | null>(null)
  const dismissed = useRef(new Set<string>())

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>

    async function load() {
      try {
        const result = await api.notifications()
        if (active) {
          setNotes(result.notifications.filter((note) => !dismissed.current.has(note.id)))
          setLoadError('')
        }
      } catch (e) {
        if (active) setLoadError(e instanceof Error ? e.message : '無法載入通知')
      } finally {
        if (active) timer = setTimeout(load, POLL_MS)
      }
    }

    void load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [api])

  async function dismiss(id: string) {
    setClosing(id)
    setDismissError('')
    try {
      await api.dismissNotification(id)
      dismissed.current.add(id)
      setNotes((items) => items.filter((note) => note.id !== id))
    } catch (e) {
      setDismissError(e instanceof Error ? e.message : '無法關閉通知，請再試一次')
    } finally {
      setClosing(null)
    }
  }

  return (
    <>
      {notes.map((n) => (
        <div role="status" className="inline-msg inline-msg-status patient-notification" key={n.id}>
          <Icon name="bell" size={18} />
          <p>{n.text}</p>
          <button type="button" className="btn-plain" aria-label="關閉通知" disabled={closing !== null}
                  onClick={() => void dismiss(n.id)}>
            關閉
          </button>
        </div>
      ))}
      {(dismissError || loadError) && <InlineMessage tone="error">{dismissError || loadError}</InlineMessage>}
    </>
  )
}
