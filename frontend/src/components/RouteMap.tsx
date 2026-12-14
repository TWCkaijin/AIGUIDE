// D-077、D-081：下一站的路線地圖。一次顯示一個樓層，左右切換；模擬走動時地圖跟著模擬位置換樓層。
// 模擬位置只在畫面上，不送到伺服器(D-081 第 5 點)。
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../AppContext'
import { FloorPlan } from './FloorPlan'
import { Icon } from './Icon'

export const WALK_STEP_MS = 3000 // D-081：每 3 秒走到下一個地點(示意)

export function RouteMap({ ids, onArrive }: { ids: string[]; onArrive?: () => void }) {
  const { staticData } = useApp()
  const [pos, setPos] = useState(0) // 模擬位置：路線第幾個地點
  const [running, setRunning] = useState(false)
  const [started, setStarted] = useState(false)
  const [follow, setFollow] = useState(true)
  const [manualFloor, setManualFloor] = useState<string | null>(null)

  const last = ids.length - 1
  const done = started && pos >= last && !running

  useEffect(() => {
    if (!running) return
    const t = window.setTimeout(() => {
      const next = Math.min(pos + 1, last)
      setPos(next)
      if (next >= last) {
        setRunning(false)
        onArrive?.() // D-081 第 4 點：到終點跳出抵達確認
      }
    }, WALK_STEP_MS)
    return () => window.clearTimeout(t)
  }, [running, pos, last, onArrive])

  if (!staticData) return null
  const floorOf = (id: string) => staticData.nodes.find((n) => n.id === id)?.floor
  const nodeName = (id: string) => staticData.nodes.find((n) => n.id === id)?.name ?? id
  const floorName = (fid: string) => staticData.floors.find((f) => f.id === fid)?.name ?? fid
  const floorIds: string[] = []
  for (const id of ids) {
    const f = floorOf(id)
    if (f && !floorIds.includes(f)) floorIds.push(f)
  }
  if (floorIds.length === 0) return null

  const here = ids[Math.min(pos, last)]
  const followFloor = floorOf(here) ?? floorIds[0]
  const shown = follow || !manualFloor ? followFloor : manualFloor
  const idx = Math.max(0, floorIds.indexOf(shown))

  function goFloor(i: number) {
    setManualFloor(floorIds[i])
    setFollow(false)
  }
  function start() {
    setPos(0)
    setFollow(true)
    setStarted(true)
    setRunning(true)
  }

  return (
    <section className="plan-route-map" aria-label="路線地圖">
      <p className="plan-side-title" aria-hidden="true">路線地圖</p>
      <figure className="floor-card floor-plan-card">
        <figcaption className="floor-plan-caption">
          <span>{floorName(floorIds[idx])}平面圖</span>
          <span className="pill pill-neutral">示意圖，非實際比例</span>
        </figcaption>
        <FloorPlan
          data={staticData}
          floorId={floorIds[idx]}
          currentNodeId={here}
          destNodeId={ids[last]}
          routeNodeIds={ids}
        />
        {/* D-081：模擬走動與開啟地圖按鈕縮小，放在地圖卡片右下角 */}
        <div className="route-map-walk">
          {started && (
            <p className="route-map-status" aria-live="polite">模擬位置：{nodeName(here)}</p>
          )}
          <div className="route-map-walk-btns">
            {running ? (
              <button type="button" className="btn-tinted route-map-btn" onClick={() => setRunning(false)}>暫停</button>
            ) : done ? (
              <button type="button" className="btn-tinted route-map-btn" onClick={start}>重新開始</button>
            ) : started ? (
              <button type="button" className="btn-tinted route-map-btn" onClick={() => setRunning(true)}>繼續</button>
            ) : (
              <button type="button" className="btn-filled route-map-btn" onClick={start}>
                <Icon name="navigation" size={14} />
                <span>開始模擬走動</span>
              </button>
            )}
            {!follow && (
              <button type="button" className="btn-tinted route-map-btn" onClick={() => setFollow(true)}>
                <Icon name="mapPin" size={14} />
                <span>回到我的位置</span>
              </button>
            )}
            <Link to="/map" className="btn-tinted route-map-btn">
              <Icon name="map" size={14} />
              <span>在醫院地圖開啟</span>
            </Link>
          </div>
        </div>
      </figure>

      {floorIds.length > 1 && (
        <div className="route-map-floor-switch" role="group" aria-label="樓層切換">
          <button type="button" className="btn-tinted route-map-icon-btn" aria-label="上一層" title="上一層"
            disabled={idx === 0} onClick={() => goFloor(idx - 1)}>
            <Icon name="chevronLeft" size={18} />
          </button>
          <span className="route-map-floor-label">
            {floorName(floorIds[idx])}（{idx + 1}／{floorIds.length}）
          </span>
          <button type="button" className="btn-tinted route-map-icon-btn" aria-label="下一層" title="下一層"
            disabled={idx === floorIds.length - 1} onClick={() => goFloor(idx + 1)}>
            <Icon name="chevronRight" size={18} />
          </button>
        </div>
      )}
    </section>
  )
}
