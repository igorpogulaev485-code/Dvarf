/** Feat choice lists: tools, prodigy split, invocations, styles, languages, colleges. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  emptyFeatPicks,
  featGrantDefFromCatalog,
  spellOneOptionsForPicks,
  validateFeatGrantPicks,
} from './featGrants.ts'
import {
  artisanToolChoices,
  eldritchAdeptInvocationOptions,
  fightingInitiateStyleOptions,
  skillToolQuota,
  visibleLanguageChoices,
  visibleSkillChoices,
} from './featChoiceLists.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../backend/data/feats')

function loadFeat(file: string, slug: string) {
  const spec = JSON.parse(readFileSync(join(root, file), 'utf8')) as {
    feats: Array<{ slug: string; name_ru: string; data: Record<string, unknown> }>
  }
  const row = spec.feats.find((item) => item.slug === slug)
  assert(row, `${slug} in ${file}`)
  const def = featGrantDefFromCatalog({
    slug: row.slug,
    nameRu: row.name_ru,
    data: row.data,
  })
  assert(def, `${slug} def`)
  return def
}

const abilities = { str: 10, dex: 14, con: 10, int: 10, wis: 10, cha: 10 }

const artificer = loadFeat('tce2014_feat_catalog_spec.json', 'artificer_initiate')
const toolChoice = artificer.choices.find((choice) => choice.id === 'tool')
assert(toolChoice?.type === 'skill_or_tool', 'artificer tool choice')
const toolQuota = skillToolQuota(toolChoice)
assert(toolQuota.skillCount === 0 && toolQuota.toolCount === 1, 'artificer is tool only')
assert(
  visibleSkillChoices([]).some((skill) => skill.key === 'athletics'),
  'skill list still has athletics for other feats',
)
assert(
  artisanToolChoices([]).includes('Инструменты кузнеца'),
  'artisan tools include smith tools',
)
assert(
  !artisanToolChoices(['Инструменты кузнеца']).includes('Инструменты кузнеца'),
  'known artisan tool hidden',
)
const skillAsTool = emptyFeatPicks()
skillAsTool.tools = ['Атлетика']
assert(
  validateFeatGrantPicks({
    def: artificer,
    picks: {
      ...skillAsTool,
      enumIds: { cantrip: 'fire_bolt', l1_spell: 'cure_wounds' },
    },
    abilities,
    armor: {},
    hasSpellcasting: false,
  }),
  'artificer rejects a skill name as the tool',
)

const prodigy = loadFeat('xge2014_feat_catalog_spec.json', 'prodigy')
const prof = prodigy.choices.find((choice) => choice.id === 'proficiencies')
assert(prof?.type === 'skill_or_tool', 'prodigy proficiencies')
assert(skillToolQuota(prof).skillCount === 1 && skillToolQuota(prof).toolCount === 1, 'prodigy split')
const twoSkills = emptyFeatPicks()
twoSkills.skills = ['athletics', 'acrobatics']
twoSkills.languages = ['Эльфийский']
twoSkills.expertiseSkills = ['athletics']
assert(
  validateFeatGrantPicks({
    def: prodigy,
    picks: twoSkills,
    abilities,
    armor: {},
    hasSpellcasting: false,
    raceSlug: 'human',
  }),
  'prodigy rejects two skills',
)
const split = emptyFeatPicks()
split.skills = ['athletics']
split.tools = ['Инструменты кузнеца']
split.languages = ['Эльфийский']
split.expertiseSkills = ['athletics']
assert(
  validateFeatGrantPicks({
    def: prodigy,
    picks: split,
    abilities,
    armor: {},
    hasSpellcasting: false,
    raceSlug: 'human',
  }) == null,
  'prodigy accepts one skill and one tool',
)

const fighter = fightingInitiateStyleOptions({
  takenFightingStyles: ['defense'],
  allowedSources: null,
})
assert(!fighter.some((opt) => opt.id === 'defense'), 'owned Defense hidden')
assert(fighter.some((opt) => opt.id === 'unarmed_fighting'), 'TCE unarmed style offered outside lobby')
assert(fighter.length === 10, 'fighter styles minus Defense')
const phbOnly = fightingInitiateStyleOptions({
  takenFightingStyles: [],
  allowedSources: ['phb'],
})
assert(phbOnly.length === 6, 'lobby without TCE keeps six fighter styles')
assert(!phbOnly.some((opt) => opt.id === 'blind_fighting'), 'TCE style hidden without TCE')

const nonWarlock = eldritchAdeptInvocationOptions({
  classSlugs: ['fighter'],
  characterLevel: 5,
  allowedSources: null,
})
assert(!nonWarlock.some((opt) => opt.id === 'agonizing_blast'), 'blast invocation hidden without warlock')
assert(nonWarlock.some((opt) => opt.id === 'armor_of_shadows'), 'no-prereq invocation stays')
const warlockNoBlast = eldritchAdeptInvocationOptions({
  classSlugs: ['warlock'],
  characterLevel: 5,
  knownSpellSlugs: [],
  allowedSources: null,
})
assert(!warlockNoBlast.some((opt) => opt.id === 'agonizing_blast'), 'blast hidden without Eldritch Blast')
const warlockBlast = eldritchAdeptInvocationOptions({
  classSlugs: ['warlock'],
  characterLevel: 5,
  knownSpellSlugs: ['eldritch_blast'],
  pactBoon: 'blade',
  allowedSources: null,
})
assert(warlockBlast.some((opt) => opt.id === 'agonizing_blast'), 'blast shown for warlock with cantrip')
assert(warlockBlast.some((opt) => opt.id === 'thirsting_blade'), 'blade pact opens Thirsting Blade')

const languages = visibleLanguageChoices(['Общий', 'Дварфийский', 'Эльфийский'], ['Дварфийский'])
assert(!languages.includes('Дварфийский'), 'known Dwarvish hidden')
assert(languages.includes('Эльфийский'), 'unknown language stays')

const skilled = loadFeat('phb2014_feat_catalog_spec.json', 'skilled')
assert(
  !visibleSkillChoices(['athletics']).some((skill) => skill.key === 'athletics'),
  'Skilled hides an owned skill',
)
const skilledPicks = emptyFeatPicks()
skilledPicks.skills = ['athletics', 'stealth', 'perception']
assert(
  validateFeatGrantPicks({
    def: skilled,
    picks: skilledPicks,
    abilities,
    armor: {},
    hasSpellcasting: false,
    proficientSkills: ['athletics'],
  }),
  'Skilled rejects an owned skill',
)

const strix = loadFeat('scc2014_feat_catalog_spec.json', 'strixhaven_initiate')
const cantrip = strix.choices.find((choice) => choice.id === 'cantrip1')
assert(cantrip?.type === 'spell_one', 'strixhaven cantrip')
const lore = spellOneOptionsForPicks(cantrip, { college: 'lorehold' }).map((opt) => opt.label_ru)
const prism = spellOneOptionsForPicks(cantrip, { college: 'prismari' }).map((opt) => opt.label_ru)
assert(lore.join() !== prism.join(), 'Lorehold and Prismari cantrips differ')
assert(lore.includes('Свет') && prism.includes('Огненный снаряд'), 'college cantrips are Russian')
assert(![...lore, ...prism].some((label) => /[A-Za-z]/.test(label)), 'no English cantrip labels')

const moon = loadFeat('sdq2014_feat_catalog_spec.json', 'initiate_of_high_sorcery')
const moonChoice = moon.choices.find((choice) => choice.id === 'moon')
assert(moonChoice?.type === 'enum', 'moon choice')
assert(
  moonChoice.options.every((opt) => !/[A-Za-z]/.test(opt.label_ru)),
  'moon window uses Russian spell names',
)

const mark = loadFeat('erlw2014_feat_catalog_spec.json', 'aberrant_dragonmark')
assert(mark.fixedGrants.abilityBonuses.con === 1, 'aberrant mark raises Constitution')
assert(mark.fixedGrants.summaryRu.includes('Тел'), 'window summary names Constitution')

console.log('featChoiceLists selfcheck ok')
