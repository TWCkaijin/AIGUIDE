import { useState } from 'react'
import { useApp } from '../AppContext'
import type { Landmark } from '../types'

/** 我需要求助(FR-23)：固定在病人端頂部求助列，一次點擊直接通報(ui-design.md Q2)。 */
export function HelpButton() {
  const { api, stationId, staticData } = useApp()
  const [state, setState] = useState<'idle' | 'sent' | 'error'>('idle')
  const [landmark, setLandmark] = useState<Landmark | null>(null)

  async function press() {
    try {
      const res = await api.help(stationId ? { kind: 'station', station_id: stationId } : undefined)
      setLandmark(res.landmark ?? null)
      setState('sent')
    } catch {
      setState('error')
    }
  }

  const name = (id: string) => staticData?.nodes.find((n) => n.id === id)?.name ?? id
  return (
    <div className="help">
      <button type="button" className="help-button" onClick={press}>
        我需要求助
      </button>
      {state === 'sent' && (
        <div role="status">
          <p>已通報護理站與服務台，會有人前往協助。</p>
          {landmark ? (
            <>
              <p>請前往附近的顯眼地標：{landmark.name}</p>
              <ol aria-label="前往地標的路線">
                {landmark.route_node_ids.map((id, i) => (
                  <li key={`${id}-${i}`}>{name(id)}</li>
                ))}
              </ol>
            </>
          ) : (
            <p>請在原地稍候。</p>
          )}
        </div>
      )}
      {state === 'error' && <p role="alert">通報失敗，請直接前往服務台求助。</p>}
    </div>
  )
}
