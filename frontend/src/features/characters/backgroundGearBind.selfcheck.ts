/** Background gear bind: chosen tool, table item, story knife.
 * Run: npx tsx src/features/characters/backgroundGearBind.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  emptyBackgroundPicks,
  resolveBackgroundGrantDef,
  type BackgroundGrantDef,
} from '../../shared/dnd/backgroundGrants'
import { EMPTY_ARMOR, EMPTY_PHYSIQUE, EMPTY_WEAPONS } from './identity'
import { readTextBlocks } from './textBlocks'
import {
  applyBackgroundGrantToDraft,
  type BackgroundGrantDraftSlice,
} from './backgroundEffects'
import { isStoryKnifeName } from './backgroundGearBind'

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

function rowOf(slug: string) {
  const row = spec.backgrounds.find((item) => item.slug === slug)
  assert(row, `${slug} in catalog`)
  return row
}

function entryOf(slug: string): CatalogEntry {
  const row = rowOf(slug)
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

function defOf(slug: string): BackgroundGrantDef {
  const entry = entryOf(slug)
  const def = resolveBackgroundGrantDef({
    backgroundName: entry.name_ru,
    catalogSlug: entry.slug,
    catalogData: entry.data,
    nameRu: entry.name_ru,
  })
  assert(def, `${slug} def`)
  return def
}

function emptySlice(): BackgroundGrantDraftSlice {
  return {
    identity: {
      background: '',
      backgroundSlug: '',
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
    skills: {},
    inventory: { coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }, items: [], notes: '' },
    textBlocks: readTextBlocks({}),
    weapons: [],
    backgroundGrant: null,
    protectedSkills: new Set(),
    protectedTools: new Set(),
    protectedLanguages: new Set(),
    protectedWeaponExtras: new Set(),
  }
}

function apply(
  slug: string,
  picks: Partial<ReturnType<typeof emptyBackgroundPicks>>,
  draft = emptySlice(),
) {
  const def = defOf(slug)
  const choiceTablePicks = { ...picks.choiceTablePicks }
  for (const table of def.choiceTables) {
    if ((choiceTablePicks[table.id] ?? []).length === 0) {
      choiceTablePicks[table.id] = table.options.slice(0, table.count)
    }
  }
  const skills =
    picks.skills ??
    (def.skillChoices && def.skillChoices.from !== 'any'
      ? def.skillChoices.from.slice(0, def.skillChoices.count)
      : [])
  const equipmentOrPicks = { ...picks.equipmentOrPicks }
  for (const choice of def.equipmentOrChoices) {
    if (!equipmentOrPicks[choice.id] && choice.options[0]) {
      equipmentOrPicks[choice.id] = choice.options[0]
    }
  }
  const applied = applyBackgroundGrantToDraft({
    draft,
    selected: entryOf(slug),
    def,
    picks: {
      ...emptyBackgroundPicks(),
      equipmentPackageId: def.equipment[0]?.id ?? 'pack',
      ...picks,
      skills,
      choiceTablePicks,
      equipmentOrPicks,
    },
  })
  assert(applied, `${slug} apply`)
  return applied.draft
}

function itemNames(draft: BackgroundGrantDraftSlice): string[] {
  return draft.inventory.items.map((item) => item.name)
}

assert(isStoryKnifeName('Небольшой нож'), 'small knife is a story knife')
assert(!isStoryKnifeName('Кинжал'), 'dagger stays a weapon name')

const entertainer = apply('entertainer', { tools: ['Волынка'] })
assert(entertainer.identity.tools.includes('Волынка'), 'entertainer proficiency is the bagpipes')
assert(itemNames(entertainer).includes('Волынка'), 'entertainer inventory has the bagpipes')
assert(
  !itemNames(entertainer).some((name) => name.toLowerCase() === 'музыкальный инструмент'),
  'entertainer inventory has no generic musical instrument',
)
assert(entertainer.inventory.coins.gp === 15, `entertainer gold stays 15, got ${entertainer.inventory.coins.gp}`)

const folk = apply('folk-hero', { tools: ['Инструменты пивовара'] })
assert(
  itemNames(folk).includes('Инструменты пивовара'),
  'folk hero inventory has the chosen artisan tools',
)
assert(
  !itemNames(folk).some((name) => name.toLowerCase().includes('набор ремесленных')),
  'folk hero inventory has no generic artisan kit',
)
assert(folk.inventory.coins.gp === 10, `folk hero gold stays 10, got ${folk.inventory.coins.gp}`)

const traveler = apply('far-traveler', {
  tools: ['Волынка'],
  languages: ['Эльфийский'],
  equipmentOrPicks: { or_1: 'Музыкальный инструмент' },
  choiceTablePicks: { reason: ['Эмиссар'] },
})
const travelerTools = traveler.identity.tools.map((name) => name.toLowerCase())
assert(travelerTools.includes('волынка'), 'far traveler keeps the bagpipes')
assert(
  !travelerTools.includes('музыкальный инструмент'),
  'far traveler has no extra generic musical proficiency',
)
assert(itemNames(traveler).includes('Волынка'), 'far traveler inventory has the bagpipes')
assert(
  !itemNames(traveler).some((name) => name.toLowerCase() === 'музыкальный инструмент'),
  'far traveler inventory has no generic musical instrument',
)
assert(
  !itemNames(traveler).includes('Эмиссар'),
  'far traveler reason table is not an inventory item',
)

const archaeologist = apply('archaeologist', {
  tools: ['Инструменты картографа'],
  languages: ['Дварфийский'],
  choiceTablePicks: { signature_item: ['10-футовый шест'] },
})
assert(itemNames(archaeologist).includes('10-футовый шест'), 'archaeologist pole is in inventory')
assert(archaeologist.inventory.coins.gp === 25, 'archaeologist gold stays 25')

const sage = apply('sage', { languages: ['Эльфийский', 'Дварфийский'] })
assert(itemNames(sage).includes('Небольшой нож'), 'sage inventory has the small knife')
assert(
  !sage.weapons.some((attack) => attack.name === 'Кинжал' || /нож/i.test(attack.name)),
  'sage small knife does not create a dagger attack',
)

const urchin = apply('urchin', {})
assert(itemNames(urchin).includes('Маленький нож'), 'urchin inventory has the small knife')
assert(
  !urchin.weapons.some((attack) => attack.name === 'Кинжал'),
  'urchin small knife does not create a dagger attack',
)

const marine = apply('marine', {})
assert(itemNames(marine).includes('Кинжал'), 'marine still carries a dagger')
assert(
  marine.weapons.some((attack) => attack.name === 'Кинжал'),
  'marine dagger still creates an attack card',
)

const simic = apply('simic-scientist', {
  languages: ['Эльфийский', 'Драконий'],
  choiceTablePicks: {
    choice_1e54b7d0: ['Клада Оболочки, ориентированная на защиту и долговечность'],
    choice_e7d1a9c7: ['Моё исследование основано на работе моих родителей и ведёт её в новых интересных направлениях'],
    choice_e7d1a9c7_2: ['Мой старший брат или сестра расстроен, что я не последовал за ним к Азориусам'],
  },
})
assert(
  !itemNames(simic).some((name) => name.includes('Клада')),
  'simic clade is not an inventory item',
)

const inheritorDef = defOf('inheritor')
const inheritor = apply('inheritor', {
  tools: ['Кости'],
  languages: inheritorDef.languagesChoose > 0 ? ['Эльфийский'] : [],
  choiceTablePicks: { signature_item: ['Безделушка'] },
})
assert(itemNames(inheritor).includes('Кости'), 'inheritor inventory has the chosen gaming set')
assert(
  !itemNames(inheritor).some((name) => name.toLowerCase().includes('инструмент или')),
  'inheritor inventory has no generic tool line',
)
assert(itemNames(inheritor).includes('Безделушка'), 'inheritor carried heirloom is in inventory')

const acolyte = apply(
  'acolyte',
  {
    languages: ['Эльфийский', 'Дварфийский'],
    equipmentOrPicks: { or_1: defOf('acolyte').equipmentOrChoices[0]?.options[0] ?? 'Молитвенник' },
  },
  entertainer,
)
assert(!itemNames(acolyte).includes('Волынка'), 'switching to acolyte removes the entertainer instrument')
assert(
  !acolyte.identity.tools.some((name) => name.toLowerCase() === 'волынка'),
  'switching to acolyte removes the entertainer tool proficiency',
)
assert(acolyte.inventory.coins.gp === 15, `acolyte gold stays 15, got ${acolyte.inventory.coins.gp}`)

console.log('backgroundGearBind.selfcheck ok')
