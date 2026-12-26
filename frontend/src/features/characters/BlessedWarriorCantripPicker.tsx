/** Pick 2 cleric cantrips for TCE Blessed Warrior (2014 create / level-up wizard). */

import {
  getFeaturePickList,
  toggleFeaturePickInList,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import {
  BLESSED_WARRIOR_CANTRIPS_ID,
  BLESSED_WARRIOR_LIMIT,
  blessedWarriorCantripOptions,
} from './blessedWarrior'
import { Stack, Text } from '../../ui'

type Props = {
  classEntryId: string
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
}

export function BlessedWarriorCantripPicker({
  classEntryId,
  featurePicks,
  onFeaturePicksChange,
}: Props) {
  const selected = getFeaturePickList(featurePicks, classEntryId, BLESSED_WARRIOR_CANTRIPS_ID)
  const options = blessedWarriorCantripOptions()

  return (
    <Stack gap={10}>
      <Text tone="muted">
        Благословенный воин: выбери {BLESSED_WARRIOR_LIMIT} заговора жреца (Харизма, вне лимита
        паладина).
      </Text>
      <div className="chip-row">
        {options.map((row) => {
          const on = selected.includes(row.id)
          return (
            <button
              key={row.id}
              type="button"
              className={`sheet-chip${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => {
                onFeaturePicksChange(
                  toggleFeaturePickInList(
                    featurePicks,
                    classEntryId,
                    BLESSED_WARRIOR_CANTRIPS_ID,
                    row.id,
                    BLESSED_WARRIOR_LIMIT,
                  ),
                )
              }}
            >
              {row.label}
            </button>
          )
        })}
      </div>
      <Text tone="muted">
        Выбрано {selected.length}/{BLESSED_WARRIOR_LIMIT}
      </Text>
    </Stack>
  )
}