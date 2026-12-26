import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  className?: string
}

/** Сетка боевых метрик (КД, скорость, инициатива) на листе v2. */
export function SheetVitalsGrid({ children, className = '' }: Props) {
  return <div className={`ui-sheet-vitals ${className}`.trim()}>{children}</div>
}