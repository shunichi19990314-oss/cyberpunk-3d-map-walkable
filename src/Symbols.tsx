import { Anchor, Factory, Martini, RadioTower } from 'lucide-react'
import type { District } from './districts'

export function CityMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 54 46" fill="currentColor">
      <path d="M0 43 12 3h10L10 43H0Zm15 0 9-30 6 13-5 17H15Zm29 0H34L17 3h11l16 40Zm-4-14-6-14 4-12h10l-8 26ZM43 36l3-9h8l-3 9h-8Z" />
    </svg>
  )
}

export function DistrictIcon({ id }: { id: District['key'] }) {
  const spec = { size: 21, strokeWidth: 2.2, 'aria-hidden': true }
  if (id === 'central')
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2 21V9h5v12H2Zm7 0V4l7-2v19H9Zm9 0V8l4 2v11h-4Z" />
        <path d="M11 6h3m-3 3h3m-3 3h3m-3 3h3" stroke="var(--icon-cut)" strokeWidth="1.3" />
      </svg>
    )
  if (id === 'neon') return <Martini {...spec} />
  if (id === 'north') return <RadioTower {...spec} />
  if (id === 'harbor') return <Factory {...spec} />
  if (id === 'bay') return <Anchor {...spec} />
  return (
    <svg
      aria-hidden="true"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2.45"
      strokeLinejoin="round"
    >
      <path d="M1 4q11 2.5 22 0M2.5 10h19M7 6 5.4 22M17 6l1.6 16M12 5v5M4 21h3m10 0h3" />
    </svg>
  )
}

export function MouseKey({ part }: { part: 'left' | 'right' | 'wheel' }) {
  return (
    <svg viewBox="0 0 18 24" fill="none" strokeWidth="1.45" aria-hidden="true" className="mouse">
      <rect x="1.7" y="1.7" width="14.6" height="20.6" rx="6.9" stroke="currentColor" />
      {part === 'wheel' ? (
        <rect fill="var(--yellow)" x="7.55" y="5" rx="1.4" width="2.9" height="6.5" />
      ) : (
        <g transform={part === 'right' ? 'translate(18,0) scale(-1,1)' : undefined}>
          <path d="M3.3 10V8.5c0-2.6 1.7-4.9 4.8-5.2V10Z" fill="var(--yellow)" />
          <path d="M1.6 11.5h14.8M9 11.5V2" stroke="currentColor" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  )
}

export function Compass({ bearing, onNorth }: { bearing: number; onNorth: () => void }) {
  const headings = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const start = Math.floor(-bearing / 5)
  return (
    <button className="compass" aria-label="北を上に戻す" title="北を上に戻す" onClick={onNorth}>
      <svg aria-hidden="true" width="352" height="48" viewBox="-176 0 352 48">
        {Array.from({ length: 39 }, (_, i) => {
          const tick = start + i - 19
          const x = (tick * 5 + bearing) * 2.36
          const main = tick % 9 === 0
          const north = tick % 72 === 0
          return (
            <g key={tick} transform={`translate(${x},0)`} fill={north ? 'var(--yellow)' : 'currentColor'}>
              {main && (
                <text x="0" y="14" textAnchor="middle" className={north ? 'n' : ''}>
                  {headings[(((tick / 9) % 8) + 8) % 8]}
                </text>
              )}
              <rect
                x={main ? -1 : -0.5}
                y={main ? 20 : tick % 3 ? 26 : 23}
                width={main ? 2 : 1}
                height={main ? 10 : tick % 3 ? 4 : 7}
                opacity={main ? 1 : 0.68}
              />
            </g>
          )
        })}
        <path d="M0 34l5 7H-5Z" fill="var(--yellow)" />
      </svg>
    </button>
  )
}
