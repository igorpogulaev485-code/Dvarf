export type AppearanceBgId =
  | 'parchment'
  | 'ivory'
  | 'linen'
  | 'stone'
  | 'moss'
  | 'azure'
  | 'ink'
  | 'graphite'
  | 'night'
  | 'oak'
  | 'tar'
  | 'slate'

export const LIGHT_BG_SWATCHES: { id: AppearanceBgId; name: string; token: string }[] = [
  { id: 'parchment', name: 'Пергамент', token: 'var(--swatch-bg-parchment)' },
  { id: 'ivory', name: 'Слоновая кость', token: 'var(--swatch-bg-ivory)' },
  { id: 'linen', name: 'Лён', token: 'var(--swatch-bg-linen)' },
  { id: 'stone', name: 'Камень', token: 'var(--swatch-bg-stone)' },
  { id: 'moss', name: 'Мох', token: 'var(--swatch-bg-moss)' },
  { id: 'azure', name: 'Лазурь', token: 'var(--swatch-bg-azure)' },
]

export const DARK_BG_SWATCHES: { id: AppearanceBgId; name: string; token: string }[] = [
  { id: 'ink', name: 'Чернила', token: '#0A0A0A' },
  { id: 'graphite', name: 'Графит', token: '#161618' },
  { id: 'night', name: 'Ночь', token: '#0d1119' },
  { id: 'oak', name: 'Дуб', token: '#17130f' },
  { id: 'tar', name: 'Смола', token: '#110e0c' },
  { id: 'slate', name: 'Сланец', token: '#14171c' },
]

type AppearanceBgSwatchProps = {
  id: AppearanceBgId
  name: string
  preview: string
  selected?: boolean
  onSelect?: (id: AppearanceBgId) => void
}

/** Плитка превью подложки. */
export function AppearanceBgSwatch({
  id,
  name,
  preview,
  selected = false,
  onSelect,
}: AppearanceBgSwatchProps) {
  return (
    <button
      type="button"
      className={`ui-bg-swatch${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onSelect?.(id)}
    >
      <span
        className="ui-bg-swatch__preview"
        style={{ background: preview }}
        data-bg={id}
      >
        <span className="ui-bg-swatch__line ui-bg-swatch__line--long" />
        <span className="ui-bg-swatch__line ui-bg-swatch__line--short" />
      </span>
      <span className="ui-bg-swatch__label">{name}</span>
    </button>
  )
}
