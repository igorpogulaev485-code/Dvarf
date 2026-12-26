/** PHB 2014 hexblade: confirm or change Hex Warrior weapon on long rest (T-C30 A). */

import { Field, Input, Stack, Text } from '../../ui'
import {
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { HEX_WARRIOR_WEAPON_PICK } from '../../shared/dnd/warlock2014Features'

export type Warlock2014RestPanelProps = {
  classEntryId: string
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
}

export function Warlock2014HexWarriorLongRest({
  classEntryId,
  featurePicks,
  onFeaturePicksChange,
}: Warlock2014RestPanelProps) {
  const current = getFeaturePick(featurePicks, classEntryId, HEX_WARRIOR_WEAPON_PICK) ?? ''
  return (
    <Stack gap={8}>
      <Text>
        <strong>Проклятый воитель</strong>: подтверди или смени одно недвуручное оружие для атаки и
        урона от Харизмы (включая пактное оружие).
      </Text>
      <Field label="Оружие на этом продолжительном отдыхе">
        <Input
          value={current}
          onChange={(event) =>
            onFeaturePicksChange(
              setFeaturePick(
                featurePicks,
                classEntryId,
                HEX_WARRIOR_WEAPON_PICK,
                event.target.value.trim() || null,
              ),
            )
          }
          placeholder="например, рапира или имя из инвентаря"
        />
      </Field>
    </Stack>
  )
}