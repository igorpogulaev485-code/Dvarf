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

console.log('backgroundSheetApply.selfcheck ok')
