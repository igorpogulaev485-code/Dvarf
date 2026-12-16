/**
 * B-08 acceptance selfcheck (race resists, flight gate, buff specs).
 * Run: npx tsx src/shared/dnd/b08Races.selfcheck.ts
 */
import { adjustIncomingDamage } from './damageTypes.ts'
import { buildBuffEffect } from './activeEffects.ts'
import {
  applyHalflingLuckyReroll,
  rollCheck,
} from '../../features/characters/deskRolls.ts'
import { sheetDamageProfile } from '../../features/characters/gearEffects.ts'
import {
  racialFlyBlockedByArmor,
  resolveDisplayFlySpeed,
  raceSaveAdvantageSources,
  isHalflingLuckyRace,
  hasRelentlessEndurance,
  hungryJawsTempHp,
  shifterTempHp,
  healingHandsDiceCount,
  isAasimarVgtmHealingHands,
} from './b08RaceCombat.ts'
import { resolveB08FeatureSpend } from '../../features/characters/b08FeatureSpend.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

// —— B29: flight blocked in medium/heavy ——
assert(racialFlyBlockedByArmor('medium'), 'medium blocks')
assert(racialFlyBlockedByArmor('heavy'), 'heavy blocks')
assert(!racialFlyBlockedByArmor('light'), 'light ok')
{
  const blocked = resolveDisplayFlySpeed({
    baseFly: 30,
    walkSpeed: 30,
    armorKind: 'heavy',
    applyArmorGate: true,
  })
  assert(blocked.fly === 0, `chain mail fly 0 got ${blocked.fly}`)
  assert(
    blocked.note === 'полёт недоступен в среднем/тяжёлом доспехе',
    'note present',
  )
  const free = resolveDisplayFlySpeed({
    baseFly: 30,
    walkSpeed: 30,
    armorKind: null,
    applyArmorGate: true,
  })
  assert(free.fly === 30, `no armor fly 30 got ${free.fly}`)
  const eepc = resolveDisplayFlySpeed({
    baseFly: 50,
    walkSpeed: 25,
    armorKind: 'medium',
    applyArmorGate: true,
  })
  assert(eepc.fly === 0, 'eepc 50 gated to 0')
  const aarakocraWalkFly = resolveDisplayFlySpeed({
    baseFly: 30,
    walkSpeed: 40,
    racialFlyEqualsWalk: true,
    armorKind: null,
    armorGate: 'medium',
  })
  assert(aarakocraWalkFly.fly === 40, 'racial fly tracks current walk (Mobile +10)')
}

// —— B30: dwarf/tiefling/dragonborn resists ——
{
  const dwarf = sheetDamageProfile({
    raceSlug: 'hill_dwarf',
    raceResistances: ['яд'],
  })
  const dmg = adjustIncomingDamage({
    amount: 10,
    type: 'poison',
    profile: dwarf,
  })
  assert(dmg.amount === 5, `dwarf 10 poison → 5 got ${dmg.amount}`)

  const tiefling = sheetDamageProfile({ raceSlug: 'tiefling' })
  const fire = adjustIncomingDamage({
    amount: 10,
    type: 'fire',
    profile: tiefling,
  })
  assert(fire.amount === 5, `tiefling 10 fire → 5 got ${fire.amount}`)

  const blue = sheetDamageProfile({
    raceSlug: 'dragonborn',
    ancestryDamage: 'электричество',
  })
  const bolt = adjustIncomingDamage({
    amount: 10,
    type: 'lightning',
    profile: blue,
  })
  assert(bolt.amount === 5, `blue dragonborn 10 lightning → 5 got ${bolt.amount}`)
}

{
  const adv = raceSaveAdvantageSources({ slug: 'stout_halfling', parentSlug: 'halfling' })
  assert(adv.some((row) => /испуг|отравления/i.test(row.noteRu)), 'stout brave+poison notes')
  const gnome = raceSaveAdvantageSources({ slug: 'rock_gnome', parentSlug: 'gnome' })
  assert(
    gnome.some((row) => /хитрость/i.test(row.labelRu) || /Инт\/Муд\/Хар/i.test(row.noteRu)),
    'gnome cunning',
  )
  const dwarf = raceSaveAdvantageSources({ slug: 'hill_dwarf', parentSlug: 'dwarf' })
  assert(dwarf.some((row) => /отравления/i.test(row.noteRu)), 'dwarf poison save hint')
  const duergar = raceSaveAdvantageSources({ slug: 'duergar', parentSlug: 'dwarf' })
  assert(duergar.some((row) => /иллюз/i.test(row.noteRu)), 'scag duergar hint')
  assert(!duergar.some((row) => /ошеломления/i.test(row.noteRu)), 'scag duergar is not mpmm fortitude')
  const mpmm = raceSaveAdvantageSources({ slug: 'duergar_mpmm', parentSlug: 'dwarf' })
  assert(mpmm.some((row) => /ошеломления/i.test(row.noteRu)), 'mpmm duergar fortitude')
  const defiance = raceSaveAdvantageSources({
    slug: 'kobold_defiance',
    parentSlug: 'kobold',
  })
  assert(defiance.some((row) => /неповиновение/i.test(row.labelRu)), 'kobold defiance hint')
  const autognome = raceSaveAdvantageSources({ slug: 'autognome' })
  assert(autognome.some((row) => row.against === 'paralyzed'), 'autognome paralysis hint')
  const verdan = raceSaveAdvantageSources({ slug: 'verdan' })
  assert(verdan.some((row) => row.abilityKeys?.includes('cha')), 'verdan save hint')
}

// —— B31: Lucky / Relentless / spends ——
assert(isHalflingLuckyRace('lightfoot_halfling'), 'halfling lucky')
assert(
  isHalflingLuckyRace('mark_of_healing', 'halfling'),
  'mark healing inherits Lucky via parent',
)
assert(!isHalflingLuckyRace('mark_of_shadow', 'elf'), 'shadow elf no Lucky')
assert(hasRelentlessEndurance('half_orc'), 'half-orc relentless')
assert(hasRelentlessEndurance('orc'), 'orc relentless')
{
  const nat1 = rollCheck(2, 'normal', () => 0) // always 1
  assert(nat1.die === 1, 'forced nat 1')
  const reroll = applyHalflingLuckyReroll(nat1, () => 0.99) // → 20
  assert(reroll.die === 20, `halfling reroll got ${reroll.die}`)
  assert(/удача/i.test(reroll.featLabel || ''), 'label')
}

assert(hungryJawsTempHp(3) === 3, 'hungry jaws')
assert(shifterTempHp(3) === 6, 'shifting 2×PB')
assert(healingHandsDiceCount(4) === 4, 'healing hands dice')
assert(isAasimarVgtmHealingHands('aasimar_protector'), 'protector is VGtM heal')
assert(!isAasimarVgtmHealingHands('aasimar'), 'MPMM root is not VGtM heal')

{
  const fx = buildBuffEffect({
    slug: 'celestial_revelation',
    option: 'heavenly_wings',
    casterMod: 3,
    classLevel: 5,
  })
  assert(fx?.kind === 'race', 'revelation kind race')
  assert(
    fx?.mods.some((m) => m.target === 'fly_speed' && m.condition === 'equal_walk'),
    'revelation fly',
  )
  const soul = buildBuffEffect({ slug: 'radiant_soul', classLevel: 5 })
  assert(soul?.slug === 'radiant_soul', 'radiant soul buff')
  assert(
    soul?.mods.some((m) => m.target === 'fly_speed' && m.condition === 'equal_walk'),
    'radiant soul fly',
  )
  assert(
    soul?.mods.some((m) => m.condition === 'radiant_soul_level_5'),
    'radiant soul level label',
  )
  const merge = buildBuffEffect({ slug: 'merge_with_stone' })
  assert(merge?.mods.some((m) => m.target === 'check' && m.value === 10), 'merge +10 stealth')
  const spent = buildBuffEffect({ slug: 'relentless_endurance_spent' })
  assert(spent?.slug === 'relentless_endurance_spent', 'relentless spent marker')
}

{
  const heal = resolveB08FeatureSpend({
    featureId: 'race:healing_hands',
    featureNameRu: 'Исцеляющие руки',
    proficiencyBonus: 3,
    characterLevel: 5,
    raceSlug: 'aasimar',
    rng: () => 0, // all 1s → 3
  })
  assert(heal.kind === 'heal' && heal.amount === 3, `MPMM healing hands got ${JSON.stringify(heal)}`)
  const volo = resolveB08FeatureSpend({
    featureId: 'race:healing_hands',
    featureNameRu: 'Целительные руки',
    proficiencyBonus: 3,
    characterLevel: 5,
    raceSlug: 'aasimar_protector',
    rng: () => 0,
  })
  assert(
    volo.kind === 'heal' && volo.amount === 5,
    `VGtM healing hands = level, got ${JSON.stringify(volo)}`,
  )
  const soulSpend = resolveB08FeatureSpend({
    featureId: 'race:radiant_soul',
    featureNameRu: 'Сияющая душа',
    characterLevel: 5,
    raceSlug: 'aasimar_protector',
  })
  assert(
    soulSpend.kind === 'buff' && soulSpend.slug === 'radiant_soul',
    `radiant soul spend got ${JSON.stringify(soulSpend)}`,
  )
  const stone = resolveB08FeatureSpend({
    featureId: 'stones_endurance',
    featureNameRu: 'Каменная стойкость',
  })
  assert(stone.kind === 'buff' && stone.slug === 'stones_endurance', 'stones spend')
}

console.log('b08Races.selfcheck: ok')
