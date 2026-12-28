export type AppearanceFontId =
  | 'antiqua'
  | 'grotesk'
  | 'ustav'
  | 'pischaya'
  | 'rukopis'
  | 'tablichnaya'

type AppearanceFontSwatchProps = {
  id: AppearanceFontId
  name: string
  display: string
  ui: string
  selected?: boolean
  onSelect?: (id: AppearanceFontId) => void
}

/** Плитка шрифтовой пары оформления. */
export function AppearanceFontSwatch({
  id,
  name,
  display,
  ui,
  selected = false,
  onSelect,
}: AppearanceFontSwatchProps) {
  return (
    <button
      type="button"
      className={`ui-font-swatch${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      data-font={id}
      onClick={() => onSelect?.(id)}
    >
      <span className="ui-font-swatch__sample" style={{ fontFamily: `"${display}", serif` }}>
        Аа
      </span>
      <span className="ui-font-swatch__name">{name}</span>
      <span className="ui-font-swatch__meta">
        {display.replace('IBM ', '')} + {ui.replace('IBM ', '')}
      </span>
    </button>
  )
}
