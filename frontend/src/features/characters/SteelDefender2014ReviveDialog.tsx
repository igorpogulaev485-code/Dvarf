import { useState } from 'react'
import { Button, Dialog, Field, Stack, Text } from '../../ui'
import type { SpellsState } from './spells'
import { canSpendSlot, spendSpellSlot } from '../../shared/dnd/spells'
import type { CompanionEntry } from './companions'
import {
  applySteelDefenderRevived,
  canReviveSteelDefenderWithinHour,
  clearSteelDefenderDown,
  hostHasSmithsTools,
  reviveWindowLabelRu,
} from '../../shared/dnd/artificer2014SteelDefender'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'

type Props = {
  open: boolean
  companion: CompanionEntry | null
  classEntryId: string
  featurePicks: FeaturePicksState
  toolNames: string[]
  spells: SpellsState
  hpMax: number
  onClose: () => void
  onConfirm: (input: {
    companion: CompanionEntry
    featurePicks: FeaturePicksState
    spells: SpellsState
    feedLineRu: string
  }) => void
  onToast?: (msg: string) => void
}

export function SteelDefender2014ReviveDialog({
  open,
  companion,
  classEntryId,
  featurePicks,
  toolNames,
  spells,
  hpMax,
  onClose,
  onConfirm,
  onToast,
}: Props) {
  const [slotLevel, setSlotLevel] = useState(1)

  if (!companion) return null

  const withinHour = canReviveSteelDefenderWithinHour(featurePicks, classEntryId)
  const hasTools = hostHasSmithsTools(toolNames)
  const slotOk = canSpendSlot(spells.slots, slotLevel)

  return (
    <Dialog
      open={open}
      title="Вернуть стального защитника"
      primaryLabel="Вернуть (действие)"
      secondaryLabel="Отмена"
      onSecondary={onClose}
      onPrimary={() => {
        if (!withinHour) {
          onToast?.('Час истёк — после долгого отдыха появится новый защитник')
          return
        }
        if (!hasTools) {
          onToast?.('Нужны инструменты кузнеца')
          return
        }
        const spent = spendSpellSlot(spells.slots, slotLevel)
        if (!spent.ok) {
          onToast?.(`Нет ячейки ${slotLevel} круга`)
          return
        }
        const revived = applySteelDefenderRevived(companion, hpMax)
        const nextPicks = clearSteelDefenderDown(featurePicks, classEntryId)
        onConfirm({
          companion: revived,
          featurePicks: nextPicks,
          spells: { ...spells, slots: spent.slots },
          feedLineRu: `${companion.name}: возврат через 1 мин. с полными хитами (${hpMax}) · ячейка ${slotLevel} круга`,
        })
      }}
    >
      <Stack gap={12}>
        <Text tone="muted">{reviveWindowLabelRu(featurePicks, classEntryId)}</Text>
        <Text>
          Действием: инструменты кузнеца + одна ячейка заклинания 1+ круга. Через 1 минуту защитник
          с полными хитами.
        </Text>
        <Text tone="muted">
          Инструменты кузнеца: {hasTools ? 'есть' : 'не найдены в владениях листа'}
        </Text>
        <Field label="Ячейка">
          <div className="sheet-chip-row">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                type="button"
                className={`sheet-chip${slotLevel === lvl ? ' is-on' : ''}`}
                disabled={!canSpendSlot(spells.slots, lvl)}
                onClick={() => setSlotLevel(lvl)}
              >
                {lvl} круг
              </button>
            ))}
          </div>
        </Field>
        {!withinHour ? (
          <Text tone="muted">Используй долгий отдых, чтобы получить нового защитника.</Text>
        ) : null}
        {!slotOk ? <Text tone="muted">Нет свободной ячейки выбранного круга.</Text> : null}
        <Button type="button" variant="ghost" onClick={onClose}>
          Закрыть
        </Button>
      </Stack>
    </Dialog>
  )
}