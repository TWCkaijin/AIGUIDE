import { useId } from 'react'

/** D-059：病人端圖標＝醫院十字＋導引路線；後台圖標＝盾牌＋十字(顏色與形狀都與病人端不同)。 */
export function ClientLogo({ size = 28 }: { size?: number }) {
  const g = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="brand-logo">
      <defs>
        <linearGradient id={g} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5db1ff" />
          <stop offset="1" stopColor="#0a58c8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${g})`} />
      <rect x="21" y="9" width="14" height="32" rx="4.5" fill="#fff" />
      <rect x="12" y="18" width="32" height="14" rx="4.5" fill="#fff" />
      <path d="M11 50c9-9 17 4 26-5s10-1 14-4" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 6" />
      <circle cx="51" cy="41" r="6.5" fill="#fff" />
      <circle cx="51" cy="41" r="2.6" fill="#0a58c8" />
    </svg>
  )
}

export function AdminLogo({ size = 28 }: { size?: number }) {
  const g = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="brand-logo">
      <defs>
        <linearGradient id={g} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8a7bff" />
          <stop offset="1" stopColor="#3a2bb0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${g})`} />
      <path d="M32 9l18 7v14c0 12-8 20-18 25C22 50 14 42 14 30V16l18-7z" fill="#fff" />
      <rect x="28" y="20" width="8" height="22" rx="2.5" fill="#4a3cc4" />
      <rect x="21" y="27" width="22" height="8" rx="2.5" fill="#4a3cc4" />
    </svg>
  )
}
