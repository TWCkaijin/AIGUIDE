// D-077、D-081：下一站的路線地圖。一次顯示一個樓層，左右切換；模擬走動時地圖跟著模擬位置換樓層。
// 模擬位置只在畫面上，不送到伺服器(D-081 第 5 點)。
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../AppContext'
import { FloorPlan } from './FloorPlan'
import { Icon } from './Icon'
import { pointAlong, routePoints } from '../mapRoute'
import { useMediaQuery } from '../useMediaQuery'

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

  // D-083：每段 3 秒；frac 是目前路段已走的比例(0～1)，暫停後從原處接著走
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const fracRef = useRef(0)
  const [frac, setFrac] = useState(0)

  useEffect(() => {
    if (!running) return
    const startAt = performance.now() - fracRef.current * WALK_STEP_MS
    let raf = 0
    let ended = false // 這段已結束：之後才跑到的畫面更新不可再寫入比例，否則下一段會被跳過
    const tick = () => {
      if (ended) return
      const f = Math.min(1, (performance.now() - startAt) / WALK_STEP_MS)
      fracRef.current = f
      setFrac(f)
      if (f < 1) raf = requestAnimationFrame(tick)
    }
    if (!reduceMotion && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(tick)
    const t = window.setTimeout(() => {
      ended = true
      fracRef.current = 0
      setFrac(0)
      const next = Math.min(pos + 1, last)
      setPos(next)
      if (next >= last) {
        setRunning(false)
        onArrive?.() // D-082：到終點顯示一句提示
      }
    }, WALK_STEP_MS * (1 - fracRef.current))
    return () => {
      ended = true
      window.clearTimeout(t)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [running, pos, last, onArrive, reduceMotion])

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
  // D-083：行進中的位置；跨樓層路段沒有折線就停在出發點(walker 為 null，標記在節點上)
  let walker: number[] | null = null
  const nextId = ids[pos + 1]
  if (started && frac > 0 && nextId && staticData.layout && floorOf(here) === floorOf(nextId)) {
    walker = pointAlong(routePoints([here, nextId], staticData.layout.paths, staticData.edges), frac)
  }
  const followFloor = floorOf(here) ?? floorIds[0]
  const shown = follow || !manualFloor ? followFloor : manualFloor
  const idx = Math.max(0, floorIds.indexOf(shown))

  function goFloor(i: number) {
    setManualFloor(floorIds[i])
    setFollow(false)
  }
  function start() {
    fracRef.current = 0
    setFrac(0)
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
          currentNodeId={walker ? null : here}
          walkerPoint={walker && floorOf(here) === floorIds[idx] ? walker : null}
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
