/**
 * Background choice rules: languages, house tools, gladiator, merchant, clan crafter.
 * Run: npx tsx src/shared/dnd/backgroundChoiceRules.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  EXTRA_LANGUAGE,
  HOUSE_CHOICE_TABLE_ID,
  NAVIGATOR_OR_LANGUAGE_ID,
  NAVIGATOR_TOOLS,
  backgroundGrantDefFromCatalog,
  backgroundSetupBlockingReasons,
  emptyBackgroundPicks,
  houseAgentToolsFor,
  languageOptionsForBackground,
} from './backgroundGrants'
import { LANGUAGE_PRESETS } from '../../features/characters/languagesTools'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const here = dirname(fileURLToPath(import.meta.url))
const spec = JSON.parse(
  readFileSync(
    join(here, '../../../../backend/data/backgrounds/phb2014_background_catalog_spec.json'),
    'utf8',
  ),
) as {
  backgrounds: Array<{ slug: string; name_ru: string; data: Record<string, unknown> }>
}

function withTables(def: ReturnType<typeof defOf>, picks: ReturnType<typeof emptyBackgroundPicks>) {
  const choiceTablePicks = { ...picks.choiceTablePicks }
  for (const table of def.choiceTables) {
    choiceTablePicks[table.id] = table.options.slice(0, table.count)
  }
  return { ...picks, choiceTablePicks }
}

function defOf(slug: string) {
  const row = spec.backgrounds.find((item) => item.slug === slug)
  assert(row, `${slug} in catalog`)
  const def = backgroundGrantDefFromCatalog({
    slug: row.slug,
    nameRu: row.name_ru,
    data: row.data,
  })
  assert(def, `${slug} def`)
  return def
}

const gruul = defOf('gruul-anarch')
assert(
  languageOptionsForBackground(gruul, LANGUAGE_PRESETS, []).join('|') ===
    'Драконий|Великаний|Гоблинский|Сильван',
  'gruul language list is the book list',
)
const gruulOk = withTables(gruul, {
  ...emptyBackgroundPicks(),
  languages: ['Сильван'],
  equipmentPackageId: 'skip',
})
assert(
  backgroundSetupBlockingReasons({ def: gruul, picks: gruulOk }).length === 0,
  `gruul sylvan applies: ${backgroundSetupBlockingReasons({ def: gruul, picks: gruulOk }).join(' | ')}`,
)
assert(
  backgroundSetupBlockingReasons({
    def: gruul,
    picks: { ...gruulOk, languages: ['Эльфийский'] },
  }).some((row) => row.includes('вне списка')),
  'gruul rejects a language outside the book list',
)

const rakdos = defOf('rakdos-cultist')
assert(
  languageOptionsForBackground(rakdos, LANGUAGE_PRESETS, []).join('|') === 'Бездны|Великаний',
  'rakdos is abyssal or giant',
)

const haunted = defOf('haunted-one')
const hauntedBase = withTables(haunted, {
  ...emptyBackgroundPicks(),
  skills: ['arcana', 'investigation'],
  equipmentPackageId: 'skip',
})
assert(
  backgroundSetupBlockingReasons({
    def: haunted,
    picks: { ...hauntedBase, languages: ['Дварфийский', 'Эльфийский'] },
  }).some((row) => row.includes('экзотическим')),
  'haunted needs one exotic language',
)
assert(
  backgroundSetupBlockingReasons({
    def: haunted,
    picks: { ...hauntedBase, languages: ['Дварфийский', 'Бездны'] },
  }).length === 0,
  'haunted with one exotic applies',
)

const boros = defOf('boros-legionnaire')
assert(boros.languagesFrom.length === 0, 'boros does not close the language list')
assert(
  languageOptionsForBackground(boros, LANGUAGE_PRESETS, []).includes('Эльфийский'),
  'boros still offers the usual languages',
)

const clan = defOf('clan-crafter')
assert(
  languageOptionsForBackground(clan, LANGUAGE_PRESETS, []).join('|') === 'Дварфийский',
  'clan crafter defaults to dwarvish',
)
assert(
  !languageOptionsForBackground(clan, LANGUAGE_PRESETS, ['Дварфийский']).includes('Дварфийский'),
  'known dwarvish is not offered again',
)
const clanOther = withTables(clan, {
  ...emptyBackgroundPicks(),
  tools: ['Инструменты кузнеца'],
  languages: ['Эльфийский'],
  equipmentPackageId: 'skip',
})
assert(
  backgroundSetupBlockingReasons({
    def: clan,
    picks: clanOther,
    knownLanguages: ['Дварфийский'],
  }).length === 0,
  'clan crafter may take another language when dwarvish is known',
)
assert(
  backgroundSetupBlockingReasons({
    def: clan,
    picks: { ...clanOther, languages: ['Дварфийский'] },
    knownLanguages: ['Дварфийский'],
  }).some((row) => row.includes('уже известен')),
  'clan crafter cannot repeat known dwarvish',
)

const house = defOf('house-agent')
assert(house.houseAgent, 'house agent flag')
const cannithTools = houseAgentToolsFor('Каннит', [])
assert(
  cannithTools.join('|') === 'Инструменты алхимика|Инструменты ремонтника',
  'cannith tools are that row, not the open list',
)
const housePicks = withTables(house, {
  ...emptyBackgroundPicks(),
  tools: cannithTools,
  choiceTablePicks: {
    [HOUSE_CHOICE_TABLE_ID]: ['Каннит'],
  },
  equipmentPackageId: 'skip',
})
assert(
  backgroundSetupBlockingReasons({ def: house, picks: housePicks }).length === 0,
  'cannith applies',
)
assert(
  backgroundSetupBlockingReasons({
    def: house,
    picks: {
      ...housePicks,
      tools: ['Инструменты алхимика', 'Инструменты кузнеца'],
    },
  }).some((row) => row.includes('Каннит')),
  'house rejects tools from another row',
)
assert(
  backgroundSetupBlockingReasons({
    def: house,
    picks: { ...emptyBackgroundPicks(), equipmentPackageId: 'skip' },
  }).some((row) => row.includes('дом')),
  'house must be chosen',
)

const gladiator = defOf('gladiator')
assert(gladiator.toolChoices?.from.includes('Волынка'), 'gladiator chooses a musical instrument')
assert(
  gladiator.equipmentOrChoices.some((row) => row.options.includes('Трезубец')),
  'gladiator gear may be a trident',
)

const merchant = defOf('guild-merchant')
assert(merchant.navigatorOrLanguage, 'merchant fork flag')
assert(merchant.labelRu === 'Гильдейский купец', 'merchant keeps its own name')
const merchantLang = withTables(merchant, {
  ...emptyBackgroundPicks(),
  languages: ['Эльфийский', 'Дварфийский'],
  choiceTablePicks: {
    [NAVIGATOR_OR_LANGUAGE_ID]: [EXTRA_LANGUAGE],
  },
  equipmentPackageId: 'skip',
})
assert(
  backgroundSetupBlockingReasons({ def: merchant, picks: merchantLang }).length === 0,
  `merchant can take a second language: ${backgroundSetupBlockingReasons({ def: merchant, picks: merchantLang }).join(' | ')}`,
)
const merchantNav = {
  ...merchantLang,
  tools: [NAVIGATOR_TOOLS],
  languages: ['Эльфийский'],
  choiceTablePicks: {
    ...merchantLang.choiceTablePicks,
    [NAVIGATOR_OR_LANGUAGE_ID]: [NAVIGATOR_TOOLS],
  },
}
assert(
  backgroundSetupBlockingReasons({ def: merchant, picks: merchantNav }).length === 0,
  'merchant can take navigator tools',
)

const philosopher = defOf('planar-philosopher')
assert(philosopher.skillChoices?.count === 1, 'planar philosopher chooses one skill')
assert((philosopher.skillChoices?.from.length ?? 0) === 12, 'twelve skill options')

console.log('backgroundChoiceRules.selfcheck: ok')
