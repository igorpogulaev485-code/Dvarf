/**
 * PHB 2014 monk «use» dialog — breath of the dragon (T-C17 damage type per use).
 */

import { useMemo, useState } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import type { SheetResource } from '../../shared/dnd/rest'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'
import {
  applyMonk2014BreathUse,
  DRAGON_DAMAGE_TYPES_2014,
  dragonDamageLabelRu,
  lastDragonDamageType2014,
  type DragonDamageType2014,
} from '../../shared/dnd/monk2014UseFeatures'
import { findFeatureResource } from '../../shared/dnd/featureResources'
import type { MonkFeatureUseResult } from '../../shared/dnd/monk2024Features'
import { monkKiSaveDc2014 } from '../../shared/dnd/monk2014Features'
import type { MonkFeatureRequest } from './Monk2024UseDialog'
import { Button, Dialog, Stack, Text } from '../../ui'

type Props = {
  open: boolean
  request: MonkFeatureRequest | null
  resources: SheetResource[]
  featurePicks: FeaturePicksState
  monkLevel: number
  wisScore: number
  proficiencyBonus: number
  onConfirm: (result: MonkFeatureUseResult) => void
  onClose: () => void
}

export function Monk2014UseDialog({
  open,
  request,
  resources,
  featurePicks,
  monkLevel,
  wisScore,
  proficiencyBonus,
  onConfirm,
  onClose,
}: Props) {
  const defaultType = lastDragonDamageType2014(
    featurePicks,
    request?.classEntryId ?? '',
  )
  const [damageType, setDamageType] = useState<DragonDamageType2014>(defaultType)

  const breathPool = useMemo(() => {
    if (!request) return null
    return findFeatureResource(
      resources,
      request.classSlug,
      'breath_of_the_dragon',
      request.classEntryId,
    )
  }, [resources, request])

  const breathLeft = breathPool ? Math.max(0, breathPool.max - breathPool.used) : 0
  const kiPool = useMemo(() => {
    if (!request) return null
    return findFeatureResource(resources, request.classSlug, 'ki', request.classEntryId)
  }, [resources, request])
  const kiLeft = kiPool ? Math.max(0, kiPool.max - kiPool.used) : 0

  const diceCount = monkLevel >= 11 ? 3 : 2
  const dieFaces = monkLevel >= 17 ? 10 : monkLevel >= 5 ? 8 : 6
  const saveDc = monkKiSaveDc2014(wisScore, proficiencyBonus)
  const payKi = breathLeft <= 0

  if (!request) return null

  function confirm() {
    const result = applyMonk2014BreathUse({
      featureId: request!.featureId,
      classEntryId: request!.classEntryId,
      classSlug: request!.classSlug,
      resources,
      featurePicks,
      monkLevel,
      wisScore,
      proficiencyBonus,
      damageType,
      payKi,
    })
    onConfirm(result)
    if (result.ok) onClose()
  }

  const canConfirm = payKi ? kiLeft >= 2 : breathLeft > 0 || kiLeft >= 2

  return (
    <Dialog
      open={open}
      title={request.name || 'Дыхание дракона'}
      size="wide"
      primaryLabel={canConfirm ? 'Применить' : 'Закрыть'}
      onPrimary={canConfirm ? confirm : onClose}
      secondaryLabel="Отмена"
      onSecondary={onClose}
    >
      <Stack gap={12}>
        <Text tone="muted">
          {displayDiceNotation(
            `Действие: конус 20 фт. или линия 30×5 фт. · ${diceCount}к${dieFaces} · спас Ловк. Сл ${saveDc}`,
          )}
        </Text>
        <Text>
          Тип урона сейчас: <strong>{dragonDamageLabelRu(damageType)}</strong>
        </Text>
        <div className="chip-row" role="group" aria-label="Тип урона дракона">
          {DRAGON_DAMAGE_TYPES_2014.map((id) => (
            <button
              key={id}
              type="button"
              className={`sheet-chip${damageType === id ? ' is-on' : ''}`}
              onClick={() => setDamageType(id)}
            >
              {dragonDamageLabelRu(id)}
            </button>
          ))}
        </div>
        <Text tone="muted">
          {breathLeft > 0
            ? `Бесплатных использований: ${breathLeft}/${breathPool?.max ?? 0} · иначе 2 ци (осталось ${kiLeft})`
            : `Бесплатные использования потрачены · нужно 2 ци (осталось ${kiLeft})`}
        </Text>
        {!canConfirm ? (
          <Text tone="danger">Не хватает ци для повторного дыхания.</Text>
        ) : null}
        {canConfirm ? (
          <Button type="button" onClick={confirm}>
            {payKi ? 'Потратить 2 ци и применить' : 'Применить (бесплатно)'}
          </Button>
        ) : null}
      </Stack>
    </Dialog>
  )
}