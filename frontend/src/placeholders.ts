// D-059：輸入框提示句(開發端擬定，不是規格值)；每次顯示時隨機挑一組
export const PLACEHOLDERS = [
  '今天來醫院想做什麼檢查？',
  '告訴我你今天要看哪一科',
  '想先去哪裡？例如掛號、抽血、領藥',
  '今天是來看診、回診還是做檢查？',
  '需要我帶你去哪個地方嗎？',
  '說說你今天的就醫安排，我來幫你規劃路線',
  '有預約的檢查嗎？告訴我是哪一項',
  '想知道下一站要去哪裡嗎？問我就對了',
  '需要走無障礙路線嗎？可以直接告訴我',
  '第一次來嗎？說說你今天想辦的事',
] as const

export function pickPlaceholder(rand: () => number = Math.random): string {
  return PLACEHOLDERS[Math.min(PLACEHOLDERS.length - 1, Math.floor(rand() * PLACEHOLDERS.length))]
}
