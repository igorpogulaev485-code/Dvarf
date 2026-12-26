/**
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/classSheetHeal.selfcheck.ts
 */
import {
  catalogSheetHealDone,
  stampCatalogSheetHeal,
  CATALOG_SHEET_CLASS_HEAL_VERSION,
} from './catalogSheetHeal'
import { refreshClassCatalogOnOpen } from './classSheetHeal'
import { createClassLevel } from '../../shared/dnd/classLevels'
import { readIdentityExtras } from './identity'
import { readSpells } from './spells'
import { readPlay } from './play'
import { readInventory } from './inventory'
import { readTextBlocks } from './textBlocks'
import type { CatalogEntry } from '../../shared/api/catalog'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const classEntry: CatalogEntry = {
  id: 'barbarian',
  kind: 'class',
  slug: 'barbarian',
  name_ru: 'Варвар (каталог)',
  name_en: 'Barbarian',
  rules_edition: '2014',
  parent_id: null,
  source: null,
  external_ref: null,
  data: {},
  sort_order: 0,
  is_active: true,
  created_at: '',
  updated_at: '',
}

const subclassEntry: CatalogEntry = {
  id: 'barbarian__path_of_the_totem_warrior',
  kind: 'subclass',
  slug: 'barbarian__path_of_the_totem_warrior',
  name_ru: 'Путь тотемного воина (каталог)',
  name_en: null,
  rules_edition: '2014',
  parent_id: 'barbarian',
  source: null,
  external_ref: null,
  data: {},
  sort_order: 0,
  is_active: true,
  created_at: '',
  updated_at: '',
}

const spellEntry: CatalogEntry = {
  id: 'bless',
  kind: 'spell',
  slug: 'bless',
  name_ru: 'Благословение (каталог)',
  name_en: 'Bless',
  rules_edition: '2014',
  parent_id: null,
  source: null,
  external_ref: null,
  data: {
    level: 1,
    description: 'Свежее описание из каталога.',
    casting_time: '1 действие',
    range: '9 м',
    attack_or_save: 'нет',
    damage: '',
    concentration: true,
  },
  sort_order: 0,
  is_active: true,
  created_at: '',
  updated_at: '',
}

const slice = {
  classes: [
    createClassLevel({
      id: 'c1',
      name: 'Старый варвар',
      catalog_id: 'barbarian',
      level: 3,
      subclass_name: 'Старый тотем',
      subclass_catalog_id: 'barbarian__path_of_the_totem_warrior',
    }),
  ],
  identity: { ...readIdentityExtras({}), subclassName: 'Старый тотем' },
  spells: readSpells({
    spells: {
      known: [
        {
          id: 's1',
          name: 'Благословение (старое)',
          catalog_id: 'bless',
          level: 1,
          prepared: true,
          notes: 'заметка игрока',
          source_kind: 'feature',
          description: 'Устаревший текст',
        },
      ],
    },
  }),
  play: readPlay({}),
  companions: [],
  inventory: readInventory({
    inventory: { items: [], coins: { gp: 42, sp: 0, cp: 0, pp: 0, ep: 0 } },
  }),
  textBlocks: readTextBlocks({
    text_blocks: {
      'notes-1': { value: 'ручная заметка', isCustom: true },
    },
  }),
  customFeatures: [{ id: 'custom-1', nameRu: 'Домашнее', summaryRu: 'не трогать' }],
}

const healed = refreshClassCatalogOnOpen({
  draft: slice,
  classCatalog: [classEntry],
  subclassCatalog: [subclassEntry],
  spellCatalog: [spellEntry],
  unlockedFeatures: [],
  abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 8 },
  classSlugByEntryId: { c1: 'barbarian' },
})

assert(healed.classes[0]?.name === 'Варвар (каталог)', 'class name refreshed')
assert(
  healed.classes[0]?.subclass_name === 'Путь тотемного воина (каталог)',
  'subclass name refreshed',
)
assert(healed.identity.subclassName === 'Путь тотемного воина (каталог)', 'identity subclass')
const spell = healed.spells.known[0]
assert(spell?.name === 'Благословение (каталог)', 'spell name refreshed')
assert(spell?.description?.includes('Свежее описание'), 'spell description refreshed')
assert(spell?.notes === 'заметка игрока', 'spell player notes kept')
assert(healed.inventory.coins.gp === 42, 'gold untouched')
assert(healed.customFeatures[0]?.summaryRu === 'не трогать', 'custom feature kept')

const again = refreshClassCatalogOnOpen({
  draft: healed,
  classCatalog: [classEntry],
  subclassCatalog: [subclassEntry],
  spellCatalog: [spellEntry],
  unlockedFeatures: [],
  abilities: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 8 },
  classSlugByEntryId: { c1: 'barbarian' },
})
assert(again === healed, 'second heal is a no-op')

let migrations = stampCatalogSheetHeal([], 'class')
assert(catalogSheetHealDone(migrations, 'class'), 'class stamp')
assert(
  (migrations[0] as { classVersion?: number }).classVersion ===
    CATALOG_SHEET_CLASS_HEAL_VERSION,
  'class heal version',
)
migrations = stampCatalogSheetHeal(
  stampCatalogSheetHeal(stampCatalogSheetHeal([], 'race'), 'background'),
  'feat',
)
assert(!catalogSheetHealDone(migrations, 'class'), 'feat stamp does not mark class')
migrations = stampCatalogSheetHeal(migrations, 'class')
assert(catalogSheetHealDone(migrations, 'class'), 'class stamp after feat')
assert(catalogSheetHealDone(migrations, 'race'), 'class stamp keeps race')

console.log('classSheetHeal.selfcheck ok')