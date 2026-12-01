/**
 * Ki combat collapse mirrors Channel Divinity.
 * Run: npx tsx frontend/src/shared/dnd/monkKiSpend.selfcheck.ts
 */
import assert from 'node:assert/strict'
import {
  isCombatKiSpendOptionFeature,
  isKiPoolTrackerFeatureId,
  listKiSpendOptions,
} from './monkKiSpend.ts'
import {
  isCombatChannelDivinityOptionFeature,
  isChannelDivinityTrackerFeatureId,
} from './channelDivinitySpend.ts'
import { unlockFeaturesForClasses } from './classFeatures.ts'
import { createClassLevel } from './classLevels.ts'

assert.equal(isKiPoolTrackerFeatureId('ki'), true)
assert.equal(isKiPoolTrackerFeatureId('perfect_self'), true)
assert.equal(isKiPoolTrackerFeatureId('flurry_of_blows'), false)

assert.equal(isChannelDivinityTrackerFeatureId('channel_divinity'), true)
assert.equal(isChannelDivinityTrackerFeatureId('turn_undead'), false)

const monkId = 'm1'
const unlocked = unlockFeaturesForClasses({
  classes: [
    createClassLevel({
      id: monkId,
      name: 'Монах',
      level: 9,
      subclass_name: 'Путь тени',
    }),
  ],
  characterLevel: 9,
  subclassSlugByEntryId: { [monkId]: 'way_of_shadow' },
})

const combatChips = unlocked.filter((feature) => {
  if (!feature.name_ru.trim()) return false
  if (feature.kind === 'passive') return false
  if (isCombatKiSpendOptionFeature(feature)) return false
  if (isCombatChannelDivinityOptionFeature(feature)) return false
  const explicit =
    feature.kind === 'action' ||
    feature.kind === 'bonus' ||
    feature.kind === 'reaction'
      ? feature.kind
      : null
  if (!explicit && feature.kind !== 'resource') return false
  return true
})

assert.ok(
  combatChips.some((row) => row.id === 'ki'),
  'parent Ци chip stays',
)
assert.ok(
  !combatChips.some((row) => row.id.startsWith('shadow_arts_')),
  'shadow arts collapsed into dialog',
)
assert.ok(
  !combatChips.some((row) => row.id === 'flurry_of_blows'),
  'flurry collapsed into dialog',
)

const options = listKiSpendOptions(unlocked)
assert.ok(
  options.some((row) => row.featureId.startsWith('shadow_arts_') && row.cost === 2),
  'dialog lists shadow arts at 2 ki',
)
assert.ok(
  options.some((row) => row.featureId === 'flurry_of_blows' && row.cost === 1),
  'dialog lists flurry at 1 ki',
)

assert.equal(
  isCombatChannelDivinityOptionFeature({
    id: 'turn_undead',
    resource: { pool_id: 'channel_divinity' },
  }),
  true,
  'turn undead is a CD option chip to hide',
)
assert.equal(
  isCombatChannelDivinityOptionFeature({
    id: 'channel_divinity',
    resource: { pool_id: 'channel_divinity' },
  }),
  false,
  'CD tracker stays',
)

console.log('monkKiSpend.selfcheck: ok')
