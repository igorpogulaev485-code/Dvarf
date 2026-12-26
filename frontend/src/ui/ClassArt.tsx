import { getClassSymbolInner } from './classSpriteSymbols'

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

/** Гравюра класса: stroke currentColor, цвет accent; маска на .plaque-art в CSS. */
export function ClassArt({ className, size = 'large', classNameWrap = '' }: ClassArtProps) {
  const symbolId = resolveClassSymbolId(className)
  if (!symbolId) return null

  const inner = getClassSymbolInner(symbolId)
  if (!inner) return null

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
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: inner }}
      />
    </span>
  )
}