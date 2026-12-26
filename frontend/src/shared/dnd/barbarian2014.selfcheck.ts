/** Narrow checks for 2014 barbarian data slice. npx tsx src/shared/dnd/barbarian2014.selfcheck.ts */
import barbarianPack from './data/barbarian_2014.json'
import { B04_BUFF_SPEC_BUILDERS } from './b04BuffSpecs.ts'
import {
  barbarianSubclassRaceError,
  GIANT_LANGUAGE_RU,
} from './barbarianSubclassRules.ts'
import {
  resourceIsUnlimited,
  unlockFeaturesForClasses,
} from './classFeatures.ts'
import { desiredResourcesFromFeatures } from './featureResources.ts'
import { syncPrimalChampion } from './primalChampion.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const totem = barbarianPack.subclasses.path_of_the_totem_warrior.find(
  (row) => row.id === 'totem_spirit',
)
assert(totem?.choice?.options?.includes('elk'), 'totem elk option')
assert(totem?.choice?.options?.includes('tiger'), 'totem tiger option')

const fury = barbarianPack.subclasses.path_of_the_zealot.find((row) => row.id === 'divine_fury')
assert(fury?.choice?.options?.includes('radiant'), 'divine fury radiant pick')

const bolster = B04_BUFF_SPEC_BUILDERS.bolstering_magic({})
assert(bolster.mods?.every((m) => !String(m.dice).includes('d4')), 'bolstering uses d3')

const staleGrant = syncPrimalChampion(
  {
    classes: [{ id: 'b1', name: 'Варвар', catalog_id: 'barbarian', level: 20 }],
    abilities: { str: 20, con: 20 },
    primalChampion: { classEntryId: 'b1', str: 0, con: 0 },
  },
  { str: 24, con: 24 },
)
assert(staleGrant.abilities.str === 24 && staleGrant.abilities.con === 24, 'UC-05 stale grant heals')

const classRow = {
  id: 'b1',
  name: 'Варвар',
  catalog_id: null,
  level: 20,
  subclass_name: '',
  subclass_catalog_id: null,
}

const rage20 = unlockFeaturesForClasses({
  classes: [classRow],
  characterLevel: 20,
})
const rage = rage20.find((row) => row.id === 'rage')
assert(rage && resourceIsUnlimited(rage.resource, 20), 'rage unlimited at 20')
const pools = desiredResourcesFromFeatures({
  features: rage20,
  characterLevel: 20,
  classSlugByEntryId: { b1: 'barbarian' },
})
assert(pools.some((row) => row.unlimited && row.name.includes('Ярость')), 'rage pool unlimited flag')

const pounce7 = unlockFeaturesForClasses({
  classes: [{ ...classRow, level: 7 }],
  characterLevel: 7,
})
assert(pounce7.some((row) => row.id === 'instinctive_pounce'), 'instinctive pounce at 7')

assert(barbarianSubclassRaceError('path_of_the_battlerager', ['human']), 'battlerager blocks human')
assert(!barbarianSubclassRaceError('path_of_the_battlerager', ['hill_dwarf']), 'battlerager allows dwarf')

assert(GIANT_LANGUAGE_RU === 'Великаний', 'giant language label')

console.log('barbarian2014.selfcheck ok')