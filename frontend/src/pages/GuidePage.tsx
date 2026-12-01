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
  const stationName = (id: string) => d.stations.find((s) => s.id === id)?.name ?? id
  const nodeOf = (id: string) => d.nodes.find((n) => n.id === id)
  const nodeName = (id: string) => nodeOf(id)?.name ?? id
  const floorName = (floorId?: string) => (floorId ? d.floors.find((f) => f.id === floorId)?.name ?? floorId : '未標示')

  return (
    <div>
      <h1 className="large-title">就醫導覽資料</h1>

      <h2 className="section-header">站點</h2>
      <div className="grouped-card stagger-card">
        <ul aria-label="站點" className="grouped-list">
          {d.stations.map((s) => {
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
                    <Icon name="building" size={18} />
                    <span>{s.name}</span>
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
      </div>

      <h2 className="section-header">流程步驟</h2>
      <div className="grouped-card">
        <ol aria-label="流程步驟" className="grouped-list">
          {d.steps.map((s, idx) => {
            const key = `step-${s.id}`
            const open = Boolean(expanded[key])
            const reqNames = s.requires.map((r) => d.steps.find((x) => x.id === r)?.name ?? r)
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
                    <span>
                      {s.name}（{stationName(s.station)}）
                      {reqNames.length > 0 && `，需先完成：${reqNames.join('、')}`}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={18} className="disclosure-chevron" />
                </button>
                {open && (
                  <div className="disclosure-panel">
                    對應站點：{stationName(s.station)}
                    {reqNames.length > 0 ? `・前置步驟：${reqNames.join('、')}` : '・無前置步驟'}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </div>

      <h2 className="section-header">服務台</h2>
      <div className="grouped-card">
        <ul aria-label="服務台" className="grouped-list">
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
                    <Icon name="info" size={18} />
                    <span>{s.name}</span>
                    {s.primary && <span className="pill pill-accent">(主要服務台)</span>}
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

      <h2 className="section-header">顯眼地標</h2>
      <div className="grouped-card">
        <ul aria-label="地標" className="grouped-list">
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
                    <Icon name="landmark" size={18} />
                    <span>
                      {l.name}（{nodeName(l.node_id)}）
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
    </div>
  )
}
