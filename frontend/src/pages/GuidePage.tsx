import { useApp } from '../AppContext'

export function GuidePage() {
  const { staticData: d } = useApp()
  if (!d) return <p>載入中…</p>
  const stationName = (id: string) => d.stations.find((s) => s.id === id)?.name ?? id
  const nodeName = (id: string) => d.nodes.find((n) => n.id === id)?.name ?? id
  return (
    <div>
      <h1>就醫導覽資料</h1>
      <h2>站點</h2>
      <ul aria-label="站點">
        {d.stations.map((s) => (
          <li key={s.id}>{s.name}</li>
        ))}
      </ul>
      <h2>流程步驟</h2>
      <ol aria-label="流程步驟">
        {d.steps.map((s) => (
          <li key={s.id}>
            {s.name}（{stationName(s.station)}）
            {s.requires.length > 0 && `，需先完成：${s.requires.map((r) => d.steps.find((x) => x.id === r)?.name ?? r).join('、')}`}
          </li>
        ))}
      </ol>
      <h2>服務台</h2>
      <ul aria-label="服務台">
        {d.service_desks.map((s) => (
          <li key={s.id}>
            {s.name}
            {s.primary ? '(主要服務台)' : ''}
          </li>
        ))}
      </ul>
      <h2>顯眼地標</h2>
      <ul aria-label="地標">
        {d.landmarks.map((l) => (
          <li key={l.id}>
            {l.name}（{nodeName(l.node_id)}）
          </li>
        ))}
      </ul>
    </div>
  )
}
