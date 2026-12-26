import { Button } from '../../ui'

type Props = {
  classicLabel: string
  onClassic: () => void
  onLobby: () => void
}

/** Действия, которые на Wave A живут в sheet-topbar; в v2 — под шапкой оболочки. */
export function V2SheetChromeActions({ classicLabel, onClassic, onLobby }: Props) {
  return (
    <div className="v2-sheet-chrome" data-onboarding="sheet-chrome">
      <div className="v2-sheet-chrome__actions">
        <button type="button" className="v2-sheet-chrome__link" onClick={onClassic}>
          {classicLabel}
        </button>
        <Button type="button" variant="ghost" onClick={onLobby}>
          В лобби
        </Button>
      </div>
    </div>
  )
}