/**
 * Shigar-style sheet: Way of Shadow + chromatic dragonborn.
 * Run: npx tsx frontend/src/features/characters/shigarShadowBreath.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { createClassLevel } from '../../shared/dnd/classLevels.ts'
import {
  resolveClassFeatureSlug,
  unlockFeaturesForClasses,
} from '../../shared/dnd/classFeatures.ts'
import {
  desiredResourcesFromFeatures,
  syncFeatureResources,
} from '../../shared/dnd/featureResources.ts'
import {
  appendDragonbornBreathResources,
  breathWeaponResourceId,
  breathWeaponUses,
  dragonbornBreathKind,
  resolveDragonbornAncestryBreath,
} from '../../shared/dnd/o06StylesBreathInvocations.ts'
import { syncSubclassAlwaysPreparedSpells } from './subclassEffects.ts'
import { characterHasMagicSources } from './magicSources.ts'
import { emptyFeaturePicks } from '../../shared/dnd/featurePicks.ts'

const monkId = 'm1'
const classes = [
  createClassLevel({
    id: monkId,
    name: 'Монах',
    level: 9,
    subclass_name: 'Путь тени',
  }),
]
const subclassSlugByEntryId = { [monkId]: 'way_of_shadow' }

const unlocked = unlockFeaturesForClasses({
  classes,
  characterLevel: 9,
  subclassSlugByEntryId,
})
const shadowArts = unlocked.filter((row) => row.id.startsWith('shadow_arts_'))
assert.equal(shadowArts.length, 4, 'four shadow arts actions')
assert.ok(
  shadowArts.every(
    (row) => row.resource?.pool_id === 'ki' && row.resource.spend_cost === 2,
  ),
  'each shadow art costs 2 ki',
)

let desired = desiredResourcesFromFeatures({
  features: unlocked,
  characterLevel: 9,
  classSlugByEntryId: { [monkId]: resolveClassFeatureSlug('Монах') },
})
desired = appendDragonbornBreathResources({
  desired,
  raceSlug: 'dragonborn_chromatic',
  ancestryId: 'green',
  characterLevel: 9,
  proficiencyBonus: 4,
  ftdAllowed: null,
})
const resources = syncFeatureResources([], desired)
assert.ok(
  resources.some((row) => row.id.includes(':ki:') && row.max === 9),
  'ki pool max 9',
)
const breathId = breathWeaponResourceId()
const breath = resources.find((row) => row.id === breathId)
assert.ok(breath, 'breath pool seeded')
assert.equal(
  breath?.max,
  breathWeaponUses({ kind: 'ftd', proficiencyBonus: 4 }),
  'FTD breath uses = PB',
)
assert.ok(
  !resources.some((row) => row.id.includes(':shadow_arts:')),
  'no stale shadow_arts pool',
)

const ancestry = resolveDragonbornAncestryBreath({
  raceSlug: 'dragonborn_chromatic',
  ancestryId: 'green',
})
assert.equal(dragonbornBreathKind('dragonborn_chromatic'), 'ftd')
assert.equal(ancestry?.damage, 'яд')
assert.equal(ancestry?.shape, 'line')

// Missing pool must not be treated as 0 left for UI (formula full uses).
const missingPoolLeft = breathWeaponUses({ kind: 'ftd', proficiencyBonus: 4 })
assert.ok(missingPoolLeft > 0, 'full uses when pool missing')

const grant = {
  catalogId: 'x',
  slug: 'way_of_shadow',
  parentSlug: 'monk',
  classEntryId: monkId,
  skills: [] as string[],
  tools: [] as string[],
  languages: [] as string[],
  armorKeys: [] as string[],
  weaponKeys: [] as string[],
  weaponExtras: [] as string[],
  picks: {},
  caster: null,
  grantedSpellIds: [] as string[],
  alwaysPreparedSpells: [] as Array<{ name: string; level: number }>,
}
const synced = syncSubclassAlwaysPreparedSpells({
  draft: {
    identity: {} as never,
    skills: {},
    classGrants: [],
    subclassGrants: [grant],
    subclassTransitions: [],
    raceGrant: null,
    companions: [],
    textBlocks: [],
    spells: {
      known: [],
      slots: {},
      prepared: [],
      pact_slots: null,
      max_prepared: null,
      casting_ability: null,
      has_spell_focus: false,
      has_component_pouch: false,
    },
  },
  maxSpellLevel: 0,
  classLevelByEntryId: { [monkId]: 9 },
  featurePicks: emptyFeaturePicks(),
})
assert.ok(
  synced.spells.known.some((spell) => /малая иллюзия/i.test(spell.name)),
  'Minor Illusion granted',
)
assert.ok(
  characterHasMagicSources({
    classes,
    known: [],
    subclassSlugs: ['way_of_shadow'],
  }),
  'magic panel for shadow before known sync',
)

console.log('shigarShadowBreath.selfcheck: ok')
