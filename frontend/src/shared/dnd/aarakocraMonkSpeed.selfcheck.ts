/**
 * Aarakocra × monk 1 × Mobile — walk/fly matrix (2014 catalog).
 * Run: npx tsx src/shared/dnd/aarakocraMonkSpeed.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveDisplayFlySpeed } from './b08RaceCombat.ts'
import { classWalkSpeedBonusFt, resolveWalkSpeedFt } from './classMovement.ts'
import type { AppliedFeatGrant } from './featGrants.ts'
import {
  raceMovementFlyEqualsWalk,
  raceMovementSpecForPicks,
  resolveRaceGrantDef,
  resolveRaceMovement,
} from './raceGrants.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
const mpmm = JSON.parse(
  readFileSync(join(root, 'backend/data/races/mpmm_race_catalog_spec.json'), 'utf8'),
)
const setting = JSON.parse(
  readFileSync(join(root, 'backend/data/races/setting_race_catalog_spec.json'), 'utf8'),
)

type Variant = 'mpmm' | 'eepc'

function raceRow(variant: Variant) {
  if (variant === 'mpmm') {
    return mpmm.races.find((r: { slug: string }) => r.slug === 'aarakocra')
  }
  return setting.races.find((r: { slug: string }) => r.slug === 'aarakocra_eepc')
}

function mobileGrant(): AppliedFeatGrant[] {
  return [
    {
      id: 'feat-mobile-test',
      featCatalogId: 'mobile-id',
      slug: 'mobile',
      nameRu: 'Подвижный',
      source: { kind: 'manual' },
      applied: {
        speedBonus: 10,
        initiativeBonus: 0,
        passiveBonus: 0,
        hpPerLevel: 0,
        acBonusDualWield: 0,
        abilityBonuses: {},
        armorProficiencies: [],
        weaponNames: [],
        skills: [],
        tools: [],
        languages: [],
        savingThrows: [],
        flags: ['mobile'],
        resource: null,
        resources: [],
        enumPicks: {},
        enumMultiPicks: {},
        expertiseSkills: [],
        naturalArmor: null,
        summaryRu: '',
        benefitsRu: '',
      },
      picks: { enumIds: {}, skills: [], tools: [], weapons: [], languages: [] },
    },
  ]
}

function resolveSpeeds(input: {
  variant: Variant
  mobile: boolean
  storedSpeed?: number | null
}) {
  const row = raceRow(input.variant)
  assert(row, `race row ${input.variant}`)
  const def = resolveRaceGrantDef({
    raceName: row.name_ru,
    catalogSlug: row.slug,
    catalogData: row,
    nameRu: row.name_ru,
  })
  assert(def, 'def')
  const movementSpec = raceMovementSpecForPicks({ def, picks: {} })
  const movement = resolveRaceMovement({ walk: def.speed, movement: movementSpec })
  const flyEqualsWalk = raceMovementFlyEqualsWalk(movementSpec)
  const classes = [{ name: 'Монах', level: 1 }]
  const monkBonus = classWalkSpeedBonusFt({
    classes,
    wearingHeavyArmor: false,
    wearingArmorOrShield: false,
    rulesEdition: '2014',
  })
  assert.equal(monkBonus, 0, 'monk 1 has no Unarmored Movement')
  const featBonus = input.mobile ? 10 : 0
  const stored = input.storedSpeed ?? def.speed + featBonus
  const walk = resolveWalkSpeedFt({
    storedSpeed: stored,
    raceSpeed: def.speed,
    classBonusFt: monkBonus,
    classBonusFtMax: monkBonus,
    featBonusFt: featBonus,
    gearBonusFt: 0,
  })
  const racialFlyEqualsWalk = flyEqualsWalk
  const fly = resolveDisplayFlySpeed({
    baseFly: flyEqualsWalk ? null : movement.fly,
    walkSpeed: walk ?? 0,
    racialFlyEqualsWalk,
    armorGate: 'medium',
  }).fly
  return { walk, fly, flyEqualsWalk, raceWalk: def.speed, stored }
}

const mpmmBare = resolveSpeeds({ variant: 'mpmm', mobile: false })
assert.deepEqual(
  { walk: mpmmBare.walk, fly: mpmmBare.fly },
  { walk: 30, fly: 30 },
  'MPMM monk1: walk 30 fly=walk 30',
)
const mpmmMobile = resolveSpeeds({ variant: 'mpmm', mobile: true })
assert.deepEqual(
  { walk: mpmmMobile.walk, fly: mpmmMobile.fly },
  { walk: 40, fly: 40 },
  'MPMM monk1 + Mobile: 40/40',
)

const eepcBare = resolveSpeeds({ variant: 'eepc', mobile: false })
assert.deepEqual(
  { walk: eepcBare.walk, fly: eepcBare.fly },
  { walk: 25, fly: 50 },
  'EEPC monk1: walk 25 fly 50',
)
const eepcMobile = resolveSpeeds({ variant: 'eepc', mobile: true })
assert.deepEqual(
  { walk: eepcMobile.walk, fly: eepcMobile.fly },
  { walk: 35, fly: 50 },
  'EEPC monk1 + Mobile: walk 35 fly 50 unchanged',
)

// Legacy baked speed 40 without ledger — treated as manual override (explains tester 40/40).
const legacyOverride = resolveSpeeds({
  variant: 'mpmm',
  mobile: false,
  storedSpeed: 40,
})
assert.equal(legacyOverride.walk, 40, 'stale combat.speed=40 overrides race 30')
assert.equal(legacyOverride.fly, 40, 'fly tracks inflated walk when fly=walk race')

console.log('aarakocraMonkSpeed.selfcheck: ok', {
  mpmmBare,
  mpmmMobile,
  eepcBare,
  eepcMobile,
  legacyOverride,
})