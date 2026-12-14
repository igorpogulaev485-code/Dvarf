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
  resolveRaceSpeed,
  resolveRacialSpellsForGrant,
  validateRaceGrantPicks,
} from './raceGrants.ts'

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
const vgtm = defOf(mpmm.races, 'aasimar_vgtm')
assert(vgtm.selectable, 'vgtm root selectable')
const protector = defOf(mpmm.races, 'aasimar_protector')
assert(protector.selectable, 'protector selectable')

const eladrin = defOf(phb.races, 'eladrin_mpmm')
assert(eladrin.seasonChoices.length === 4, 'eladrin seasons')

console.log('raceCreateChoices.selfcheck: ok')
