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
  { id: 'ink', name: 'Чернила', token: 'var(--swatch-bg-ink)' },
  { id: 'graphite', name: 'Графит', token: 'var(--swatch-bg-graphite)' },
  { id: 'night', name: 'Ночь', token: 'var(--swatch-bg-night)' },
  { id: 'oak', name: 'Дуб', token: 'var(--swatch-bg-oak)' },
  { id: 'tar', name: 'Смола', token: 'var(--swatch-bg-tar)' },
  { id: 'slate', name: 'Сланец', token: 'var(--swatch-bg-slate)' },
]

/** Все 12 подложек Figma AppearanceBgSwatch 347:822 (swatch/bg-* коллекции Color). */
export const BG_SWATCHES = [...LIGHT_BG_SWATCHES, ...DARK_BG_SWATCHES]

type AppearanceBgSwatchProps = {
  id: AppearanceBgId
  name?: string
  preview?: string
  selected?: boolean
  /** Растягивается по колонке сетки. */
  fluid?: boolean
  onSelect?: (id: AppearanceBgId) => void
}

/** Плитка превью подложки — Figma 347:822. */
export function AppearanceBgSwatch({
  id,
  name,
  preview,
  selected = false,
  fluid = false,
  onSelect,
}: AppearanceBgSwatchProps) {
  return (
    <button
      type="button"
      className={`ui-bg-swatch${fluid ? ' ui-bg-swatch--fluid' : ''}${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onClick={() => onSelect?.(id)}
    >
      <span
        className="ui-bg-swatch__preview"
        style={{ background: preview ?? `var(--swatch-bg-${id})` }}
        data-bg={id}
      >
        <span className="ui-bg-swatch__line ui-bg-swatch__line--long" />
        <span className="ui-bg-swatch__line ui-bg-swatch__line--short" />
      </span>
      <span className="ui-bg-swatch__label">{name ?? BG_SWATCHES.find((item) => item.id === id)?.name}</span>
    </button>
  )
}
