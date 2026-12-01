import { useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { FloorPlan } from '../components/FloorPlan'
import { SkeletonCard } from '../components/ui'

export function MapPage() {
  const { staticData: d, stationId, plan } = useApp()
  const [selectedFloor, setSelectedFloor] = useState<string>('all')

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

  const routeNodeIds = plan?.status === 'published' ? (plan.route_node_ids ?? []) : []

  const visibleFloors = selectedFloor === 'all' ? d.floors : d.floors.filter((f) => f.id === selectedFloor)
  const visibleNodeIds = new Set(
    d.nodes.filter((n) => selectedFloor === 'all' || n.floor === selectedFloor).map((n) => n.id),
  )
  const visibleEdges =
    selectedFloor === 'all'
      ? d.edges
      : d.edges.filter((e) => visibleNodeIds.has(e.from) || visibleNodeIds.has(e.to))

  return (
    <div>
      <h1 className="large-title">醫院地圖</h1>
      <p className="page-subtitle">
        {d.hospital_name}(簡單樓層圖，資料版本 {d.data_version})
      </p>

      <div className="segmented-control" role="group" aria-label="樓層切換">
        <button
          type="button"
          className="segment-btn"
          aria-pressed={selectedFloor === 'all'}
          onClick={() => setSelectedFloor('all')}
        >
          全部樓層
        </button>
        {d.floors.map((f) => (
          <button
            key={f.id}
            type="button"
            className="segment-btn"
            aria-pressed={selectedFloor === f.id}
            onClick={() => setSelectedFloor(f.id)}
          >
            {f.name}
          </button>
        ))}
      </div>

      <div className="grouped-card map-legend" role="group" aria-label="地圖圖例">
        <span className="legend-item">
          <span className="pill pill-accent">
            <Icon name="mapPin" size={12} />
            <span>目前位置</span>
          </span>
          <span>{currentNodeId ? name(currentNodeId) : '尚未設定'}</span>
        </span>
        <span className="legend-item">
          <span className="pill pill-success">
            <Icon name="navigation" size={12} />
            <span>目的地</span>
          </span>
          <span>{destNodeId ? name(destNodeId) : '尚未規劃'}</span>
        </span>
      </div>

      {visibleFloors.map((f) => {
        const floorNodes = d.nodes.filter((n) => n.floor === f.id)
        return (
          <div key={f.id}>
            <figure className="floor-card floor-plan-card">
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
              />
              <p className="floor-plan-legend" aria-hidden="true">
                ● 路口　■ 站點　◆ 地標　▲ 電梯／樓梯　虛線＝無法使用輪椅或暫停開放
              </p>
            </figure>
          <section aria-label={f.name} className="floor-card">
            <div className="floor-card-header">
              <h2 className="floor-card-title">
                <Icon name="layers" size={18} />
                <span>{f.name}</span>
              </h2>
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
          </div>
        )
      })}

      <h2 className="section-header">路段</h2>
      <div className="grouped-card">
        <ul aria-label="路段" className="grouped-list">
          {visibleEdges.map((e) => (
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
