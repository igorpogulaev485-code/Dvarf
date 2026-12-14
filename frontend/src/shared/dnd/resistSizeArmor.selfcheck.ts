/**
 * Task 6: resistances, size labels, natural armor vs worn armor.
 * Run: npx tsx src/shared/dnd/resistSizeArmor.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeArmorClass, wornArmorBeatsNatural, type NaturalArmor } from './armor.ts'
import { raceSizeLabel, resolveRaceGrantDef } from './raceGrants.ts'
import { sheetDamageProfile } from '../../features/characters/gearEffects.ts'
import { adjustIncomingDamage, formatDefenseSummary } from './damageTypes.ts'
import { dragonbornAncestryDamage, dragonbornAncestryLabelRu } from './o06StylesBreathInvocations.ts'
import { fightingStyleAcBonusFromIds } from './fightingStyles.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const here = dirname(fileURLToPath(import.meta.url))
const racesDir = join(here, '../../../../backend/data/races')

function load(file: string) {
  return JSON.parse(readFileSync(join(racesDir, file), 'utf8')) as {
    races: Array<Record<string, unknown> & { slug: string; name_ru: string }>
  }
}

const catalogs = [
  load('phb2014_race_catalog_spec.json'),
  load('mpmm_race_catalog_spec.json'),
  load('setting_race_catalog_spec.json'),
]

function row(slug: string) {
  for (const catalog of catalogs) {
    const found = catalog.races.find((race) => race.slug === slug)
    if (found) return found
  }
  throw new Error(`missing ${slug}`)
}

function def(slug: string) {
  const race = row(slug)
  const resolved = resolveRaceGrantDef({
    raceName: race.name_ru,
    catalogSlug: race.slug,
    catalogData: race,
    nameRu: race.name_ru,
  })
  assert(resolved, `resolve ${slug}`)
  return resolved
}

function resists(slug: string, ancestryId?: string) {
  const grant = def(slug)
  return sheetDamageProfile({
    raceSlug: slug,
    raceResistances: grant.damageResistances,
    ancestryDamage: ancestryId ? dragonbornAncestryDamage(ancestryId) : null,
  }).resistances.map((line) => line.type)
}

const grungGrant = def('grung')
assert(grungGrant.damageImmunities.includes('яд'), 'grung damage immunity field')
assert(
  grungGrant.conditionImmunities.includes('отравленный'),
  'grung poisoned immunity field',
)
const grungProfile = sheetDamageProfile({
  raceSlug: 'grung',
  raceImmunities: grungGrant.damageImmunities,
})
assert(
  grungProfile.immunities.some((line) => line.type === 'poison'),
  'grung poison immunity on defense profile',
)
assert(
  adjustIncomingDamage({ amount: 10, type: 'poison', nonmagical: false, profile: grungProfile })
    .amount === 0,
  'grung poison damage is 0',
)
assert(
  formatDefenseSummary(grungProfile).includes('Иммунитеты: яд'),
  'grung immunity next to resistances summary',
)
const forged = def('warforged')
assert(forged.conditionImmunities.includes('болезнь'), 'warforged disease immunity')
assert(forged.damageResistances.includes('яд'), 'warforged keeps poison resistance')
assert(!forged.damageImmunities.length, 'warforged has no damage immunity')
assert(!def('kender').conditionImmunities.length, 'kender fearless is not an immunity')
assert(!def('yuan_ti').damageImmunities.length, 'MPMM yuan-ti stays resistance')

assert(resists('tiefling_zariel').includes('fire'), 'MToF tiefling fire')
assert(resists('mark_of_warding').includes('poison'), 'mark of warding poison')
assert(resists('genasi_air').includes('lightning'), 'air genasi lightning')
assert(
  resists('plasmoid').includes('acid') && resists('plasmoid').includes('poison'),
  'plasmoid acid and poison',
)

const egw = def('dragonborn_draconblood_egw')
assert(
  egw.ancestryChoices.every((choice) => choice.grantsResistance === false),
  'EGW ancestry does not grant resistance',
)
const staleEgw = sheetDamageProfile({
  raceSlug: 'dragonborn_draconblood_egw',
  raceResistances: ['кислота'],
  ancestryDamage: 'кислота',
})
assert(staleEgw.resistances.length === 0, 'EGW stale acid is not shown')
const ravenite = sheetDamageProfile({
  raceSlug: 'dragonborn_ravenite_egw',
  raceResistances: [],
  ancestryDamage: 'огонь',
})
assert(ravenite.resistances.length === 0, 'ravenite ancestry damage is not a resistance')

const red = sheetDamageProfile({
  raceSlug: 'dragonborn',
  raceResistances: [],
  ancestryDamage: dragonbornAncestryDamage('red'),
})
assert(red.resistances.some((line) => line.type === 'fire'), 'PHB red dragonborn fire')
assert(dragonbornAncestryLabelRu('red') === 'Красный', 'ancestor label')
assert(dragonbornAncestryLabelRu('silver') === 'Серебряный', 'silver ancestor')

assert(raceSizeLabel(def('goblin').size) === 'Маленький', 'goblin small')
assert(raceSizeLabel(def('human').size) === 'Средний', 'human medium')

const lizard: NaturalArmor = {
  base: 13,
  mod: 'dex',
  allowsShield: true,
  labelRu: 'Природный доспех',
}
const tortle: NaturalArmor = {
  base: 17,
  mod: null,
  allowsShield: true,
  labelRu: 'Природный доспех',
}
assert(def('lizardfolk').naturalArmor?.base === 13, 'lizardfolk catalog armor')
assert(def('tortle').naturalArmor?.base === 17, 'tortle catalog armor')
assert(def('thri_kreen').naturalArmor?.base === 13, 'thri-kreen catalog armor')
assert(def('autognome').naturalArmor?.base === 13, 'autognome catalog armor')

const bareLizard = computeArmorClass({
  dexMod: 2,
  armor: null,
  shield: null,
  naturalArmor: lizard,
})
assert(bareLizard.ac === 15, `lizardfolk unarmored 13+2 got ${bareLizard.ac}`)
assert(bareLizard.summary.includes('Природный доспех'), bareLizard.summary)

const bareTortle = computeArmorClass({
  dexMod: 2,
  armor: null,
  shield: null,
  naturalArmor: tortle,
})
assert(bareTortle.ac === 17, `tortle unarmored 17 got ${bareTortle.ac}`)

const mail = { kind: 'heavy' as const, baseAc: 16, name: 'Кольчуга' }
const shield = { kind: 'shield' as const, baseAc: 2, name: 'Щит' }
const style = fightingStyleAcBonusFromIds({ styleIds: ['defense'], wearingArmor: true })
assert(style === 1, 'defense +1')

function recipeAc(natural: NaturalArmor | null) {
  const base = computeArmorClass({
    dexMod: 1,
    armor: mail,
    shield,
    naturalArmor: natural,
  })
  const armorCand = base.candidates.find((item) => item.key === 'armor')
  const naturalCand = base.candidates.find((item) => item.key !== 'armor')
  let formula = base
  if (natural && armorCand && naturalCand) {
    const keep = wornArmorBeatsNatural({
      armorAc: armorCand.ac,
      naturalAc: naturalCand.ac,
      styleBonus: style,
      naturalKey: naturalCand.key,
    })
    const chosen = keep ? 'armor' : naturalCand.key
    if (base.formulaKey !== chosen) {
      formula = computeArmorClass({
        dexMod: 1,
        armor: mail,
        shield,
        naturalArmor: natural,
        preferredFormulaKey: chosen,
      })
    }
  }
  const styleOn = formula.formulaKey === 'armor' ? style : 0
  return { ac: formula.ac + styleOn, summary: formula.summary, key: formula.formulaKey }
}

const fighter = recipeAc(null)
assert(fighter.ac === 19, `fighter chain mail recipe AC 19 got ${fighter.ac}`)
const lizardRecipe = recipeAc(lizard)
assert(lizardRecipe.ac === 19, `lizardfolk recipe stays 19 got ${lizardRecipe.ac}`)
assert(lizardRecipe.key === 'armor', 'lizardfolk recipe keeps chain mail')
const tortleRecipe = recipeAc(tortle)
assert(tortleRecipe.ac === 19, `tortle recipe stays 19 got ${tortleRecipe.ac}`)
assert(tortleRecipe.key === 'armor', 'tortle tie keeps chain mail')
assert(tortleRecipe.summary.includes('Кольчуга'), tortleRecipe.summary)

const leather = { kind: 'light' as const, baseAc: 11, name: 'Кожаный' }
const leatherVsShell = computeArmorClass({
  dexMod: 1,
  armor: leather,
  shield: null,
  naturalArmor: tortle,
})
assert(leatherVsShell.ac === 17, `shell beats leather got ${leatherVsShell.ac}`)
assert(
  leatherVsShell.candidates.some((item) => item.summary.includes('Природный доспех 17')),
  'natural formula stays in the breakdown',
)
assert(leatherVsShell.formulaKey !== 'armor', 'natural formula selected')

console.log('resistSizeArmor.selfcheck: ok')
