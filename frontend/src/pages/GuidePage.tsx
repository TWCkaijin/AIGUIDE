import { useState } from 'react'
import { useApp } from '../AppContext'
import { Icon } from '../components/Icon'
import { SkeletonCard } from '../components/ui'

export function GuidePage() {
  const { staticData: d } = useApp()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  if (!d) {
    return (
      <div>
        <h1 className="large-title">就醫導覽資料</h1>
        <SkeletonCard rows={4} label="導覽資料載入中" />
      </div>
    )
  }

  const toggle = (key: string) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }))
  const stationOf = (id: string) => d.stations.find((s) => s.id === id)
  const stationName = (id: string) => stationOf(id)?.name ?? id
  const nodeOf = (id: string) => d.nodes.find((n) => n.id === id)
  const nodeName = (id: string) => nodeOf(id)?.name ?? id
  const floorName = (floorId?: string) => (floorId ? d.floors.find((f) => f.id === floorId)?.name ?? floorId : '未標示')

  // 依樓層分組站點（由 staticData.floors 與 staticData.nodes 動態對應，不寫死醫院資料）
  const stationGroups = (() => {
    const groups: { id: string; name: string; stations: typeof d.stations }[] = d.floors.map((f) => ({
      id: f.id,
      name: f.name,
      stations: [],
    }))
    const byFloor = new Map(groups.map((g) => [g.id, g]))
    const ungrouped: typeof d.stations = []
    for (const s of d.stations) {
      const fId = nodeOf(s.node_id)?.floor
      const group = fId ? byFloor.get(fId) : undefined
      if (group) group.stations.push(s)
      else ungrouped.push(s)
    }
    const result = groups.filter((g) => g.stations.length > 0)
    if (ungrouped.length > 0) result.push({ id: '_other', name: '未標示樓層', stations: ungrouped })
    return result
  })()

  return (
    <div className="guide-page">
      <h1 className="large-title">就醫導覽資料</h1>

      <section className="guide-section">
        <h2 className="section-header">站點</h2>
        <ul aria-label="站點" className="grouped-card stagger-card guide-floor-groups">
          {stationGroups.map((group) => (
            <li key={group.id} className="guide-floor-group">
              <h3 className="guide-floor-heading">
                <span>{group.name}</span>
                <span className="guide-floor-count">{group.stations.length} 處</span>
              </h3>
              <ul className="grouped-list guide-card-grid">
                {group.stations.map((s) => {
                  const key = `station-${s.id}`
                  const open = Boolean(expanded[key])
                  const node = nodeOf(s.node_id)
                  return (
                    <li key={s.id} className="disclosure-row">
                      <button
                        type="button"
                        className="disclosure-trigger"
                        aria-expanded={open}
                        onClick={() => toggle(key)}
                      >
                        <span className="disclosure-main">
                          <span className="guide-row-icon" aria-hidden="true">
                            <Icon name="building" size={18} />
                          </span>
                          <span className="guide-item-copy">
                            <span className="guide-item-title">{s.name}</span>
                            <span className="guide-floor-meta">{floorName(node?.floor)}</span>
                          </span>
                        </span>
                        <Icon name="chevronRight" size={18} className="disclosure-chevron" />
                      </button>
                      {open && (
                        <div className="disclosure-panel">
                          位置：{floorName(node?.floor)}・{nodeName(s.node_id)}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section className="guide-section">
        <h2 className="section-header">流程步驟</h2>
        <div className="grouped-card guide-flat-group">
          <ol aria-label="流程步驟" className="grouped-list guide-card-grid">
            {d.steps.map((s, idx) => {
              const key = `step-${s.id}`
              const open = Boolean(expanded[key])
              const reqNames = s.requires.map((r) => d.steps.find((x) => x.id === r)?.name ?? r)
              const stNode = nodeOf(stationOf(s.station)?.node_id ?? '')
              return (
                <li key={s.id} className="disclosure-row">
                  <button
                    type="button"
                    className="disclosure-trigger"
                    aria-expanded={open}
                    onClick={() => toggle(key)}
                  >
                    <span className="disclosure-main">
                      <span className="guide-step-num" aria-hidden="true">
                        {idx + 1}
                      </span>
                      <span className="guide-item-copy">
                        <span className="guide-item-title">
                          {s.name}（{stationName(s.station)}）
                          {reqNames.length > 0 && `，需先完成：${reqNames.join('、')}`}
                        </span>
                        <span className="guide-floor-meta">{floorName(stNode?.floor)}</span>
                      </span>
                    </span>
                    <Icon name="chevronRight" size={18} className="disclosure-chevron" />
                  </button>
                  {open && (
                    <div className="disclosure-panel">
                      對應站點：{stationName(s.station)}（{floorName(stNode?.floor)}）
                      {reqNames.length > 0 ? `・前置步驟：${reqNames.join('、')}` : '・無前置步驟'}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      <div className="guide-dual-sections">
        <section className="guide-section">
          <h2 className="section-header">服務台</h2>
          <div className="grouped-card guide-flat-group">
            <ul aria-label="服務台" className="grouped-list guide-card-grid guide-card-grid-single">
              {d.service_desks.map((s) => {
                const key = `desk-${s.id}`
                const open = Boolean(expanded[key])
                const node = nodeOf(s.node_id)
                return (
                  <li key={s.id} className="disclosure-row">
                    <button
                      type="button"
                      className="disclosure-trigger"
                      aria-expanded={open}
                      onClick={() => toggle(key)}
                    >
                      <span className="disclosure-main">
                        <span className="guide-row-icon" aria-hidden="true">
                          <Icon name="info" size={18} />
                        </span>
                        <span className="guide-item-copy">
                          <span className="guide-item-title-row">
                            <span className="guide-item-title">{s.name}</span>
                            {s.primary && <span className="pill pill-accent">(主要服務台)</span>}
                          </span>
                          <span className="guide-floor-meta">{floorName(node?.floor)}</span>
                        </span>
                      </span>
                      <Icon name="chevronRight" size={18} className="disclosure-chevron" />
                    </button>
                    {open && (
                      <div className="disclosure-panel">
                        所在樓層：{floorName(node?.floor)}・{nodeName(s.node_id)}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        <section className="guide-section">
          <h2 className="section-header">顯眼地標</h2>
          <div className="grouped-card guide-flat-group">
            <ul aria-label="地標" className="grouped-list guide-card-grid guide-card-grid-single">
              {d.landmarks.map((l) => {
                const key = `lm-${l.id}`
                const open = Boolean(expanded[key])
                const node = nodeOf(l.node_id)
                return (
                  <li key={l.id} className="disclosure-row">
                    <button
                      type="button"
                      className="disclosure-trigger"
                      aria-expanded={open}
                      onClick={() => toggle(key)}
                    >
                      <span className="disclosure-main">
                        <span className="guide-row-icon" aria-hidden="true">
                          <Icon name="landmark" size={18} />
                        </span>
                        <span className="guide-item-copy">
                          <span className="guide-item-title">
                            {l.name}（{nodeName(l.node_id)}）
                          </span>
                          <span className="guide-floor-meta">{floorName(node?.floor)}</span>
                        </span>
                      </span>
                      <Icon name="chevronRight" size={18} className="disclosure-chevron" />
                    </button>
                    {open && (
                      <div className="disclosure-panel">
                        所在樓層：{floorName(node?.floor)}・求助時可作為顯眼會合地標
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      </div>
    </div>
  )
}
