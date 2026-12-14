/** Sheet background apply: custom PHB grant and open recalc without gold.
 * Run: npx tsx src/features/characters/backgroundSheetApply.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  customBackgroundBlockingReasons,
  customBackgroundCatalogData,
  customBackgroundGrantDef,
  emptyBackgroundPicks,
  resolveBackgroundGrantDef,
} from '../../shared/dnd/backgroundGrants'
import {
  EMPTY_ARMOR,
  EMPTY_PHYSIQUE,
  EMPTY_WEAPONS,
} from './identity'
import { readTextBlocks } from './textBlocks'
import {
  applyBackgroundGrantToDraft,
  recalcBackgroundGrantOnOpen,
  type BackgroundGrantDraftSlice,
} from './backgroundEffects'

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
  backgrounds: Array<{
    id: string
    slug: string
    name_ru: string
    data: Record<string, unknown>
  }>
}

const pirate = spec.backgrounds.find((row) => row.slug === 'pirate')
const sailor = spec.backgrounds.find((row) => row.slug === 'sailor')
assert(pirate && sailor, 'pirate and sailor in catalog')

function entryOf(row: (typeof spec.backgrounds)[number]): CatalogEntry {
  return {
    id: row.id,
    kind: 'background',
    slug: row.slug,
    name_ru: row.name_ru,
    name_en: row.slug,
    rules_edition: '2014',
    parent_id: null,
    source: 'phb',
    external_ref: null,
    data: row.data,
    sort_order: 1,
    is_active: true,
    created_at: '',
    updated_at: '',
  }
}

function emptySlice(gp: number): BackgroundGrantDraftSlice {
  return {
    identity: {
      background: 'Пират',
      backgroundSlug: 'pirate',
      alignment: '',
      alignmentText: '',
      playerName: '',
      carry: '',
      gender: '',
      languages: ['Общий'],
      tools: [],
      armor: EMPTY_ARMOR,
      weapons: EMPTY_WEAPONS,
      physique: EMPTY_PHYSIQUE,
      size: '',
    } as BackgroundGrantDraftSlice['identity'],
    skills: {
      athletics: { is_proficient: true, is_expertise: false },
      perception: { is_proficient: true, is_expertise: false },
    },
    inventory: { coins: { cp: 0, sp: 0, ep: 0, gp, pp: 0 }, items: [], notes: '' },
    textBlocks: readTextBlocks({}),
    weapons: [],
    backgroundGrant: null,
    protectedSkills: new Set(),
    protectedTools: new Set(),
    protectedLanguages: new Set(),
    protectedWeaponExtras: new Set(),
  }
}

const pirateEntry = entryOf(pirate)
const pirateDef = resolveBackgroundGrantDef({
  backgroundName: pirate.name_ru,
  catalogSlug: pirate.slug,
  catalogData: pirate.data,
  nameRu: pirate.name_ru,
})
assert(pirateDef, 'pirate def')

const applied = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: pirateEntry,
  def: pirateDef,
  picks: {
    ...emptyBackgroundPicks(),
    equipmentPackageId: pirateDef.equipment[0]?.id ?? 'pack',
  },
})
assert(applied, 'pirate apply')
assert(applied.draft.inventory.coins.gp === (pirateDef.equipment[0]?.coinsGp ?? 0), 'pirate gold granted')

const spent = {
  ...applied.draft,
  inventory: {
    ...applied.draft.inventory,
    coins: { ...applied.draft.inventory.coins, gp: 3 },
  },
}
const recalced = recalcBackgroundGrantOnOpen(spent, pirateEntry, pirateDef)
assert(recalced.inventory.coins.gp === 3, `recalc keeps spent gold, got ${recalced.inventory.coins.gp}`)
assert(recalced.backgroundGrant?.equipmentCoinsGp === applied.draft.backgroundGrant?.equipmentCoinsGp, 'grant gold ledger unchanged')
assert(recalced.skills.athletics?.is_proficient === true, 'athletics stays')
assert(
  recalced.inventory.items.some((item) => item.name.includes('верёв') || item.name.includes('Верёв') || item.name.length > 0),
  'background gear present after recalc',
)

const sailorDef = resolveBackgroundGrantDef({
  backgroundName: sailor.name_ru,
  catalogSlug: sailor.slug,
  catalogData: sailor.data,
  nameRu: sailor.name_ru,
})
assert(sailorDef?.featureNameRu, 'sailor feature')

const incomplete = customBackgroundBlockingReasons(
  {
    name: 'Тест',
    skills: ['athletics'],
    tools: [],
    languages: [],
    featureSlug: 'sailor',
    equipmentPackageId: 'skip',
    equipmentOrPicks: {},
    personalityTraits: [],
    ideal: null,
    bond: null,
    flaw: null,
  },
  sailorDef,
)
assert(incomplete.length > 0, 'one skill cannot apply')

const ready = customBackgroundBlockingReasons(
  {
    name: 'Тест',
    skills: ['athletics', 'perception'],
    tools: ['Инструменты навигатора'],
    languages: ['Эльфийский'],
    featureSlug: 'sailor',
    equipmentPackageId: sailorDef.equipment[0]?.id ?? 'skip',
    equipmentOrPicks: {},
    personalityTraits: [],
    ideal: null,
    bond: null,
    flaw: null,
  },
  sailorDef,
)
assert(ready.length === 0, `custom ready: ${ready.join('; ')}`)

const customDef = customBackgroundGrantDef({
  name: 'Тест',
  skills: ['athletics', 'perception'],
  tools: ['Инструменты навигатора'],
  languages: ['Эльфийский'],
  featureDef: sailorDef,
})
const customEntry: CatalogEntry = {
  ...entryOf(sailor),
  id: 'custom:sailor',
  slug: 'custom',
  name_ru: 'Тест',
  data: customBackgroundCatalogData(customDef),
}
const customApplied = applyBackgroundGrantToDraft({
  draft: spent,
  selected: customEntry,
  def: customDef,
  picks: {
    ...emptyBackgroundPicks(),
    equipmentPackageId: sailorDef.equipment[0]?.id ?? 'skip',
  },
})
assert(customApplied, 'custom apply')
assert(customApplied.draft.identity.background === 'Тест', 'custom name')
assert(customApplied.draft.skills.athletics?.is_proficient === true, 'custom skill')
assert(customApplied.draft.identity.tools.includes('Инструменты навигатора'), 'custom tool')
assert(customApplied.draft.identity.languages.includes('Эльфийский'), 'custom language')
assert(
  (customApplied.draft.backgroundGrant?.featureNameRu || '') === sailorDef.featureNameRu,
  'custom feature copied',
)

const customRecalc = recalcBackgroundGrantOnOpen(customApplied.draft, null, null)
assert(customRecalc.inventory.coins.gp === customApplied.draft.inventory.coins.gp, 'custom recalc keeps gold')
assert(customRecalc.backgroundGrant?.slug === 'custom', 'custom grant stays')

function rowOf(slug: string) {
  const row = spec.backgrounds.find((item) => item.slug === slug)
  assert(row, `${slug} in catalog`)
  return row
}

function defOf(slug: string) {
  const row = rowOf(slug)
  const def = resolveBackgroundGrantDef({
    backgroundName: row.name_ru,
    catalogSlug: row.slug,
    catalogData: row.data,
    nameRu: row.name_ru,
  })
  assert(def, `${slug} def`)
  return { row, def }
}

function firstTablePicks(def: NonNullable<ReturnType<typeof resolveBackgroundGrantDef>>) {
  const picks: Record<string, string[]> = {}
  for (const table of def.choiceTables) {
    picks[table.id] = table.options.slice(0, table.count)
  }
  return picks
}

const haunted = defOf('haunted-one')
assert(haunted.def.equipment[0]?.coinsSp === 1, 'haunted silver in pack')
assert(
  !haunted.def.equipment[0]?.items.some((item) => item.name === '1 см'),
  'haunted coin is not an inventory item',
)
const hauntedApplied = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: entryOf(haunted.row),
  def: haunted.def,
  picks: {
    ...emptyBackgroundPicks(),
    skills: ['arcana', 'survival'],
    languages: ['Эльфийский', 'Драконий'],
    equipmentPackageId: haunted.def.equipment[0]?.id ?? 'pack',
    choiceTablePicks: firstTablePicks(haunted.def),
  },
})
assert(hauntedApplied, 'haunted apply')
assert(hauntedApplied.draft.inventory.coins.sp === 1, 'haunted grants 1 sp')
assert(hauntedApplied.draft.inventory.coins.gp === 0, 'haunted grants no gold')
assert(
  !hauntedApplied.draft.inventory.items.some((item) => item.name === '1 см'),
  'haunted inventory has no coin item',
)
assert(hauntedApplied.draft.backgroundGrant?.equipmentCoinsSp === 1, 'haunted silver ledger')

const orzhov = defOf('orzhov-representative')
assert(orzhov.def.equipment[0]?.coinsPp === 1, 'orzhov platinum in pack')
assert((orzhov.def.equipment[0]?.coinsGp ?? 0) === 0, 'orzhov does not also grant gold')
const orzhovApplied = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: entryOf(orzhov.row),
  def: orzhov.def,
  picks: {
    ...emptyBackgroundPicks(),
    languages: ['Эльфийский', 'Дварфийский'],
    equipmentPackageId: orzhov.def.equipment[0]?.id ?? 'pack',
    choiceTablePicks: firstTablePicks(orzhov.def),
  },
})
assert(orzhovApplied, 'orzhov apply')
assert(orzhovApplied.draft.inventory.coins.pp === 1, 'orzhov grants 1 pp')
assert(orzhovApplied.draft.inventory.coins.gp === 0, 'orzhov wallet stays platinum')

const dimir = defOf('dimir-operative')
assert(
  !dimir.def.equipment[0]?.items.some((item) => item.name.includes('второй гильдии')),
  'dimir stub removed',
)
const dimirMissing = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: entryOf(dimir.row),
  def: dimir.def,
  picks: {
    ...emptyBackgroundPicks(),
    languages: ['Эльфийский'],
    equipmentPackageId: dimir.def.equipment[0]?.id ?? 'pack',
    choiceTablePicks: firstTablePicks(dimir.def),
  },
})
assert(!dimirMissing, 'dimir requires second guild')

const dimirOrzhov = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: entryOf(dimir.row),
  def: dimir.def,
  picks: {
    ...emptyBackgroundPicks(),
    languages: ['Эльфийский'],
    equipmentPackageId: dimir.def.equipment[0]?.id ?? 'pack',
    equipmentOrPicks: { second_guild: 'Представитель Орзовов' },
    choiceTablePicks: firstTablePicks(dimir.def),
  },
})
assert(dimirOrzhov, 'dimir orzhov apply')
assert(dimirOrzhov.draft.inventory.coins.pp === 1, 'dimir orzhov wallet is platinum')
assert(dimirOrzhov.draft.inventory.coins.gp === 0, 'dimir orzhov does not convert platinum to gold')
assert(
  dimirOrzhov.draft.inventory.items.some((item) => item.name === 'Инсигния Орзовов'),
  'dimir receives second guild insignia',
)

const dimirBoros = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: entryOf(dimir.row),
  def: dimir.def,
  picks: {
    ...emptyBackgroundPicks(),
    languages: ['Эльфийский'],
    equipmentPackageId: dimir.def.equipment[0]?.id ?? 'pack',
    equipmentOrPicks: { second_guild: 'Легионер Боросов' },
    choiceTablePicks: firstTablePicks(dimir.def),
  },
})
assert(dimirBoros, 'dimir boros apply')
assert(dimirBoros.draft.inventory.coins.gp === 2, 'dimir boros wallet is 2 gp')

const dimirGolgari = applyBackgroundGrantToDraft({
  draft: emptySlice(0),
  selected: entryOf(dimir.row),
  def: dimir.def,
  picks: {
    ...emptyBackgroundPicks(),
    languages: ['Эльфийский'],
    equipmentPackageId: dimir.def.equipment[0]?.id ?? 'pack',
    equipmentOrPicks: { second_guild: 'Агент Голгари', or_1: 'Паук' },
    choiceTablePicks: firstTablePicks(dimir.def),
  },
})
assert(dimirGolgari, 'dimir golgari apply')
assert(dimirGolgari.draft.inventory.coins.gp === 10, 'dimir golgari wallet is 10 gp')
assert(
  dimirGolgari.draft.inventory.items.some((item) => item.name === 'Паук'),
  'dimir golgari pet chosen',
)

const switched = applyBackgroundGrantToDraft({
  draft: dimirOrzhov.draft,
  selected: entryOf(dimir.row),
  def: dimir.def,
  picks: {
    ...emptyBackgroundPicks(),
    languages: ['Эльфийский'],
    equipmentPackageId: dimir.def.equipment[0]?.id ?? 'pack',
    equipmentOrPicks: { second_guild: 'Инженер Иззетов' },
    choiceTablePicks: firstTablePicks(dimir.def),
  },
})
assert(switched, 'dimir switch guild')
assert(switched.draft.inventory.coins.pp === 0, 'switch removes previous platinum')
assert(switched.draft.inventory.coins.gp === 5, 'switch grants izzet gold')

const spentSilver = {
  ...hauntedApplied.draft,
  inventory: {
    ...hauntedApplied.draft.inventory,
    coins: { ...hauntedApplied.draft.inventory.coins, sp: 0 },
  },
}
const hauntedRecalc = recalcBackgroundGrantOnOpen(
  spentSilver,
  entryOf(haunted.row),
  haunted.def,
)
assert(hauntedRecalc.inventory.coins.sp === 0, 'open recalc keeps spent silver')

console.log('backgroundSheetApply.selfcheck ok')
