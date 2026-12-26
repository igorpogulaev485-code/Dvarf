type Props = {
  label: string
  active?: boolean
  onClick?: () => void
}

/** Компактный переключатель сцены листа (вторичный к play-desk mode tabs). */
export function SheetSceneChip({ label, active = false, onClick }: Props) {
  return (
    <button
      type="button"
      className={`ui-chip ui-sheet-scene-chip${active ? ' is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {label}
    </button>
  )
}