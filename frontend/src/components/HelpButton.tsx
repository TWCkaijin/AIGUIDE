import { useState } from 'react'
import { useApp } from '../AppContext'

/** 我需要求助(FR-23)：固定放在病人端側邊欄。 */
export function HelpButton() {
  const { api } = useApp()
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle')

  async function press() {
    try {
      await api.help()
      setState('sent')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="help">
      <button type="button" className="help-button" onClick={press}>
        我需要求助
      </button>
      {state === 'sent' && <p role="status">已通報護理站與服務台，請在原地稍候，會有人前往協助。</p>}
      {state === 'error' && <p role="alert">通報失敗，請直接前往服務台求助。</p>}
    </div>
  )
}
