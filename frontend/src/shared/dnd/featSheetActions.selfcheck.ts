/**
 * Feat sheet actions after the UF-06 retest.
 * Run: npx tsx --tsconfig tsconfig.app.json src/shared/dnd/featSheetActions.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { revenantBladeAcBonus } from './b07FeatCombat.ts'
import { featResourcePools, rollAberrantFlaw } from './featActionPools.ts'
import { listDeskCombatAttacks } from '../../features/characters/kitCombatAttacks.ts'
import type { AppliedFeatGrant } from './featGrants.ts'

function grant(slug: string, flags: string[], extra?: Partial<AppliedFeatGrant['applied']>): AppliedFeatGrant {
  return {
    id: `g-${slug}`,
    featCatalogId: slug,
    slug,
    nameRu: slug,
    source: { kind: 'manual' },
    applied: {
      abilityBonuses: {},
      armorProficiencies: [],
      weaponNames: [],
      skills: [],
      tools: [],
      languages: [],
      savingThrows: [],
      initiativeBonus: 0,
      speedBonus: 0,
      passiveBonus: 0,
      hpPerLevel: 0,
      acBonusDualWield: 0,
      flags,
      resource: extra?.resource ?? null,
      resources: extra?.resources,
      unarmedDamage: extra?.unarmedDamage ?? null,
      naturalArmor: null,
      spells: [],
      expertiseSkills: [],
      benefitsRu: '',
      summaryRu: '',
      enumPicks: {},
      enumMultiPicks: {},
    },
    picks: {
      abilityKeys: {},
      enumIds: {},
      enumLists: {},
      expertiseSkills: [],
      languages: [],
      skills: [],
      tools: [],
      weapons: [],
    },
  }
}

const fade = featResourcePools(grant('fade_away', ['fade_away']))
assert.equal(fade[0]?.pool_id, 'fade_away')
assert.equal(fade[0]?.recovery, 'short_rest')

const chroma = featResourcePools(
  grant('gift_of_the_chromatic_dragon', ['gift_of_the_chromatic_dragon'], {
    resource: {
      pool_id: 'chromatic_resistance',
      pool_name_ru: 'Реактивное сопротивление',
      uses: 2,
      usesProficiencyBonus: true,
      recovery: 'long_rest',
    },
  }),
)
assert.deepEqual(
  chroma.map((row) => row.pool_id),
  ['chromatic_resistance', 'chromatic_infusion'],
)

const claws = listDeskCombatAttacks({
  weapons: [],
  martialArtsDie: null,
  hasTavernBrawler: false,
  styleIds: [],
  inventoryItems: [],
  featUnarmedDamage: '1к4',
  featUnarmedDamageType: 'рубящий',
  featUnarmedName: 'Когти',
}).find((row) => row.id === 'kit:unarmed-strike')
assert.equal(claws?.damage, '1к4')
assert.equal(claws?.damage_type, 'рубящий')
assert.equal(claws?.name, 'Когти')

const blade = grant('revenant_blade', ['revenant_blade'])
assert.equal(
  revenantBladeAcBonus([blade], [
    { equipped: true, name: 'Двуклинковый скимитар', weapon_grip: 'two_hand' },
  ]),
  1,
)
assert.equal(
  revenantBladeAcBonus([blade], [{ equipped: true, name: 'Скимитар', weapon_grip: 'one_hand' }]),
  0,
)

const flaw = rollAberrantFlaw(() => 0)
assert.equal(flaw.die, 1)
assert.match(flaw.text, /боли/)

console.log('featSheetActions.selfcheck: ok')
