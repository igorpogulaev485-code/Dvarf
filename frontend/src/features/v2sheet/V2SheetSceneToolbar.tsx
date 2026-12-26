import { Button, ScrollRow, SegmentedControl } from '../../ui'
import { SceneTurnControls } from '../characters/SceneTurnControls'
import { openDiceJournal } from '../diceRoller'
import { usesHeroicInspiration } from '../../shared/dnd/heroicInspiration'
import {
  MODE_LABELS,
  MODE_SHORT_LABELS,
  modeUsesSpellSplit,
  type PlayDeskMode,
} from '../characters/playDeskUi'
import type { SheetModel } from '../characters/minimalSheet/sheetModel'
import { useShellMode } from '../v2shell/useShellMode'

type Props = {
  model: SheetModel
}

export function V2SheetSceneToolbar({ model }: Props) {
  const mode = model.draft.sheetUi.deskMode as PlayDeskMode
  const edition = model.baseCharacter?.rules_edition ?? model.rulesEdition
  const shell = useShellMode(undefined, { desk: true })
  const sceneLabel = (id: (typeof MODE_LABELS)[number]['id'], full: string) => {
    if (shell !== 'phone') return full
    if (id === 'features') return 'Черты'
    return MODE_SHORT_LABELS[id]
  }

  return (
    <div className="v2-sheet-toolbar" data-onboarding="desk-modes">
      <ScrollRow className="v2-sheet-toolbar__scenes">
        <SegmentedControl
          aria-label="Сцены листа"
          className="v2-sheet-scenes-segmented"
          value={mode}
          onChange={(id) => model.setDeskMode(id)}
          size="sm"
          options={MODE_LABELS.map(({ id, label }) => ({
            id,
            label: sceneLabel(id, label),
            testId: `v2-desk-mode-${id}`,
          }))}
        />
      </ScrollRow>
      <div className="v2-sheet-toolbar__tools" role="group" aria-label="Броски и ход">
        {(
          [
            ['normal', 'норм'],
            ['advantage', 'преим.'],
            ['disadvantage', 'помеха'],
          ] as const
        ).map(([rollMode, label]) => (
          <Button
            key={rollMode}
            type="button"
            variant={model.deskRollMode === rollMode ? 'primary' : 'secondary'}
            aria-pressed={model.deskRollMode === rollMode}
            onClick={() => model.setDeskRollMode(rollMode)}
          >
            {label}
          </Button>
        ))}
        {typeof model.luckyPointsRemaining === 'function' && model.luckyPointsRemaining() > 0 ? (
          <Button
            type="button"
            variant={model.luckyRollArmed ? 'primary' : 'secondary'}
            onClick={() => model.setLuckyRollArmed?.(!model.luckyRollArmed)}
          >
            удача {model.luckyPointsRemaining()}
          </Button>
        ) : null}
        {usesHeroicInspiration(edition) ? (
          model.draft.inspiration ? (
            <Button type="button" variant="secondary" data-testid="heroic-inspiration-status">
              {shell === 'phone' ? 'героич.' : 'героич. вдохн.'}
            </Button>
          ) : null
        ) : model.draft.inspiration || model.inspirationRollArmed ? (
          <Button
            type="button"
            variant={model.inspirationRollArmed ? 'primary' : 'secondary'}
            onClick={() => {
              if (model.inspirationRollArmed) {
                model.setInspirationRollArmed?.(false)
                return
              }
              if (!model.draft.inspiration) {
                model.onToast?.('Нет вдохновения')
                return
              }
              model.setInspirationRollArmed?.(true)
            }}
          >
            {shell === 'phone' ? 'вдохн.' : 'вдохновение'}
          </Button>
        ) : null}
        <Button type="button" variant="ghost" onClick={() => openDiceJournal(model.character.id)}>
          броски
          {model.draft.sheetUi.rollHistory.length > 0
            ? ` ${Math.min(model.draft.sheetUi.rollHistory.length, 99)}`
            : ''}
        </Button>
        <SceneTurnControls
          showValueTips={Boolean(model.showValueTips)}
          className="scene-turn-controls scene-turn-controls--v2"
          buttonClassName="ui-button ui-button--ghost ui-button--sm"
        />
        {modeUsesSpellSplit(mode) ? (
          <Button
            type="button"
            variant={model.deskSplit ? 'primary' : 'secondary'}
            aria-pressed={model.deskSplit}
            onClick={() => model.patchSheetUi({ deskSplit: !model.draft.sheetUi.deskSplit })}
          >
            Магия
          </Button>
        ) : null}
      </div>
    </div>
  )
}