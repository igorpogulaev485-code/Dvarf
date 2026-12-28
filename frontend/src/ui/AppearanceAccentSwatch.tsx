export type AppearanceAccentId =
  | 'copper'
  | 'foliage'
  | 'bordeaux'
  | 'ink'
  | 'cobalt'
  | 'ochre'

export const ACCENT_SWATCHES: {
  id: AppearanceAccentId
  name: string
  ability: string
  hex: string
  token: string
}[] = [
  { id: 'copper', name: 'Медь', ability: 'СИЛ', hex: '#9E4B28', token: 'var(--swatch-accent-copper)' },
  { id: 'foliage', name: 'Листва', ability: 'МДР', hex: '#4E5D34', token: 'var(--swatch-accent-foliage)' },
  { id: 'bordeaux', name: 'Бордо', ability: 'ХАР', hex: '#8C3240', token: 'var(--swatch-accent-bordeaux)' },
  { id: 'ink', name: 'Чернила', ability: 'ИНТ', hex: '#34475E', token: 'var(--swatch-accent-ink)' },
  { id: 'cobalt', name: 'Кобальт', ability: 'ЛОВ', hex: '#2E5E8A', token: 'var(--swatch-accent-cobalt)' },
  { id: 'ochre', name: 'Охра', ability: 'ТЕЛ', hex: '#946B24', token: 'var(--swatch-accent-ochre)' },
]

type AppearanceAccentSwatchProps = {
  id: AppearanceAccentId
  name: string
  ability: string
  hex: string
  color: string
  selected?: boolean
  /** Растягивается по колонке сетки. */
  fluid?: boolean
  onSelect?: (id: AppearanceAccentId) => void
}

/** Плитка выбора акцента оформления. */
export function AppearanceAccentSwatch({
  id,
  name,
  ability,
  hex,
  color,
  selected = false,
  fluid = false,
  onSelect,
}: AppearanceAccentSwatchProps) {
  return (
    <button
      type="button"
      className={`ui-accent-swatch${fluid ? ' ui-accent-swatch--fluid' : ''}${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onSelect?.(id)}
    >
      <span className="ui-accent-swatch__dot" style={{ background: color }} />
      <span>
        <span className="ui-accent-swatch__name">{name}</span>
        <span className="ui-accent-swatch__meta">
          {ability} · {hex}
        </span>
      </span>
    </button>
  )
}
