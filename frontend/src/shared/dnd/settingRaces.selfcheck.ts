/**
 * Setting races left out of the races 2014 data slice.
 * Run: npx tsx src/shared/dnd/settingRaces.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  raceHasFirearmsMastery,
  raceHasStrengthCheckAdvantage,
  raceSaveAdvantageSources,
} from './b08RaceCombat.ts'
import { carryingCapacityLb, raceCountsAsLargerForCarry } from './weight.ts'
import { raceCombatActionsFor } from './raceCombatActions.ts'
import {
  emptyRacePicks,
  raceGrantDefFromCatalog,
  raceMovementSpecForPicks,
  resolveRaceMovement,
  validateRaceGrantPicks,
} from './raceGrants.ts'
import {
  acidSpitDice,
  acidSpitSaveDc,
  simicCarapaceAcBonus,
  simicNaturalWeapons,
  simicRacialResources,
} from './simicEnhancement.ts'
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
assert(
  simic.variableTraitChoices.map((row) => row.id).join(',') ===
    'manta_glide,nimble_climber,underwater_adaptation',
  'simic level 1 book list',
)
assert(simic.variableTraitChoicesLevel5.length === 6, 'simic level 5 list')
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
const glide = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({
    def: simic,
    picks: { ...emptyRacePicks(), variableTraitId: 'manta_glide' },
  }),
})
assert(glide.climb == null && glide.swim == null, 'simic glide has no extra speed')
const level5Swim = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({
    def: simic,
    picks: {
      ...emptyRacePicks(),
      variableTraitId: 'nimble_climber',
      variableTraitLevel5Id: 'underwater_adaptation',
    },
    characterLevel: 5,
  }),
})
assert(level5Swim.climb === 30 && level5Swim.swim === 30, 'simic level 5 adds swim')
const level4Swim = resolveRaceMovement({
  walk: 30,
  movement: raceMovementSpecForPicks({
    def: simic,
    picks: {
      ...emptyRacePicks(),
      variableTraitId: 'nimble_climber',
      variableTraitLevel5Id: 'underwater_adaptation',
    },
    characterLevel: 4,
  }),
})
assert(level4Swim.swim == null, 'level 5 swim waits until level 5')
const missingLevel5 = validateRaceGrantPicks({
  def: simic,
  picks: {
    ...emptyRacePicks(),
    abilityBonusModeId: 'plus2_plus1',
    abilityBonusKeys: ['con', 'dex'],
    variableTraitId: 'manta_glide',
    languages: ['Эльфийский'],
  },
  characterLevel: 5,
})
assert(missingLevel5 === 'Выбери животное усиление 5 уровня', 'level 5 pick required')
const samePick = validateRaceGrantPicks({
  def: simic,
  picks: {
    ...emptyRacePicks(),
    abilityBonusModeId: 'plus2_plus1',
    abilityBonusKeys: ['con', 'dex'],
    variableTraitId: 'manta_glide',
    variableTraitLevel5Id: 'manta_glide',
    languages: ['Эльфийский'],
  },
  characterLevel: 5,
})
assert(samePick === 'Второе усиление должно отличаться от первого', 'second pick differs')
const weapons = simicNaturalWeapons({
  def: simic,
  picks: {
    ...emptyRacePicks(),
    variableTraitId: 'manta_glide',
    variableTraitLevel5Id: 'grappling_appendages',
    appendageKind: 'claws',
  },
  characterLevel: 5,
})
assert(weapons.some((row) => row.nameRu === 'Клешни' && row.damage === '1к6'), 'claws attack')
assert(
  simicCarapaceAcBonus({
    slug: 'simic_hybrid',
    picks: {
      ...emptyRacePicks(),
      variableTraitId: 'manta_glide',
      variableTraitLevel5Id: 'carapace',
    },
    characterLevel: 5,
    wearingHeavyArmor: false,
  }) === 1,
  'carapace +1',
)
assert(
  simicCarapaceAcBonus({
    slug: 'simic_hybrid',
    picks: {
      ...emptyRacePicks(),
      variableTraitId: 'manta_glide',
      variableTraitLevel5Id: 'carapace',
    },
    characterLevel: 5,
    wearingHeavyArmor: true,
  }) === 0,
  'carapace off in heavy armor',
)
const acid = simicRacialResources({
  def: simic,
  picks: {
    ...emptyRacePicks(),
    variableTraitId: 'manta_glide',
    variableTraitLevel5Id: 'acid_spit',
  },
  characterLevel: 5,
})
assert(acid.some((row) => row.id === 'acid_spit'), 'acid spit pool')
assert(acidSpitDice(5) === '2к10' && acidSpitDice(11) === '3к10' && acidSpitDice(17) === '4к10', 'acid dice')
assert(acidSpitSaveDc({ conMod: 2, proficiencyBonus: 3 }) === 13, 'acid dc')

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

const giff = defOf('giff')
assert(giff.speed === 30 && giff.darkvision === 0, 'giff speed darkvision')
assert(giff.weaponProficiencies.includes('Огнестрельное оружие'), 'giff firearms')
assert(giff.abilityBonusChoices?.preset === 'tasha_flexible', 'giff flexible ASI')
assert(
  giff.racialResources.some((row) => row.id === 'astral_spark'),
  'giff astral spark pool',
)
assert(raceHasFirearmsMastery('giff'), 'giff firearms mastery flag')
assert(raceHasStrengthCheckAdvantage('giff'), 'giff hippo str checks')
assert(raceCountsAsLargerForCarry('giff'), 'giff carry size')
assert(carryingCapacityLb(10, { sizeLarger: true }) === 300, 'giff carry ×2')
assert(
  raceCombatActionsFor('giff').some((row) => row.featureId === 'astral_spark'),
  'giff combat spark',
)
const giffSaves = raceSaveAdvantageSources({ slug: 'giff' })
assert(
  giffSaves.some((row) => row.abilityKeys?.includes('str')),
  'giff str save advantage',
)

console.log('settingRaces.selfcheck: ok')
