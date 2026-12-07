import type { SVGProps } from 'react'

/** SF Symbols 風格內嵌 SVG 圖示(2px 線寬、圓角端點)；預設為裝飾圖示(aria-hidden)。 */
const ICON_PATHS = {
  chat: [
    'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z',
  ],
  list: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4.5 6h.01', 'M4.5 12h.01', 'M4.5 18h.01'],
  map: ['M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4z', 'M9 4v13', 'M15 6.5v13'],
  book: ['M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16z', 'M20 19v2H6.5'],
  person: ['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  help: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 8v5', 'M12 16.5h.01'],
  close: ['M18 6 6 18', 'M6 6l12 12'],
  arrowUp: ['M12 19V5', 'M5 12l7-7 7 7'],
  chevronRight: ['M9 6l6 6-6 6'],
  chevronLeft: ['M15 6l-6 6 6 6'],
  chevronDown: ['M6 9l6 6 6-6'],
  arrowRight: ['M5 12h14', 'M13 5l7 7-7 7'],
  zoomIn: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35', 'M11 8v6', 'M8 11h6'],
  zoomOut: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35', 'M8 11h6'],
  reset: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  focus: ['M12 2v4', 'M12 18v4', 'M2 12h4', 'M18 12h4', 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z'],
  compass: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z'],
  check: ['M5 13l4 4L19 7'],
  checkCircle: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M8.5 12.5l2.5 2.5 5-5'],
  alertCircle: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 8v4', 'M12 16h.01'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z', 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z'],
  clock: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 7v5l3.5 2'],
  ticket: ['M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 0 0 3V15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a1.5 1.5 0 0 0 0-3V9z', 'M9 7v10'],
  mapPin: ['M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 1 1 13 0c0 5.3-6.5 11-6.5 11z', 'M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  navigation: ['M3 11l18-8-8 18-2.5-7.5L3 11z'],
  layers: ['M12 3l9 4.5-9 4.5-9-4.5L12 3z', 'M3 12l9 4.5 9-4.5', 'M3 16.5L12 21l9-4.5'],
  accessibility: ['M12 5a1.75 1.75 0 1 0 0-3.5A1.75 1.75 0 0 0 12 5z', 'M5 8.5h14', 'M12 8.5V14l-3.5 6.5', 'M12 14l3.5 6.5'],
  hospital: ['M12 6v12', 'M6 12h12'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
  building: ['M4 21h16', 'M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16', 'M10 9h.01', 'M14 9h.01', 'M10 13h.01', 'M14 13h.01', 'M10 21v-4h4v4'],
  shield: ['M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z', 'M9.5 12l1.8 1.8 3.7-3.8'],
  sliders: ['M4 7h10', 'M18 7h2', 'M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0z', 'M4 17h4', 'M12 17h8', 'M8 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0z'],
  history: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5', 'M12 7v5l3 2'],
  bell: ['M18 8a6 6 0 1 0-12 0c0 7-3 8.5-3 8.5h18s-3-1.5-3-8.5', 'M10.3 20a2 2 0 0 0 3.4 0'],
  userEdit: ['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 20.5a7 7 0 0 1 9-6.7', 'M16.5 14.5l3 3L15 22h-3v-3l4.5-4.5z'],
  landmark: ['M4 21h16', 'M5 10h14', 'M7 10v8', 'M12 10v8', 'M17 10v8', 'M12 3l8 4H4l8-4z'],
  info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'],
  compose: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z'],
  inbox: ['M3 13l2.5-8h13L21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6z', 'M3 13h5l2 3h4l2-3h5'],
} as const

export type IconName = keyof typeof ICON_PATHS

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  name: IconName
  size?: number
}

export function Icon({ name, size = 20, className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className ? `icon ${className}` : 'icon'}
      {...rest}
    >
      {ICON_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
