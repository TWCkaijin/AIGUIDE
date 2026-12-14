// D-080：AI 對話頁的訊息存在分頁範圍的 sessionStorage(與 D-074 登入狀態相同範圍)；登入、登出、開啟新行程時清除。
export const CHAT_KEY = 'aiguide.chat'

export function loadChat<T>(uid: string | undefined): T[] {
  if (!uid) return []
  try {
    const raw = sessionStorage.getItem(CHAT_KEY)
    if (!raw) return []
    const data = JSON.parse(raw) as { uid?: string; messages?: unknown }
    return data.uid === uid && Array.isArray(data.messages) ? (data.messages as T[]) : []
  } catch {
    return []
  }
}

export function saveChat<T>(uid: string | undefined, messages: T[]) {
  if (!uid) return
  try {
    if (messages.length === 0) sessionStorage.removeItem(CHAT_KEY)
    else sessionStorage.setItem(CHAT_KEY, JSON.stringify({ uid, messages }))
  } catch {
    // 儲存空間不足或被瀏覽器停用：只是不保存，不影響對話
  }
}

export function clearChat() {
  try {
    sessionStorage.removeItem(CHAT_KEY)
  } catch {
    // 同上
  }
}
