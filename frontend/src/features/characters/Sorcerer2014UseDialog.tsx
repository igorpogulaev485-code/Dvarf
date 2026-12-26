import { useState } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import { Button, Dialog, Stack, Text } from '../../ui'
import type { SheetResource } from '../../shared/dnd/rest'
import type { SpellSlotState } from '../../shared/dnd/spells'
import {
  applySorcerer2014FeatureUse,
  type Sorcerer2014UseResult,
} from '../../shared/dnd/sorcerer2014Features'
import type { SorcererFeatureRequest } from './SorcererFeatureUseDialog'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'

type Props = {
  open: boolean
  request: SorcererFeatureRequest | null
  resources: SheetResource[]
  slots: Record<string, SpellSlotState>
  featurePicks: FeaturePicksState
  sorcererLevel: number
  hasControlledChaos?: boolean
  onConfirm: (result: Sorcerer2014UseResult) => void
  onClose: () => void
}

export function Sorcerer2014UseDialog({
  open,
  request,
  resources,
  slots,
  featurePicks,
  sorcererLevel,
  hasControlledChaos = false,
  onConfirm,
  onClose,
}: Props) {
  const [d20, setD20] = useState<number | null>(null)
  const [surgePick, setSurgePick] = useState(0)
  const [pendingRolls, setPendingRolls] = useState<number[]>([])
  const fid = request?.featureId ?? ''

  function run(extra?: Partial<Parameters<typeof applySorcerer2014FeatureUse>[0]>) {
    if (!request) return
    const result = applySorcerer2014FeatureUse({
      featureId: fid,
      classEntryId: request.classEntryId,
      classSlug: request.classSlug,
      resources,
      slots,
      featurePicks,
      sorcererLevel,
      controlledChaos: hasControlledChaos,
      d20Roll: d20 ?? undefined,
      surgeRolls: pendingRolls.length ? pendingRolls : extra?.surgeRolls,
      surgePickIndex: extra?.surgePickIndex,
      ...extra,
    })
    if (result.needsSurgePick && result.surgeRolls?.length) {
      setPendingRolls(result.surgeRolls)
      return
    }
    onConfirm(result)
    onClose()
  }

  if (!request) return null

  return (
    <Dialog
      open={open}
      title={request.name}
      primaryLabel={fid === 'wild_magic_surge' ? 'Бросить к20' : 'Готово'}
      onPrimary={() => {
        if (fid === 'wild_magic_surge') {
          if (d20 == null) {
            run({ d20Roll: undefined })
            return
          }
          run()
          return
        }
        if (pendingRolls.length >= 2) {
          run({ surgePickIndex: surgePick })
          return
        }
        run()
      }}
      secondaryLabel="Отмена"
      onSecondary={onClose}
    >
      <Stack gap={12}>
        {fid === 'wild_magic_surge' ? (
          <>
            <Text tone="muted">
              После заклинания чародея 1+ круга мастер может потребовать проверку. На к20 = 1 —
              бросок по таблице к100.
            </Text>
            <label className="feature-resource__select">
              <span className="sr-only">Результат к20</span>
              <select
                className="play-select"
                value={d20 ?? ''}
                onChange={(e) => setD20(e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">Случайный к20</option>
                {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : null}
        {pendingRolls.length >= 2 ? (
          <>
            <Text>
              Контролируемый хаос: {pendingRolls.map((n) => n.toString().padStart(2, '0')).join(' / ')}
            </Text>
            <div className="chip-row">
              {pendingRolls.map((roll, idx) => (
                <button
                  key={`${roll}-${idx}`}
                  type="button"
                  className={`sheet-chip${surgePick === idx ? ' is-on' : ''}`}
                  onClick={() => setSurgePick(idx)}
                >
                  {roll.toString().padStart(2, '0')}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {fid === 'tides_of_chaos' ? (
          <Text>{displayDiceNotation('Преимущество на один бросок до всплеска дикой магии.')}</Text>
        ) : null}
        {fid === 'controlled_chaos' ? (
          <Button type="button" onClick={() => run({ controlledChaos: true })}>
            Бросить дважды по к100
          </Button>
        ) : null}
      </Stack>
    </Dialog>
  )
}