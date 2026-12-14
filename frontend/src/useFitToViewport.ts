// D-085：讓黏在畫面上的側欄永不超出視窗——最大高度依它目前的實際上緣計算，捲動與縮放時重算。
import { useCallback, useEffect, useRef } from 'react'

const BOTTOM_GAP = 24 // 底部留 1.5rem
const MIN_HEIGHT = 160 // 視窗極矮時仍保留可捲動的高度

export function sideMaxHeight(viewportHeight: number, top: number): number {
  return Math.max(MIN_HEIGHT, Math.round(viewportHeight - Math.max(0, top) - BOTTOM_GAP))
}

export function useFitToViewport<T extends HTMLElement>() {
  const elRef = useRef<T | null>(null)
  const frame = useRef(0)
  const observer = useRef<ResizeObserver | null>(null)

  const fit = useCallback(() => {
    const el = elRef.current
    if (!el) return
    el.style.maxHeight = `${sideMaxHeight(window.innerHeight, el.getBoundingClientRect().top)}px`
    // 下方還有明顯的內容(超過 8px)時才加淡出提示，避免差幾像素就把最後一列淡掉
    el.dataset.more = el.scrollTop + el.clientHeight < el.scrollHeight - 8 ? 'true' : 'false'
  }, [])

  const schedule = useCallback(() => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      fit()
    })
  }, [fit])

  useEffect(() => {
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame.current) cancelAnimationFrame(frame.current)
    }
  }, [schedule])

  // 掛上元素時立即計算；內容高度改變(地圖換樓層、資料更新)時也重算
  return useCallback(
    (el: T | null) => {
      observer.current?.disconnect()
      observer.current = null
      elRef.current?.removeEventListener('scroll', schedule)
      elRef.current = el
      if (!el) return
      fit()
      el.addEventListener('scroll', schedule, { passive: true })
      if (typeof ResizeObserver === 'function') {
        observer.current = new ResizeObserver(schedule)
        observer.current.observe(el.firstElementChild ?? el)
      }
    },
    [fit, schedule],
  )
}
