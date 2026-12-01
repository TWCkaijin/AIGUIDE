// 示意平面圖排版(ui-design.md 10.7)：靜態資料沒有座標，這裡只依路段連線算出畫面位置。
// 不用亂數：同樣輸入一定得到同樣輸出。座標只用於畫面，不是資料。
export const LABEL_W = 84
export const LABEL_H = 56

export interface Point {
  x: number // 標籤方塊的水平中心
  y: number // 標籤方塊的上緣
}
export interface LayoutEdge {
  from: string
  to: string
  length_m: number
}

export function layoutFloor(
  nodeIds: string[],
  edges: LayoutEdge[],
  size: { width: number; height: number },
): Record<string, Point> {
  const n = nodeIds.length
  if (n === 0) return {}
  const minX = LABEL_W / 2
  const maxX = size.width - LABEL_W / 2
  const minY = 0
  const maxY = size.height - LABEL_H
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  if (n === 1) return { [nodeIds[0]]: { x: cx, y: cy } }

  const index = new Map(nodeIds.map((id, i) => [id, i]))
  const links = edges
    .filter((e) => index.has(e.from) && index.has(e.to) && e.from !== e.to)
    .map((e) => ({ a: index.get(e.from)!, b: index.get(e.to)!, w: 1 / Math.sqrt(Math.max(e.length_m, 1)) }))

  // 初始位置：依順序放在橢圓上
  const rx = (maxX - minX) / 2
  const ry = (maxY - minY) / 2
  const pos = nodeIds.map((_, i) => ({
    x: cx + rx * Math.cos((2 * Math.PI * i) / n),
    y: cy + ry * Math.sin((2 * Math.PI * i) / n),
  }))

  // 力導向(Fruchterman-Reingold)：固定次數、固定降溫
  const area = (maxX - minX) * (maxY - minY)
  const k = Math.sqrt(area / n)
  let temp = Math.min(maxX - minX, maxY - minY) / 5
  for (let iter = 0; iter < 300; iter++) {
    const disp = pos.map(() => ({ x: 0, y: 0 }))
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x
        let dy = pos[i].y - pos[j].y
        let d = Math.hypot(dx, dy)
        if (d < 0.01) {
          dx = (i - j) * 0.01
          dy = 0.01
          d = Math.hypot(dx, dy)
        }
        const f = (k * k) / d
        disp[i].x += (dx / d) * f
        disp[i].y += (dy / d) * f
        disp[j].x -= (dx / d) * f
        disp[j].y -= (dy / d) * f
      }
    }
    for (const { a, b, w } of links) {
      const dx = pos[a].x - pos[b].x
      const dy = pos[a].y - pos[b].y
      const d = Math.max(Math.hypot(dx, dy), 0.01)
      const f = ((d * d) / k) * (0.6 + w * 3)
      disp[a].x -= (dx / d) * f
      disp[a].y -= (dy / d) * f
      disp[b].x += (dx / d) * f
      disp[b].y += (dy / d) * f
    }
    for (let i = 0; i < n; i++) {
      const d = Math.max(Math.hypot(disp[i].x, disp[i].y), 0.01)
      const step = Math.min(d, temp)
      pos[i].x = clamp(pos[i].x + (disp[i].x / d) * step, minX, maxX)
      pos[i].y = clamp(pos[i].y + (disp[i].y / d) * step, minY, maxY)
    }
    temp *= 0.98
  }

  // 碰撞修正：標籤方塊不可重疊
  for (let iter = 0; iter < 400 && overlaps(pos); iter++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pos[i].x - pos[j].x
        const dy = pos[i].y - pos[j].y
        const ox = LABEL_W - Math.abs(dx)
        const oy = LABEL_H - Math.abs(dy)
        if (ox <= 0 || oy <= 0) continue
        if (ox < oy) {
          const s = (dx >= 0 ? 1 : -1) * (ox / 2 + 0.5)
          pos[i].x = clamp(pos[i].x + s, minX, maxX)
          pos[j].x = clamp(pos[j].x - s, minX, maxX)
        } else {
          const s = (dy >= 0 ? 1 : -1) * (oy / 2 + 0.5)
          pos[i].y = clamp(pos[i].y + s, minY, maxY)
          pos[j].y = clamp(pos[j].y - s, minY, maxY)
        }
      }
    }
  }

  // 保底：仍重疊就依目前位置排序後放進格子(畫布放得下才保證不重疊)
  if (overlaps(pos)) {
    const cols = Math.max(1, Math.floor((maxX - minX) / LABEL_W) + 1)
    const order = pos.map((p, i) => ({ p, i })).sort((u, v) => u.p.y - v.p.y || u.p.x - v.p.x || u.i - v.i)
    const stepX = cols > 1 ? (maxX - minX) / (cols - 1) : 0
    order.forEach(({ i }, rank) => {
      pos[i] = { x: minX + (rank % cols) * stepX, y: Math.min(maxY, minY + Math.floor(rank / cols) * LABEL_H) }
    })
  }

  return Object.fromEntries(nodeIds.map((id, i) => [id, pos[i]]))
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v))
}

function overlaps(pos: Point[]): boolean {
  for (let i = 0; i < pos.length; i++) {
    for (let j = i + 1; j < pos.length; j++) {
      if (Math.abs(pos[i].x - pos[j].x) < LABEL_W && Math.abs(pos[i].y - pos[j].y) < LABEL_H) return true
    }
  }
  return false
}
