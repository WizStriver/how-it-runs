import type { CSSProperties } from 'react'

const paths = {
  sun: 'M12 7.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 1 1 0-9z M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5',
  moon: 'M20.5 14.3A8.8 8.8 0 0 1 9.7 3.5a9 9 0 1 0 10.8 10.8z',
  lab: 'M4 20V5h15 M7 15l4-5 3 2 6-8',
  book: 'M3 5c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2z M12 7v14',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  external: 'M6 18 18 6 M7 6h11v11',
  down: 'm6 9 6 6 6-6',
  chevron: 'm9 5 7 7-7 7',
  play: 'm8 5 11 7-11 7z',
  pause: 'M8 5v14m8-14v14',
  back: 'M5 5v14m13-14L8 12l10 7z',
  next: 'M19 5v14M6 5l10 7-10 7z',
  restart: 'M3 11a9 9 0 1 1 2 7 M3 4v7h7',
  layers: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  sliders: 'M4 7h6m4 0h6M4 17h10m4 0h2 M10 4v6m6 4v6',
  scan: 'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5 M9 12h6m-3-3v6',
  terminal: 'm4 7 5 5-5 5m8 0h8',
  close: 'm6 6 12 12 M18 6 6 18',
  github:
    'M9 21v-3c-4 1-4-2-6-2m12 5v-3c0-1 0-2-1-2 4-.5 6-2.5 6-6 0-1.5-.5-3-1.5-4 .2-1 .2-2-.2-3-2 0-3.5 1.2-4 1.5a10 10 0 0 0-5 0c-.5-.3-2-1.5-4-1.5-.4 1-.4 2-.2 3C4.2 7 4 8.5 4 10c0 3.5 2 5.5 6 6-1 0-1 1-1 2',
  message: 'M4 4h16v13H9l-5 4z',
  check: 'm4 12 5 5L20 6',
  route: 'M5 18v-4c0-3 3-4 7-4s7-1 7-5 M3 18h4v4H3z M17 2h4v4h-4z',
  target:
    'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  menu: 'M4 6h16M4 12h16M4 18h16',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 6v6l4 2',
} as const

export function Icon({
  name,
  size = 18,
  style,
}: {
  name: keyof typeof paths
  size?: number
  style?: CSSProperties
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  )
}
