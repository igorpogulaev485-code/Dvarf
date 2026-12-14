/**
 * Setting races left out of the races 2014 data slice.
 * Run: npx tsx src/shared/dnd/settingRaces.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { raceSaveAdvantageSources } from './b08RaceCombat.ts'
import {
  emptyRacePicks,
  raceGrantDefFromCatalog,
  raceMovementSpecForPicks,
  resolveRaceMovement,
} from './raceGrants.ts'
import { vedalkenRollBonuses } from './raceRollBonuses.ts'
import { LANGUAGE_PRESETS } from '../../features/characters/languagesTools.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

const here = dirname(fileURLToPath(import.meta.url))
const spec = JSON.parse(
  readFileSync(join(here, '../../../../backend/data/races/setting_race_catalog_spec.json'), 'utf8'),
) as { races: Array<Record<string, unknown> & { slug: string; name_ru: string }> }
const mpmm = JSON.parse(
  readFileSync(join(here, '../../../../backend/data/races/mpmm_race_catalog_spec.json'), 'utf8'),
) as { races: Array<Record<string, unknown> & { slug: string; name_ru: string }> }

function defOf(slug: string) {
  const row = spec.races.find((item) => item.slug === slug) ?? mpmm.races.find((item) => item.slug === slug)
  assert(row, `missing ${slug}`)
  const def = raceGrantDefFromCatalog({ slug: row.slug, nameRu: row.name_ru, data: row })
  assert(def, `def ${slug}`)
  return def
}

const kalashtar = defOf('kalashtar')
assert(kalashtar.languages.includes('Квори'), 'kalashtar quori')
assert(kalashtar.languagesChoose === 1, 'kalashtar extra language')

const locathah = defOf('locathah')
assert(locathah.darkvision === 0, 'locathah no darkvision')
assert(locathah.languages.includes('Акван') && locathah.languagesChoose === 0, 'locathah aquan')
assert(
  locathah.skillProficiencies.includes('athletics') &&
    locathah.skillProficiencies.includes('perception'),
  'locathah skills',
)

const grung = defOf('grung')
assert(grung.skillProficiencies.includes('perception'), 'grung perception')

const verdan = defOf('verdan')
assert(verdan.languages.includes('Гоблинский') && verdan.languagesChoose === 1, 'verdan goblin')

const kender = defOf('kender')
assert(kender.skillChoices?.count === 1, 'kender skill choice')
assert(
  Array.isArray(kender.skillChoices?.from) && kender.skillChoices.from.includes('insight'),
  'kender skill list',
)

const vedalken = defOf('vedalken')
assert(vedalken.skillChoices?.count === 1, 'vedalken skill')
assert(vedalken.toolChoices?.count === 1, 'vedalken tool')
const vedalkenDice = vedalkenRollBonuses({ skills: ['arcana'], tools: ['Инструменты кузнеца'] })
assert(vedalkenDice[0]?.skills.join(',') === 'arcana', 'vedalken d4 follows chosen skill')
assert(vedalkenDice[0]?.tools[0] === 'Инструменты кузнеца', 'vedalken d4 follows chosen tool')

const simic = defOf('simic_hybrid')
assert(simic.variableTraitChoices.length === 3, 'simic enhancement choice')
const climb = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({
    def: simic,
    picks: { ...emptyRacePicks(), variableTraitId: 'nimble_climber' },
  }),
})
assert(climb.climb === 30 && climb.swim == null, 'simic climber')
const swim = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({
    def: simic,
    picks: { ...emptyRacePicks(), variableTraitId: 'underwater_adaptation' },
  }),
})
assert(swim.swim === 30 && swim.climb == null, 'simic swimmer')
const grapple = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({
    def: simic,
    picks: { ...emptyRacePicks(), variableTraitId: 'grappling_appendages' },
  }),
})
assert(grapple.climb == null && grapple.swim == null, 'simic grapple has no extra speed')

const autognome = raceSaveAdvantageSources({ slug: 'autognome' })
assert(autognome.some((row) => row.against === 'paralyzed'), 'autognome paralysis')
assert(autognome.some((row) => /отравления/i.test(row.noteRu)), 'autognome poison stays')
const verdanSaves = raceSaveAdvantageSources({ slug: 'verdan' })
assert(
  verdanSaves.some((row) => row.abilityKeys?.includes('wis') && row.abilityKeys?.includes('cha')),
  'verdan wis cha saves',
)

assert(LANGUAGE_PRESETS.includes('Квори'), 'quori in language picker')

const satyr = defOf('satyr')
assert(satyr.skillProficiencies.includes('performance'), 'satyr performance stays')
assert(satyr.skillProficiencies.includes('persuasion'), 'satyr persuasion stays')
assert(satyr.toolChoices?.count === 1, 'satyr one musical instrument')
assert(
  Array.isArray(satyr.toolChoices?.from) && satyr.toolChoices.from.includes('Лютня'),
  'satyr instrument list',
)

console.log('settingRaces.selfcheck: ok')
