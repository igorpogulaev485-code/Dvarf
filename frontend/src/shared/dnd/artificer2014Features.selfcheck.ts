import assert from 'node:assert'
import {
  arcaneJoltUsesPerLongRest,
  armorPartInfusionSlotsMax,
  artificerCantripsAtLevel,
  battleReadyAttackAbility,
  eldritchCannonStats2014,
  infusionKnownRequiredAtLevel,
  replicateSlugAlreadyKnown,
  steelDefenderStats2014,
  substituteArtificerSpecialistTools,
} from './artificer2014Features.ts'
import { learnReplicateMagicItem } from './infusionsActive.ts'
import { emptyFeaturePicks } from './featurePicks.ts'

assert(infusionKnownRequiredAtLevel(10) === 8, 'known infusions L10')
assert(armorPartInfusionSlotsMax(9) === 2, 'armor parts T-C39')
assert(armorPartInfusionSlotsMax(8) === 0, 'no armor parts before 9')
assert(artificerCantripsAtLevel(14) === 4, '4th cantrip at 14')

const ability = battleReadyAttackAbility({
  battleReady: true,
  weaponMagical: true,
  defaultAbility: 'str',
  str: 10,
  dex: 12,
  int: 20,
})
assert(ability === 'int', 'T-C40 int for magical')

const def = steelDefenderStats2014({
  artificerLevel: 15,
  intMod: 3,
  proficiencyBonus: 5,
})
assert(def.hp === 2 + 3 + 75, 'defender hp')
assert(def.ac === 17, 'defender ac +2 at 15')

const cannon = eldritchCannonStats2014({
  artificerLevel: 9,
  intMod: 4,
  proficiencyBonus: 4,
})
assert(cannon.explosive, 'cannon explosive 9')
assert(cannon.damageDice === '3к8', 'cannon 3d8')

assert(arcaneJoltUsesPerLongRest(4) === 4, 'jolt int mod not pb')

let picks = emptyFeaturePicks()
picks = learnReplicateMagicItem(picks, 'a1', 'infuse_item', 'bag_of_holding', 12)
assert(
  replicateSlugAlreadyKnown(picks, 'a1', 'bag_of_holding'),
  'replicate dup detect',
)

const subTools = substituteArtificerSpecialistTools({
  parentSlug: 'artificer',
  toolsFixed: ['Инструменты плотника'],
  ownedTools: ['Инструменты плотника'],
})
assert(
  subTools[0] !== 'Инструменты плотника',
  'C-142 specialist tool swap',
)

console.log('artificer2014Features.selfcheck: ok')