import { useApp } from '../AppContext'

export function MapPage() {
  const { staticData: d } = useApp()
  if (!d) return <p>載入中…</p>
  const name = (id: string) => d.nodes.find((n) => n.id === id)?.name ?? id
  return (
    <div>
      <h1>醫院地圖</h1>
      <p>{d.hospital_name}(簡單樓層圖，資料版本 {d.data_version})</p>
      {d.floors.map((f) => (
        <section key={f.id} aria-label={f.name}>
          <h2>{f.name}</h2>
          <ul>
            {d.nodes
              .filter((n) => n.floor === f.id)
              .map((n) => (
                <li key={n.id}>{n.name}</li>
              ))}
          </ul>
        </section>
      ))}
      <h2>路段</h2>
      <ul aria-label="路段">
        {d.edges.map((e) => (
          <li key={e.id}>
            {name(e.from)} ↔ {name(e.to)}（{e.length_m} 公尺
            {e.accessible ? '' : '、無法使用輪椅'}
            {e.open ? '' : '、暫停開放'}）
          </li>
        ))}
      </ul>
    </div>
  )
}
