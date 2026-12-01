import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { useApp } from '../AppContext'
import { FloorPlan } from '../components/FloorPlan'
import { Icon } from '../components/Icon'
import { SkeletonCard } from '../components/ui'
import { buildGuideSteps, routePoints } from '../mapRoute'

const MIN_ZOOM = 0.5
const MAX_ZOOM = 4
const ZOOM_STEP = 0.25
const PAN_KEY_STEP = 36

function clampZoom(v: number): number {
  const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v))
  return Math.round(clamped * 100) / 100
}

export function MapPage() {
  const { staticData: d, stationId, plan } = useApp()
  const [floorChoice, setSelectedFloor] = useState<string | null>(null) // D-065：沒選過就是第一層
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [guideIndex, setGuideIndex] = useState(0)

  const viewportRef = useRef<HTMLDivElement | null>(null)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null)

  const routeNodeIds = useMemo(
    () => (plan?.status === 'published' ? (plan.route_node_ids ?? []) : []),
    [plan],
  )
  const hasRoute = routeNodeIds.length >= 2

  const guideSteps = useMemo(
    () => (d ? buildGuideSteps(routeNodeIds, d.nodes, d.floors) : []),
    [d, routeNodeIds],
  )

  const safeGuideIndex = guideSteps.length > 0 ? Math.min(guideIndex, guideSteps.length - 1) : 0
  const activeStep = guideOpen && guideSteps.length > 0 ? guideSteps[safeGuideIndex] : null

  const zoomIn = useCallback(() => setZoom((z) => clampZoom(z + ZOOM_STEP)), [])
  const zoomOut = useCallback(() => setZoom((z) => clampZoom(z - ZOOM_STEP)), [])
  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  const focusCameraOnPoints = useCallback(
    (floorId: string, pts: number[][], maxZoom = 4) => {
      const floorLayout = d?.layout?.floors[floorId]
      if (!floorLayout || pts.length === 0) {
        setZoom(1.4)
        setPan({ x: 0, y: 0 })
        return
      }
      let minX = Infinity
      let maxX = -Infinity
      let minY = Infinity
      let maxY = -Infinity
      for (const [x, y] of pts) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
      const bw = maxX - minX
      const bh = maxY - minY
      const cx = (minX + maxX) / 2
      const cy = (minY + maxY) / 2
      const vbW = floorLayout.width + 104 // 與 FloorPlan 的 viewBox 邊界一致
      const vbH = floorLayout.height + 90
      const targetZoom =
        pts.length === 1
          ? Math.min(2, maxZoom)
          : Math.min(
              maxZoom,
              clampZoom(Math.max(1.25, Math.min(vbW / Math.max(bw + 140, 160), vbH / Math.max(bh + 140, 160)))),
            )
      const svgEl = viewportRef.current?.querySelector('svg.floor-plan')
      const stageW = svgEl?.clientWidth || (viewportRef.current?.clientWidth || 360) - 16
      const k = stageW / vbW // 每個畫布單位在畫面上的像素
      setZoom(targetZoom)
      setPan({
        x: Math.round(-(cx - floorLayout.width / 2) * k * targetZoom),
        y: Math.round(-(cy - (floorLayout.height + 22) / 2) * k * targetZoom),
      })
    },
    [d],
  )

  const handleFocusRoute = useCallback(() => {
    if (!d || !hasRoute) return
    const startNode = d.nodes.find((n) => n.id === routeNodeIds[0])
    const targetFloor = startNode?.floor ?? d.floors[0]?.id ?? ''
    setSelectedFloor(targetFloor)
    if (d.layout && targetFloor) {
      const floorNodes = new Set(d.nodes.filter((n) => n.floor === targetFloor).map((n) => n.id))
      const floorEdges = d.edges.filter((e) => floorNodes.has(e.from) && floorNodes.has(e.to))
      const seg: string[] = []
      for (const id of routeNodeIds) {
        if (floorNodes.has(id)) seg.push(id)
        else if (seg.length > 0) break
      }
      const pts = seg.length >= 2 ? routePoints(seg, d.layout.paths, floorEdges) : []
      if (pts.length > 0) {
        focusCameraOnPoints(targetFloor, pts)
        return
      }
      const fallbackPts = seg.map((id) => d.layout?.nodes[id]).filter((p): p is number[] => Boolean(p))
      focusCameraOnPoints(targetFloor, fallbackPts)
    } else {
      setZoom(1.4)
      setPan({ x: 0, y: 0 })
    }
  }, [d, hasRoute, routeNodeIds, focusCameraOnPoints])

  const focusGuideStep = useCallback(
    (idx: number) => {
      if (!d) return
      const step = guideSteps[idx]
      if (!step) return
      setGuideIndex(idx)
      // 跨樓層步驟自動切到目標樓層(TC-UI-46)
      const targetFloor = step.toFloor
      setSelectedFloor(targetFloor)
      if (d.layout) {
        if (step.floor === step.toFloor) {
          const pts = routePoints([step.from, step.to], d.layout.paths, d.edges)
          if (pts.length > 0) {
            focusCameraOnPoints(targetFloor, pts, 2.2)
            return
          }
          const a = d.layout.nodes[step.from]
          const b = d.layout.nodes[step.to]
          focusCameraOnPoints(targetFloor, [a, b].filter((p): p is number[] => Boolean(p)), 2.2)
        } else {
          const targetPt = d.layout.nodes[step.to]
          focusCameraOnPoints(targetFloor, targetPt ? [targetPt] : [])
        }
      } else {
        setZoom(1.5)
        setPan({ x: 0, y: 0 })
      }
    },
    [d, guideSteps, focusCameraOnPoints],
  )

  const handleToggleGuide = useCallback(() => {
    if (guideSteps.length === 0) return
    if (guideOpen) {
      setGuideOpen(false)
    } else {
      setGuideOpen(true)
      focusGuideStep(0)
    }
  }, [guideOpen, guideSteps.length, focusGuideStep])

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture?.(e.pointerId)
    if (pointersRef.current.size === 1) {
      dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
      pinchRef.current = null
      setDragging(true)
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values())
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      pinchRef.current = { dist, zoom }
      dragRef.current = null
      setDragging(true)
    }
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values())
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      const ratio = dist / Math.max(pinchRef.current.dist, 1)
      setZoom(clampZoom(pinchRef.current.zoom * ratio))
    } else if (dragRef.current) {
      setPan({
        x: Math.round(dragRef.current.panX + (e.clientX - dragRef.current.x)),
        y: Math.round(dragRef.current.panY + (e.clientY - dragRef.current.y)),
      })
    }
  }

  function handlePointerEnd(e: PointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    if (pointersRef.current.size === 0) {
      dragRef.current = null
      setDragging(false)
    }
  }

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheel = (e: globalThis.WheelEvent) => {
      if (e.deltaY === 0) return
      e.preventDefault()
      if (e.deltaY < 0) zoomIn()
      else zoomOut()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [d, zoomIn, zoomOut])

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault()
        setPan((p) => ({ x: p.x, y: p.y + PAN_KEY_STEP }))
        break
      case 'ArrowDown':
        e.preventDefault()
        setPan((p) => ({ x: p.x, y: p.y - PAN_KEY_STEP }))
        break
      case 'ArrowLeft':
        e.preventDefault()
        setPan((p) => ({ x: p.x + PAN_KEY_STEP, y: p.y }))
        break
      case 'ArrowRight':
        e.preventDefault()
        setPan((p) => ({ x: p.x - PAN_KEY_STEP, y: p.y }))
        break
      case '+':
      case '=':
        e.preventDefault()
        zoomIn()
        break
      case '-':
      case '_':
        e.preventDefault()
        zoomOut()
        break
      case '0':
        e.preventDefault()
        resetView()
        break
      default:
        break
    }
  }

  if (!d) {
    return (
      <div>
        <h1 className="large-title">醫院地圖</h1>
        <SkeletonCard rows={4} label="醫院地圖載入中" />
      </div>
    )
  }

  const name = (id: string) => d.nodes.find((n) => n.id === id)?.name ?? id
  const currentNodeId = stationId ? d.stations.find((s) => s.id === stationId)?.node_id ?? null : null
  const destNodeId =
    plan?.status === 'published' && plan.next_station
      ? d.stations.find((s) => s.id === plan.next_station!.id)?.node_id ?? null
      : null

  const floorOptions = d.floors
  const selectedFloor = floorChoice && floorOptions.some((f) => f.id === floorChoice) ? floorChoice : (floorOptions[0]?.id ?? '')
  const activeFloorIdx = Math.max(
    0,
    floorOptions.findIndex((o) => o.id === selectedFloor),
  )

  const visibleFloors = d.floors.filter((f) => f.id === selectedFloor)

  return (
    <div className="map-page">
      <div className="map-page-head">
        <h1 className="large-title">醫院地圖</h1>
        <p className="page-subtitle">
          {d.hospital_name}(簡單樓層圖，資料版本 {d.data_version})
        </p>
      </div>

      <div className="map-workspace">
        <div className="map-primary">
          <div className="map-controls-bar">
            {/* UIverse 風格滑動樓層分段控制 */}
            <div
              className="segmented-control uv-segmented"
              role="group"
              aria-label="樓層切換"
              style={{ '--seg-count': floorOptions.length, '--seg-idx': activeFloorIdx } as CSSProperties}
            >
              <span className="segment-slider" aria-hidden="true" />
              {floorOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="segment-btn"
                  aria-pressed={selectedFloor === opt.id}
                  onClick={() => setSelectedFloor(opt.id)}
                >
                  {opt.name}
                </button>
              ))}
            </div>

            {/* 地圖 v3 互動控制列 */}
            <div className="map-toolbar" role="group" aria-label="地圖控制">
              <div className="map-toolbar-cluster">
                <button type="button" className="map-ctrl-btn" onClick={zoomIn} aria-label="放大" title="放大 (+)">
                  <Icon name="zoomIn" size={18} />
                  <span className="map-ctrl-label">放大</span>
                </button>
                <button type="button" className="map-ctrl-btn" onClick={zoomOut} aria-label="縮小" title="縮小 (-)">
                  <Icon name="zoomOut" size={18} />
                  <span className="map-ctrl-label">縮小</span>
                </button>
                <button type="button" className="map-ctrl-btn" onClick={resetView} aria-label="重設視野" title="重設視野 (0)">
                  <Icon name="reset" size={18} />
                  <span className="map-ctrl-label">重設視野</span>
                </button>
                <span className="map-zoom-badge" aria-hidden="true">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              <div className="map-toolbar-actions">
                <button
                  type="button"
                  className="map-action-btn btn-tinted"
                  disabled={!hasRoute}
                  onClick={handleFocusRoute}
                >
                  <Icon name="focus" size={17} />
                  <span>聚焦路線</span>
                </button>
                <button
                  type="button"
                  className={`map-action-btn ${guideOpen ? 'btn-filled' : 'btn-tinted'}`}
                  disabled={guideSteps.length === 0}
                  aria-pressed={guideOpen}
                  onClick={handleToggleGuide}
                >
                  <Icon name="compass" size={17} />
                  <span>逐步導覽</span>
                </button>
              </div>
            </div>
          </div>

          {/* 互動地圖視野容器(TC-UI-44～47) */}
          <div
            ref={viewportRef}
            className={`map-viewport${dragging ? ' map-viewport-dragging' : ''}`}
            data-testid="map-viewport"
            data-zoom={String(zoom)}
            role="region"
            aria-label="地圖視野"
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onKeyDown={handleKeyDown}
          >
            <div
              className="map-stage"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              }}
            >
              {visibleFloors.map((f) => (
                <figure key={f.id} className="floor-card floor-plan-card">
                  <figcaption className="floor-plan-caption">
                    <span>{f.name}平面圖</span>
                    <span className="pill pill-neutral">示意圖，非實際比例</span>
                  </figcaption>
                  <FloorPlan
                    data={d}
                    floorId={f.id}
                    currentNodeId={currentNodeId}
                    destNodeId={destNodeId}
                    routeNodeIds={routeNodeIds}
                    activeStep={activeStep}
                  />
                  <p className="floor-plan-legend" aria-hidden="true">
                    ● 路口　■ 站點　◆ 地標　▲ 電梯／樓梯　虛線＝無法使用輪椅或暫停開放
                  </p>
                </figure>
              ))}
            </div>
          </div>
        </div>

        <div className="map-side">
          {/* 地圖圖例 */}
          <div className="grouped-card map-legend" role="group" aria-label="地圖圖例">
            <p className="map-side-title" aria-hidden="true">
              位置與圖例
            </p>
            <span className="legend-item">
              <span className="pill pill-accent">
                <Icon name="mapPin" size={12} />
                <span>目前位置</span>
              </span>
              <span className="legend-value">{currentNodeId ? name(currentNodeId) : '尚未設定'}</span>
            </span>
            <span className="legend-item">
              <span className="pill pill-success">
                <Icon name="navigation" size={12} />
                <span>目的地</span>
              </span>
              <span className="legend-value">{destNodeId ? name(destNodeId) : '尚未規劃'}</span>
            </span>
            <div className="map-side-symbols" aria-hidden="true">
              <span>● 路口　■ 站點　◆ 地標　▲ 電梯／樓梯</span>
              <span>虛線＝無法使用輪椅或暫停開放</span>
            </div>
          </div>

          {/* 逐步導覽面板(TC-UI-46) */}
          {guideOpen && activeStep && (
            <section role="region" aria-label="逐步導覽" className="map-guide-panel">
              <div className="map-guide-top">
                <div className="map-guide-badge-row">
                  <span className="pill pill-accent">
                    <Icon name="compass" size={12} />
                    <span>
                      第 {safeGuideIndex + 1} 步／共 {guideSteps.length} 步
                    </span>
                  </span>
                  <div className="map-guide-progress" aria-hidden="true">
                    <span
                      className="map-guide-progress-fill"
                      style={{ width: `${((safeGuideIndex + 1) / guideSteps.length) * 100}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-icon-close map-guide-close"
                  aria-label="結束導覽"
                  onClick={() => setGuideOpen(false)}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
              <p className="map-guide-text">{activeStep.text}</p>
              <div className="map-guide-nav">
                <button
                  type="button"
                  className="btn-tinted"
                  disabled={safeGuideIndex === 0}
                  onClick={() => focusGuideStep(safeGuideIndex - 1)}
                >
                  <Icon name="chevronLeft" size={16} />
                  <span>上一步</span>
                </button>
                <button
                  type="button"
                  className="btn-filled"
                  disabled={safeGuideIndex >= guideSteps.length - 1}
                  onClick={() => focusGuideStep(safeGuideIndex + 1)}
                >
                  <span>下一步</span>
                  <Icon name="chevronRight" size={16} />
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* 無障礙文字替代清單(TC-UI-16、TC-UI-35 保留) */}
      <h2 className="section-header map-ref-header">樓層地點清單</h2>
      <div className="map-floors-grid">
        {d.floors.map((f) => {
          const floorNodes = d.nodes.filter((n) => n.floor === f.id)
          return (
            <section key={f.id} aria-label={f.name} className="floor-card stagger-card">
              <div className="floor-card-header">
                <h3 className="floor-card-title">
                  <Icon name="layers" size={18} />
                  <span>{f.name}</span>
                </h3>
                <span className="pill pill-neutral">{floorNodes.length} 個地點</span>
              </div>
              <ul className="grouped-list">
                {floorNodes.map((n) => {
                  const isHere = n.id === currentNodeId
                  const isDest = n.id === destNodeId
                  return (
                    <li key={n.id} className="grouped-list-item">
                      <span className="node-name-group">
                        <Icon name={n.kind === 'station' ? 'building' : 'mapPin'} size={16} />
                        <span>{n.name}</span>
                      </span>
                      <span className="edge-badges">
                        {isHere && (
                          <span className="pill pill-accent">
                            <Icon name="mapPin" size={12} />
                            <span>目前位置</span>
                          </span>
                        )}
                        {isDest && (
                          <span className="pill pill-success">
                            <Icon name="navigation" size={12} />
                            <span>目的地</span>
                          </span>
                        )}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>

      <h2 className="section-header">路段</h2>
      <div className="grouped-card stagger-card">
        <ul aria-label="路段" className="grouped-list">
          {d.edges.map((e) => (
            <li key={e.id} className="grouped-list-item">
              <div className="edge-main">
                <span className="edge-route">
                  {name(e.from)} ↔ {name(e.to)}
                </span>
                <div className="edge-badges">
                  <span className="pill pill-neutral">{e.length_m} 公尺</span>
                  {!e.accessible && (
                    <span className="pill pill-warning">
                      <Icon name="accessibility" size={12} />
                      <span>無法使用輪椅</span>
                    </span>
                  )}
                  {!e.open && (
                    <span className="pill pill-danger">
                      <Icon name="alertCircle" size={12} />
                      <span>暫停開放</span>
                    </span>
                  )}
                  {e.accessible && e.open && (
                    <span className="pill pill-success">
                      <Icon name="accessibility" size={12} />
                      <span>無障礙可通行</span>
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
