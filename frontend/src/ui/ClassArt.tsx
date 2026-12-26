import { useId } from 'react'

/** Маппинг RU/EN названий класса → symbol id в classes-sprite.svg */
const CLASS_SYMBOL: Array<{ test: RegExp; id: string }> = [
  { test: /artificer|изобретател/i, id: 'cls-artificer' },
  { test: /barbarian|варвар/i, id: 'cls-barbarian' },
  { test: /bard|бард/i, id: 'cls-bard' },
  { test: /cleric|жрец/i, id: 'cls-cleric' },
  { test: /druid|друид/i, id: 'cls-druid' },
  { test: /fighter|воин/i, id: 'cls-fighter' },
  { test: /monk|монах/i, id: 'cls-monk' },
  { test: /paladin|паладин/i, id: 'cls-paladin' },
  { test: /ranger|следопыт/i, id: 'cls-ranger' },
  { test: /rogue|плут/i, id: 'cls-rogue' },
  { test: /sorcerer|чародей/i, id: 'cls-sorcerer' },
  { test: /warlock|колдун/i, id: 'cls-warlock' },
  { test: /wizard|волшебник/i, id: 'cls-wizard' },
]

export function resolveClassSymbolId(className?: string | null): string | null {
  const raw = (className ?? '').trim()
  if (!raw) return null
  const hit = CLASS_SYMBOL.find((row) => row.test.test(raw))
  return hit?.id ?? null
}

type ClassArtProps = {
  className?: string | null
  /** Large tile ~64px; compact ~28px; medium uses large art height. */
  size?: 'large' | 'compact'
  classNameWrap?: string
}

/** Гравюра класса: stroke currentColor, цвет accent, маска plaque-art. */
export function ClassArt({ className, size = 'large', classNameWrap = '' }: ClassArtProps) {
  const symbolId = resolveClassSymbolId(className)
  const maskId = useId()
  if (!symbolId) return null

  const dim = size === 'compact' ? 28 : 64

  return (
    <span
      className={`ui-class-art ui-class-art--${size} ${classNameWrap}`.trim()}
      aria-hidden="true"
    >
      <svg
        className="ui-class-art__svg"
        width={dim}
        height={dim}
        viewBox="0 0 96 96"
        role="presentation"
      >
        <defs>
          <linearGradient id={maskId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#000" stopOpacity="0" />
            <stop offset="42%" stopColor="#000" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#000" stopOpacity="1" />
          </linearGradient>
          <mask id={`${maskId}-m`}>
            <rect width="96" height="96" fill={`url(#${maskId})`} />
          </mask>
        </defs>
        <use href={`#${symbolId}`} mask={`url(#${maskId}-m)`} stroke="currentColor" fill="none" />
      </svg>
    </span>
  )
}