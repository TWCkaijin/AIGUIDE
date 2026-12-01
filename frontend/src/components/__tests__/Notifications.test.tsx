import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { makeApi, renderWithApp, staffSession } from '../../test/render'
import { PatientLayout } from '../PatientLayout'
import { AdminApp } from '../../admin/AdminApp'

const note = { id: 'N1', kind: 'route_changed', text: '今日行程已更新，請確認下一站' }

describe('TC-ADM-09、10 臨時變動通知', () => {
  it('病人可在求助鈕下方讀取通知，關閉後保留求助鈕與頁面內容', async () => {
    const dismissNotification = vi.fn().mockResolvedValue({ ok: true })
    const api = makeApi({ notifications: vi.fn().mockResolvedValue({ notifications: [note] }), dismissNotification })
    renderWithApp(
      <Routes><Route element={<PatientLayout />}><Route path="/chat" element={<p>就醫內容</p>} /></Route></Routes>,
      { route: '/chat', api },
    )
    const help = screen.getByRole('button', { name: '我需要求助' })
    const text = await screen.findByText(note.text)
    expect(text.closest('[role="status"]')).toBeInTheDocument()
    expect(help.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const keyboard = userEvent.setup()
    await keyboard.tab()
    expect(help).toHaveFocus()
    await keyboard.tab()
    expect(screen.getByRole('button', { name: '關閉通知' })).toHaveFocus()
    await keyboard.keyboard('{Enter}')
    await waitFor(() => expect(screen.queryByText(note.text)).not.toBeInTheDocument())
    expect(dismissNotification).toHaveBeenCalledWith(note.id)
    expect(help).toBeEnabled()
    expect(screen.getByText('就醫內容')).toBeInTheDocument()
  })

  it('已開啟頁面的病人也可收到之後才送達的通知', async () => {
    vi.useFakeTimers()
    try {
      const notifications = vi.fn().mockResolvedValueOnce({ notifications: [] })
        .mockResolvedValue({ notifications: [note] })
      renderWithApp(<MemoryPatientPage />, { api: makeApi({ notifications }) })
      await act(async () => {})
      expect(screen.queryByText(note.text)).not.toBeInTheDocument()
      await act(async () => { await vi.advanceTimersToNextTimerAsync() })
      expect(screen.getByText(note.text)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('護理行政的通知紀錄顯示收件者與固定文案', async () => {
    const api = makeApi({ staffNotifications: vi.fn().mockResolvedValue({
      notifications: [{ ...note, patient_name: '測試收件者' }],
    }) })
    renderWithApp(<AdminApp />, { api, session: staffSession('nursing_admin', ['通知紀錄']) })
    expect(await screen.findByText('測試收件者')).toBeInTheDocument()
    expect(screen.getByText(note.text)).toBeInTheDocument()
  })
})

function MemoryPatientPage() {
  return <Routes><Route element={<PatientLayout />}><Route path="/" element={<p>就醫內容</p>} /></Route></Routes>
}
