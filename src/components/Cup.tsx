import { useId, type CSSProperties } from 'react'

/** A cup in profile. `--level` (0 to 1) on the cup or an ancestor sets how full it is. */
export function Cup({ className, level }: { className?: string, level?: number }) {
  const inside = useId()
  return (
    <svg className={className} viewBox="0 0 64 56" fill="none" aria-hidden="true"
      style={level === undefined ? undefined : { '--level': level } as CSSProperties}>
      <clipPath id={inside}><path d="M10 14h36v14a18 18 0 0 1-36 0z" /></clipPath>
      <path d="M10 14h36v14a18 18 0 0 1-36 0z" fill="var(--cup, #fffdf6)" />
      <g clipPath={`url(#${inside})`}>
        <g style={{ transform: 'translateY(calc((1 - var(--level, 0)) * 34px))', transition: 'transform .25s ease-out' }}>
          <rect x="8" y="16" width="40" height="34" fill="#6f3413" />
          <rect x="8" y="14" width="40" height="3.5" fill="#c98342" />
        </g>
      </g>
      <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 14h36v14a18 18 0 0 1-36 0z" />
        <path d="M46 19h3a7.5 7.5 0 0 1 0 15h-4" />
        <path d="M9 52h38" />
      </g>
    </svg>
  )
}
