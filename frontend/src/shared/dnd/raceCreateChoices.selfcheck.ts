/**
 * Create-time race choices: versions, casting ability, heritage, skills.
 * Run: npx tsx src/shared/dnd/raceCreateChoices.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  emptyRacePicks,
  innateCastingAbilityChoices,
  raceGrantDefFromCatalog,
  raceMovementSpecForPicks,
  raceTraitCardsForPicks,
  resolveRaceMovement,
  resolveRaceSpeed,
  resolveRacialSpellsForGrant,
  validateRaceGrantPicks,
} from './raceGrants.ts'
import { raceFlightArmorGate, resolveDisplayFlySpeed } from './b08RaceCombat.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

const here = dirname(fileURLToPath(import.meta.url))
const racesDir = join(here, '../../../../backend/data/races')

function load(file: string) {
  return JSON.parse(readFileSync(join(racesDir, file), 'utf8')) as {
    races: Array<Record<string, unknown> & { slug: string; name_ru: string }>
  }
}

const phb = load('phb2014_race_catalog_spec.json')
const mpmm = load('mpmm_race_catalog_spec.json')
const setting = load('setting_race_catalog_spec.json')

function defOf(
  rows: Array<Record<string, unknown> & { slug: string; name_ru: string }>,
  slug: string,
) {
  const row = rows.find((item) => item.slug === slug)
  assert(row, `missing ${slug}`)
  const def = raceGrantDefFromCatalog({
    slug: row.slug,
    nameRu: row.name_ru,
    data: row,
  })
  assert(def, `def ${slug}`)
  return def
}

const firbolg = defOf(mpmm.races, 'firbolg')
assert(
  firbolg.languages.join('|') === 'Общий|Эльфийский|Великаний',
  `firbolg languages: ${firbolg.languages.join('|')}`,
)
assert(firbolg.languagesChoose === 1, 'firbolg still chooses one extra language')
assert(defOf(phb.races, 'dwarf').languages.includes('Дварфийский'), 'dwarf keeps dwarvish')
assert(defOf(phb.races, 'elf').languages.includes('Эльфийский'), 'elf keeps elvish')
assert(defOf(phb.races, 'halfling').languages.includes('Полуросликов'), 'halfling keeps its language')
assert(defOf(phb.races, 'half_orc').languages.includes('Орочий'), 'half-orc keeps orcish')
for (const slug of ['goblin', 'hobgoblin', 'bugbear', 'goliath', 'orc'] as const) {
  const row = defOf(mpmm.races, slug)
  assert(row.languages.join('|') === 'Общий', `${slug} mpmm languages stay common`)
  assert(row.languagesChoose === 1, `${slug} keeps one chosen language`)
}

const duergar = defOf(phb.races, 'duergar')
const duergarMpmm = defOf(phb.races, 'duergar_mpmm')
assert(duergar.abilityBonuses.con === 2 && duergar.abilityBonuses.str === 1, 'scag duergar asi')
assert(Boolean(duergarMpmm.abilityBonusChoices), 'mpmm duergar flexible asi')
assert(duergar.racialSpells[0]?.castingAbility === 'int', 'scag duergar int')
assert(
  innateCastingAbilityChoices(duergarMpmm).join(',') === 'int,wis,cha',
  'mpmm duergar casting choices',
)

const fairy = defOf(mpmm.races, 'fairy')
assert(innateCastingAbilityChoices(fairy).includes('wis'), 'fairy ability choice')
const fairyPicks = {
  ...emptyRacePicks(),
  abilityBonusModeId: 'plus1x3',
  abilityBonusKeys: ['dex', 'wis', 'cha'] as const,
  languages: ['Сильван'],
  size: 'small' as const,
  castingAbility: 'wis' as const,
}
const fairyError = validateRaceGrantPicks({
  def: fairy,
  picks: { ...fairyPicks, castingAbility: null },
  requireFeat: false,
})
assert(fairyError && /характеристик/i.test(fairyError), `fairy needs ability: ${fairyError}`)
const fairySpells = resolveRacialSpellsForGrant({ def: fairy, picks: fairyPicks })
assert(
  fairySpells.some((spell) => spell.castingAbility === 'wis'),
  'fairy spell stores chosen ability',
)

const wood = defOf(phb.races, 'half_elf_wood')
assert(wood.legacyTraitChoices.length === 3, 'wood heritage choices')
assert(resolveRaceSpeed({ def: wood, picks: { legacyTraitId: 'fleet_of_foot' } }) === 35, 'fleet speed')
assert(resolveRaceSpeed({ def: wood, picks: { legacyTraitId: 'mask_of_the_wild' } }) === 30, 'mask keeps 30')

const high = defOf(phb.races, 'half_elf_high')
assert(high.legacyTraitChoices.length === 2, 'high heritage is a choice')
assert(high.weaponProficiencies.length === 0, 'high weapons are not granted twice')

const centaur = defOf(mpmm.races, 'centaur')
assert(centaur.skillChoices?.count === 1, 'centaur skill choice')
const tortle = defOf(mpmm.races, 'tortle')
assert(tortle.skillChoices?.count === 1, 'tortle skill choice')
const autognome = defOf(setting.races, 'autognome')
assert(autognome.toolChoices?.count === 2, 'autognome tools')
const warforged = defOf(setting.races, 'warforged')
assert(warforged.toolChoices?.count === 1, 'warforged tool')

const aasimar = defOf(mpmm.races, 'aasimar')
assert(aasimar.revelationChoices.length === 3, 'revelation choices')
assert(aasimar.abilityBonusChoices?.preset === 'tasha_flexible', 'MPMM flexible ASI')
const vgtm = defOf(mpmm.races, 'aasimar_vgtm')
assert(vgtm.selectable, 'vgtm root selectable')
assert(vgtm.versionFamily === 'aasimar', 'vgtm version family')
assert(
  (mpmm.races.find((row) => row.slug === 'aasimar_vgtm') as { subrace_required?: boolean })
    ?.subrace_required === true,
  'vgtm requires branch in catalog',
)
const protector = defOf(mpmm.races, 'aasimar_protector')
assert(protector.selectable, 'protector selectable')
assert(
  protector.abilityBonuses.cha === 2 && protector.abilityBonuses.wis === 1,
  'protector fixed Cha+2 Wis+1',
)
assert(!protector.abilityBonusChoices, 'protector must not mix MPMM flexible ASI')

const eladrin = defOf(phb.races, 'eladrin_mpmm')
assert(eladrin.seasonChoices.length === 4, 'eladrin seasons')

const tiefling = defOf(phb.races, 'tiefling')
assert(tiefling.legacyTraitChoices.map((row) => row.id).join(',') === 'infernal_legacy,devils_tongue,hellfire,winged', 'tiefling scag choices')
assert(tiefling.abilityBonuses.cha === 2 && tiefling.abilityBonuses.int === 1, 'phb tiefling asi')
const missingLegacy = validateRaceGrantPicks({
  def: tiefling,
  picks: emptyRacePicks(),
  requireFeat: false,
})
assert(missingLegacy === 'Выбери вариант наследия', `tiefling needs heritage: ${missingLegacy}`)

function tieflingPicks(id: string) {
  return { ...emptyRacePicks(), legacyTraitId: id }
}

const tongue = resolveRacialSpellsForGrant({ def: tiefling, picks: tieflingPicks('devils_tongue') })
assert(tongue.map((row) => row.spellSlug).join(',') === 'vicious_mockery,charm_person,enthrall', 'devils tongue spells')
assert(tongue.every((row) => row.castingAbility === 'cha'), 'devils tongue cha')
assert(tongue.find((row) => row.spellSlug === 'charm_person')?.unlockLevel === 3, 'charm at 3')
assert(tongue.find((row) => row.spellSlug === 'enthrall')?.unlockLevel === 5, 'enthrall at 5')

const hellfire = resolveRacialSpellsForGrant({ def: tiefling, picks: tieflingPicks('hellfire') })
assert(hellfire.map((row) => row.spellSlug).join(',') === 'thaumaturgy,burning_hands,darkness', 'hellfire keeps legacy except rebuke')

const wingedSpells = resolveRacialSpellsForGrant({ def: tiefling, picks: tieflingPicks('winged') })
assert(wingedSpells.length === 0, 'winged replaces infernal legacy')
const wingedFly = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({ def: tiefling, picks: tieflingPicks('winged') }),
})
assert(wingedFly.fly === 30, 'winged fly 30')
assert(raceFlightArmorGate('tiefling', 'winged') === 'heavy', 'winged heavy gate')
const mediumOk = resolveDisplayFlySpeed({
  baseFly: 30,
  walkSpeed: 30,
  armorKind: 'medium',
  armorGate: 'heavy',
})
assert(mediumOk.fly === 30, 'winged flies in medium armor')
const heavyBlocked = resolveDisplayFlySpeed({
  baseFly: 30,
  walkSpeed: 30,
  armorKind: 'heavy',
  armorGate: 'heavy',
})
assert(heavyBlocked.fly === 0, 'winged blocked in heavy armor')
assert(heavyBlocked.note === 'полёт недоступен в тяжёлом доспехе', 'winged heavy note')
assert(
  raceTraitCardsForPicks({ def: tiefling, picks: tieflingPicks('winged') }).some((row) => row.id === 'winged'),
  'winged card',
)

const oldSheet = resolveRacialSpellsForGrant({ def: tiefling, picks: emptyRacePicks() })
assert(oldSheet.map((row) => row.spellSlug).join(',') === 'thaumaturgy,hellish_rebuke,darkness', 'old tiefling keeps phb legacy')

const feral = defOf(phb.races, 'tiefling_feral')
assert(feral.abilityBonuses.dex === 2 && feral.abilityBonuses.int === 1, 'feral asi')
assert(feral.legacyTraitChoices.length === 4, 'feral has the same heritage choices')
const feralTongue = resolveRacialSpellsForGrant({ def: feral, picks: tieflingPicks('devils_tongue') })
assert(feralTongue[0]?.spellSlug === 'vicious_mockery', 'feral can take devils tongue')

const zariel = defOf(phb.races, 'tiefling_zariel')
assert(zariel.legacyTraitChoices.length === 0, 'mtof bloodline has no scag heritage choice')

console.log('raceCreateChoices.selfcheck: ok')
