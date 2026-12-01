import { Icon, type IconName } from './Icon'

export type TabIconName = Extract<IconName, 'chat' | 'list' | 'map' | 'book' | 'person'>

/** 分頁列裝飾圖示(SF Symbols 2px 線寬風格)：文字標籤已說明用途，對輔助科技隱藏。 */
export function TabIcon({ name }: { name: TabIconName }) {
  return <Icon name={name} size={22} />
}
