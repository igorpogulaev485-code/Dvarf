import { getClassSymbolInner } from './classSpriteSymbols'

/** 13 гравюр классов: RU/EN название → symbol id в classes-sprite.svg. */
export const CLASS_ARTS = [
  { id: 'cls-barbarian', name: 'Варвар', test: /barbarian|варвар/i },
  { id: 'cls-bard', name: 'Бард', test: /bard|бард/i },
  { id: 'cls-cleric', name: 'Жрец', test: /cleric|жрец/i },
  { id: 'cls-druid', name: 'Друид', test: /druid|друид/i },
  { id: 'cls-fighter', name: 'Воин', test: /fighter|воин/i },
  { id: 'cls-monk', name: 'Монах', test: /monk|монах/i },
  { id: 'cls-paladin', name: 'Паладин', test: /paladin|паладин/i },
  { id: 'cls-ranger', name: 'Следопыт', test: /ranger|следопыт/i },
  { id: 'cls-rogue', name: 'Плут', test: /rogue|плут/i },
  { id: 'cls-sorcerer', name: 'Чародей', test: /sorcerer|чародей/i },
  { id: 'cls-warlock', name: 'Колдун', test: /warlock|колдун/i },
  { id: 'cls-wizard', name: 'Волшебник', test: /wizard|волшебник/i },
  { id: 'cls-artificer', name: 'Изобретатель', test: /artificer|изобретател/i },
] as const

export function resolveClassSymbolId(className?: string | null): string | null {
  const raw = (className ?? '').trim()
  if (!raw) return null
  return CLASS_ARTS.find((row) => row.test.test(raw))?.id ?? null
}

type ClassArtProps = {
  className?: string | null
  /** Large — 64 px, compact — 26 px (Figma CharacterTile 289:732). */
  size?: 'large' | 'compact'
  classNameWrap?: string
}

/** Гравюра класса из classes-sprite.svg: viewBox 96, обводка 1.7, цвет accent. */
export function ClassArt({ className, size = 'large', classNameWrap = '' }: ClassArtProps) {
  const symbolId = resolveClassSymbolId(className)
  if (!symbolId) return null
  const inner = getClassSymbolInner(symbolId)
  if (!inner) return null
  const dim = size === 'compact' ? 26 : 64

  return (
    <span
      className={`ui-class-art ui-class-art--${size} ${classNameWrap}`.trim()}
      data-class-art={symbolId}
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
