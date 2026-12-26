import type { ReactNode } from 'react'
import { StatTile } from '../StatTile'

export type AbilityStatTileProps = {
  ability: 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
  value: ReactNode
  label: ReactNode
  className?: string
}

/** Плитка характеристики на листе v2: цвет ability variant A через data-ability. */
export function AbilityStatTile({ ability, value, label, className = '' }: AbilityStatTileProps) {
  return (
    <div
      className={`ui-sheet-ability ui-stat-tile ${className}`.trim()}
      data-ability={ability}
    >
      <StatTile value={value} label={label} />
    </div>
  )
}