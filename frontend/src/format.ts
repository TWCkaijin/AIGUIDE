// D-048：後端給的時間文字沒有單位；純數字在畫面上補「分鐘」，「暫無估計」「暫無資料」等文字不動。
export function withMinutes(text: string): string {
  return /^\d+(\.\d+)?$/.test(text) ? `${text} 分鐘` : text
}
