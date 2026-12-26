/** Catalog heal on sheet open: stale grants, manual edits, gold, idempotence.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/catalogSheetHeal.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  emptyRacePicks,
  resolveRaceGrantDef,
  type AppliedRaceGrant,
} from '../../shared/dnd/raceGrants'
import {
  emptyBackgroundPicks,
  resolveBackgroundGrantDef,
} from '../../shared/dnd/backgroundGrants'
import { applyRaceGrantToDraft, recalcRaceGrantOnOpen, type RaceGrantDraftSlice } from './raceEffects'
import {
  applyBackgroundGrantToDraft,
  recalcBackgroundGrantOnOpen,
  type BackgroundGrantDraftSlice,
} from './backgroundEffects'
import {
  catalogSheetHealDone,
  stampCatalogSheetHeal,
  CATALOG_SHEET_HEAL_VERSION,
} from './catalogSheetHeal'
import { EMPTY_ARMOR, EMPTY_PHYSIQUE, EMPTY_WEAPONS } from './identity'
import { SKILL_DEFS } from './sheetTypes'
import { DEFAULT_TEXT_BLOCKS, readTextBlocks } from './textBlocks'
import { readSpells } from './spells'
import { createInventoryItem } from './inventory'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const here = dirname(fileURLToPath(import.meta.url))

function loadRace(slug: string): CatalogEntry {
  for (const file of [
    'phb2014_race_catalog_spec.json',
    'mpmm_race_catalog_spec.json',
    'setting_race_catalog_spec.json',
  ]) {
    const spec = JSON.parse(
      readFileSync(join(here, '../../../../backend/data/races', file), 'utf8'),
    ) as { races: Array<Record<string, unknown> & { slug: string; name_ru: string }> }
    const row = spec.races.find((race) => race.slug === slug)
    if (!row) continue
    return {
      id: slug,
      kind: 'race',
      slug,
      name_ru: row.name_ru,
      name_en: null,
      rules_edition: '2014',
      parent_id: null,
      source: null,
      external_ref: null,
      data: row,
      sort_order: 0,
      is_active: true,
      created_at: '',
      updated_at: '',
    }
  }
  throw new Error(`missing race ${slug}`)
}

function loadBackground(slug: string): CatalogEntry {
  const spec = JSON.parse(
    readFileSync(
      join(here, '../../../../backend/data/backgrounds/phb2014_background_catalog_spec.json'),
      'utf8',
    ),
  ) as {
    backgrounds: Array<{ id: string; slug: string; name_ru: string; data: Record<string, unknown> }>
  }
  const row = spec.backgrounds.find((item) => item.slug === slug)
  assert(row, `${slug} in catalog`)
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

function raceSlice(): RaceGrantDraftSlice {
  return {
    identity: {
      experience: 0,
      subclassName: '',
      background: '',
      backgroundSlug: null,
      speciesSlug: null,
      alignment: '',
      alignmentText: '',
      gender: null,
      size: 'medium',
      playerName: '',
      carry: '',
      darkvision: 0,
      armor: { ...EMPTY_ARMOR },
      weapons: { ...EMPTY_WEAPONS, extras: [] },
      languages: ['Общий'],
      tools: [],
      raceAppliedLanguages: [],
      physique: { ...EMPTY_PHYSIQUE },
    },
    skills: Object.fromEntries(
      SKILL_DEFS.map((skill) => [skill.key, { is_proficient: false, is_expertise: false }]),
    ),
    abilities: { str: 10, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    speed: 25,
    climbSpeed: null,
    swimSpeed: null,
    flySpeed: null,
    textBlocks: DEFAULT_TEXT_BLOCKS.map((item) => ({
      key: item.key,
      defaultLabel: item.defaultLabel,
      customLabel: null,
      isHidden: false,
      value: '',
      isCustom: false,
      resourceId: null,
      parts: [{ id: `part-${item.key}`, kind: 'text' as const, value: '' }],
    })),
    weapons: [],
    spells: readSpells({}),
    raceGrant: null,
    raceGrantPicks: null,
    classGrantedSkills: new Set<string>(),
    classGrantedTools: new Set<string>(),
    classGrantedArmor: new Set<never>(),
    classGrantedWeaponExtras: new Set<string>(),
  }
}

function staleGrant(partial: Partial<AppliedRaceGrant> & Pick<AppliedRaceGrant, 'slug'>): AppliedRaceGrant {
  return {
    raceCatalogId: partial.slug,
    parentSlug: null,
    speed: 25,
    size: 'medium',
    darkvision: 0,
    abilityBonuses: {},
    languages: ['Общий'],
    skills: [],
    tools: [],
    armorKeys: [],
    weaponNames: [],
    traitsText: 'старый текст',
    traitCards: [],
    ancestryId: null,
    featNoteRu: null,
    naturalArmor: null,
    naturalWeapons: [],
    movement: { walk: 25, climb: null, swim: null, fly: null },
    activatedMovement: [],
    damageResistances: [],
    damageImmunities: [],
    conditionImmunities: [],
    combatBonuses: { initiative: null },
    rollBonuses: [],
    racialSpells: [],
    racialResources: [],
    ...partial,
  }
}

const grung = loadRace('grung')
const grungDef = resolveRaceGrantDef({
  raceName: grung.name_ru,
  catalogSlug: grung.slug,
  catalogData: grung.data,
  nameRu: grung.name_ru,
})
assert(grungDef, 'grung def')
assert(grungDef.skillProficiencies.includes('perception'), 'catalog grung has perception')

const oldGrung = raceSlice()
oldGrung.abilities = { str: 12, dex: 15, con: 14, int: 10, wis: 8, cha: 8 }
oldGrung.raceGrantPicks = {
  ...emptyRacePicks(),
  abilityBonusModeId: 'plus2_plus1',
  abilityBonusKeys: ['dex', 'con'],
  languages: ['Эльфийский'],
}
oldGrung.raceGrant = staleGrant({
  slug: 'grung',
  size: 'small',
  abilityBonuses: { dex: 2, con: 1 },
  languages: ['Общий', 'Эльфийский'],
  skills: [],
  traitsText: 'старый текст грунга',
})
oldGrung.identity.languages = ['Общий', 'Эльфийский']
oldGrung.identity.size = 'small'
oldGrung.identity.raceAppliedLanguages = ['Общий', 'Эльфийский']

const healedGrung = recalcRaceGrantOnOpen({
  draft: oldGrung,
  selected: grung,
  catalogDef: grungDef,
  characterLevel: 1,
})
assert(healedGrung.skills.perception?.is_proficient === true, 'grung gains perception')
assert(healedGrung.raceGrant?.skills.includes('perception'), 'grant records perception')
assert((healedGrung.raceGrant?.traitsText || '').includes('Грунг'), 'trait text refreshed')
assert(healedGrung.climbSpeed === 25, `grung climb ${healedGrung.climbSpeed}`)
assert(
  (healedGrung.raceGrant?.damageImmunities ?? []).some((row) => /яд/i.test(row)),
  'grung poison damage immunity',
)
assert(
  (healedGrung.raceGrant?.conditionImmunities ?? []).some((row) => /отравлен/i.test(row)),
  'grung poisoned immunity',
)
assert(healedGrung.identity.languages.includes('Эльфийский'), 'chosen language kept')
assert(
  healedGrung.identity.languages.filter((name) => name === 'Эльфийский').length === 1,
  'no duplicate chosen language',
)

const againGrung = recalcRaceGrantOnOpen({
  draft: healedGrung,
  selected: grung,
  catalogDef: grungDef,
  characterLevel: 1,
})
assert(againGrung === healedGrung, 'second race heal is a no-op')

const vedalken = loadRace('vedalken')
const vedalkenDef = resolveRaceGrantDef({
  raceName: vedalken.name_ru,
  catalogSlug: vedalken.slug,
  catalogData: vedalken.data,
  nameRu: vedalken.name_ru,
})
assert(vedalkenDef, 'vedalken def')
assert(vedalkenDef.skillChoices?.count === 1, 'vedalken skill choice stays in catalog')
assert(vedalkenDef.toolChoices?.count === 1, 'vedalken tool choice stays in catalog')
const oldVedalken = raceSlice()
oldVedalken.raceGrant = staleGrant({
  slug: 'vedalken',
  languages: ['Общий', 'Эльфийский'],
  skills: [],
  tools: [],
  rollBonuses: [],
})
oldVedalken.raceGrantPicks = null
oldVedalken.skills.arcana = { is_proficient: true, is_expertise: false }
oldVedalken.identity.tools = ['Инструменты кузнеца']
oldVedalken.identity.languages = ['Общий', 'Эльфийский']
const healedVedalken = recalcRaceGrantOnOpen({
  draft: oldVedalken,
  selected: vedalken,
  catalogDef: vedalkenDef,
  characterLevel: 1,
})
const vedalkenDice = healedVedalken.raceGrant?.rollBonuses ?? []
assert(vedalkenDice.length === 1 && vedalkenDice[0]?.dice === '1d4', 'old vedalken gains d4')
assert(vedalkenDice[0]?.skills.join(',') === 'arcana', 'd4 follows the proficient skill')
assert(vedalkenDice[0]?.tools[0] === 'Инструменты кузнеца', 'd4 follows the owned tool')
assert(healedVedalken.skills.arcana?.is_proficient === true, 'chosen skill stays')
const againVedalken = recalcRaceGrantOnOpen({
  draft: healedVedalken,
  selected: vedalken,
  catalogDef: vedalkenDef,
  characterLevel: 1,
})
assert(
  (againVedalken.raceGrant?.rollBonuses ?? [])[0]?.skills.join(',') === 'arcana',
  'second vedalken heal keeps the same d4',
)

const dwarf = loadRace('dwarf')
const dwarfDef = resolveRaceGrantDef({
  raceName: dwarf.name_ru,
  catalogSlug: dwarf.slug,
  catalogData: dwarf.data,
  nameRu: dwarf.name_ru,
})
assert(dwarfDef, 'dwarf def')
const oldDwarf = raceSlice()
oldDwarf.abilities.con = 14
oldDwarf.raceGrant = staleGrant({
  slug: 'dwarf',
  darkvision: 30,
  abilityBonuses: { con: 1 },
  languages: ['Общий', 'Дварфийский'],
  damageResistances: [],
})
oldDwarf.identity.darkvision = 30
oldDwarf.identity.languages = ['Общий', 'Дварфийский', 'Сильван']
oldDwarf.skills.history = { is_proficient: true, is_expertise: false }
const healedDwarf = recalcRaceGrantOnOpen({
  draft: oldDwarf,
  selected: dwarf,
  catalogDef: dwarfDef,
})
assert(healedDwarf.abilities.con === 15, `dwarf con delta, got ${healedDwarf.abilities.con}`)
assert(healedDwarf.raceGrant?.darkvision === dwarfDef.darkvision, 'dwarf darkvision from catalog')
assert(
  (healedDwarf.raceGrant?.damageResistances ?? []).some((row) => /яд/i.test(row)),
  'dwarf poison resistance',
)
assert(healedDwarf.identity.languages.includes('Сильван'), 'manual language kept')

const firbolg = loadRace('firbolg')
const firbolgDef = resolveRaceGrantDef({
  raceName: firbolg.name_ru,
  catalogSlug: firbolg.slug,
  catalogData: firbolg.data,
  nameRu: firbolg.name_ru,
})
assert(firbolgDef, 'firbolg def')
assert(
  firbolgDef.languages.join('|') === 'Общий|Эльфийский|Великаний',
  `firbolg catalog languages ${firbolgDef.languages.join('|')}`,
)
const oldFirbolg = raceSlice()
oldFirbolg.raceGrant = staleGrant({
  slug: 'firbolg',
  languages: ['Общий', 'Гоблинский'],
})
oldFirbolg.raceGrantPicks = {
  ...emptyRacePicks(),
  languages: ['Гоблинский'],
}
oldFirbolg.identity.languages = ['Общий', 'Гоблинский', 'Сильван']
oldFirbolg.identity.raceAppliedLanguages = ['Общий', 'Гоблинский']
const healedFirbolg = recalcRaceGrantOnOpen({
  draft: oldFirbolg,
  selected: firbolg,
  catalogDef: firbolgDef,
})
assert(healedFirbolg.identity.languages.includes('Эльфийский'), 'old firbolg gains elvish')
assert(healedFirbolg.identity.languages.includes('Великаний'), 'old firbolg gains giant')
assert(healedFirbolg.identity.languages.includes('Гоблинский'), 'chosen firbolg language kept')
assert(healedFirbolg.identity.languages.includes('Сильван'), 'manual firbolg language kept')
assert(
  healedFirbolg.identity.languages.filter((name) => name === 'Великаний').length === 1,
  'giant once',
)
const againFirbolg = recalcRaceGrantOnOpen({
  draft: healedFirbolg,
  selected: firbolg,
  catalogDef: firbolgDef,
})
assert(againFirbolg === healedFirbolg, 'second firbolg heal is a no-op')

const removedGiant = raceSlice()
removedGiant.raceGrant = staleGrant({
  slug: 'firbolg',
  languages: ['Общий', 'Великанский'],
})
removedGiant.raceGrantPicks = {
  ...emptyRacePicks(),
  languages: ['Великанский'],
}
removedGiant.identity.languages = ['Общий']
const healedRemoved = recalcRaceGrantOnOpen({
  draft: removedGiant,
  selected: firbolg,
  catalogDef: firbolgDef,
})
assert(
  !healedRemoved.identity.languages.includes('Великаний'),
  'removed giant stays removed',
)
assert(healedRemoved.identity.languages.includes('Эльфийский'), 'missing elvish still heals')
assert(healedDwarf.skills.history?.is_proficient === true, 'manual skill kept')

const unchecked = {
  ...healedDwarf,
  skills: {
    ...healedDwarf.skills,
    perception: { is_proficient: false, is_expertise: false },
  },
}
// Dwarf catalog does not grant perception, so this only checks the manual skill path.
assert(unchecked.skills.history?.is_proficient === true, 'manual skill still on')

const bgSlice = (gp: number): BackgroundGrantDraftSlice => ({
  identity: {
    background: 'Артист',
    backgroundSlug: 'entertainer',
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
  inventory: { coins: { cp: 0, sp: 0, ep: 0, gp, pp: 0 }, items: [], notes: '' },
  textBlocks: readTextBlocks({}),
  weapons: [],
  backgroundGrant: null,
  protectedSkills: new Set(),
  protectedTools: new Set(),
  protectedLanguages: new Set(),
  protectedWeaponExtras: new Set(),
})

const entertainer = loadBackground('entertainer')
const entertainerDef = resolveBackgroundGrantDef({
  backgroundName: entertainer.name_ru,
  catalogSlug: entertainer.slug,
  catalogData: entertainer.data,
  nameRu: entertainer.name_ru,
})
assert(entertainerDef, 'entertainer def')

const entertainerTables: Record<string, string[]> = {}
for (const table of entertainerDef.choiceTables) {
  entertainerTables[table.id] = table.options.slice(0, table.count)
}
const appliedBg = applyBackgroundGrantToDraft({
  draft: bgSlice(15),
  selected: entertainer,
  def: entertainerDef,
  picks: {
    ...emptyBackgroundPicks(),
    tools: ['Волынка'],
    equipmentPackageId: entertainerDef.equipment[0]?.id ?? 'pack',
    choiceTablePicks: entertainerTables,
  },
})
assert(appliedBg, 'entertainer apply')

const staleItem = createInventoryItem()
staleItem.name = 'Музыкальный инструмент'
staleItem.notes = 'Снаряжение предыстории'
const staleBg: BackgroundGrantDraftSlice = {
  ...appliedBg.draft,
  inventory: {
    ...appliedBg.draft.inventory,
    coins: { ...appliedBg.draft.inventory.coins, gp: 4 },
    items: [
      staleItem,
      ...appliedBg.draft.inventory.items.filter((item) => item.name !== 'Волынка'),
    ],
  },
  backgroundGrant: appliedBg.draft.backgroundGrant
    ? {
        ...appliedBg.draft.backgroundGrant,
        tools: ['Набор для грима', 'Волынка'],
        equipmentItemIds: [staleItem.id],
        featureTextRu: 'обрезанный текст',
      }
    : null,
  identity: {
    ...appliedBg.draft.identity,
    tools: ['Набор для грима', 'Волынка'],
    languages: [...appliedBg.draft.identity.languages, 'Сильван'],
  },
  skills: {
    ...appliedBg.draft.skills,
    history: { is_proficient: true, is_expertise: false },
    acrobatics: { is_proficient: false, is_expertise: false },
  },
}
const playerRope = createInventoryItem()
playerRope.name = 'Верёвка игрока'
staleBg.inventory.items.push(playerRope)

const healedBg = recalcBackgroundGrantOnOpen(staleBg, entertainer, entertainerDef)
assert(healedBg.inventory.coins.gp === 4, `gold stays 4, got ${healedBg.inventory.coins.gp}`)
assert(
  healedBg.inventory.items.some((item) => item.name === 'Волынка'),
  'bound bagpipes appear',
)
assert(
  !healedBg.inventory.items.some((item) => item.name === 'Музыкальный инструмент'),
  'generic instrument replaced',
)
assert(
  healedBg.inventory.items.filter((item) => item.name === 'Волынка').length === 1,
  'no duplicate bagpipes',
)
assert(healedBg.inventory.items.some((item) => item.name === 'Верёвка игрока'), 'manual item kept')
assert(healedBg.identity.languages.includes('Сильван'), 'manual background language kept')
assert(healedBg.skills.history?.is_proficient === true, 'manual background skill kept')
assert(
  healedBg.skills.acrobatics?.is_proficient !== true,
  'player-unchecked background skill stays off',
)
assert(
  (healedBg.backgroundGrant?.featureTextRu || '').startsWith('Вы всегда'),
  'feature text refreshed',
)
assert(healedBg.backgroundGrant?.tools.includes('Волынка'), 'chosen tool proficiency restored from picks')

const healedBgAgain = recalcBackgroundGrantOnOpen(healedBg, entertainer, entertainerDef)
assert(
  healedBgAgain.inventory.items.map((item) => item.id).join() ===
    healedBg.inventory.items.map((item) => item.id).join(),
  'second background heal keeps item ids',
)
assert(healedBgAgain.inventory.coins.gp === 4, 'second heal keeps gold')

let migrations = stampCatalogSheetHeal([], 'race')
migrations = stampCatalogSheetHeal(migrations, 'background')
migrations = stampCatalogSheetHeal(migrations, 'feat')
migrations = stampCatalogSheetHeal(migrations, 'class')
assert(catalogSheetHealDone(migrations, 'race'), 'race stamp')
assert(catalogSheetHealDone(migrations, 'background'), 'background stamp')
assert(catalogSheetHealDone(migrations, 'feat'), 'feat stamp')
assert(catalogSheetHealDone(migrations, 'class'), 'class stamp')
assert(migrations.filter((row) => row.id === 'catalog_sheet_heal').length === 1, 'one stamp row')
assert(migrations[0]?.version === CATALOG_SHEET_HEAL_VERSION, 'stamp version')

const legacyFeatStamp = [
  {
    id: 'catalog_sheet_heal',
    version: 1,
    race: true,
    background: true,
    feat: true,
  },
]
assert(!catalogSheetHealDone(legacyFeatStamp, 'race'), 'version 1 race stamp heals again')
assert(!catalogSheetHealDone(legacyFeatStamp, 'background'), 'version 1 background stamp heals again')
assert(!catalogSheetHealDone(legacyFeatStamp, 'feat'), 'legacy feat stamp refreshes text')
const refreshedFeatStamp = stampCatalogSheetHeal(legacyFeatStamp, 'feat')
assert(!catalogSheetHealDone(refreshedFeatStamp, 'race'), 'text stamp leaves stale race open')
assert(!catalogSheetHealDone(refreshedFeatStamp, 'background'), 'text stamp leaves stale background open')
assert(catalogSheetHealDone(refreshedFeatStamp, 'feat'), 'text stamp marks feat')
assert(refreshedFeatStamp[0]?.version === 1, 'text stamp leaves race version')
const raceAfterBump = stampCatalogSheetHeal(legacyFeatStamp, 'race')
assert(catalogSheetHealDone(raceAfterBump, 'race'), 'race stamp raises version')
assert(!catalogSheetHealDone(raceAfterBump, 'background'), 'race stamp does not finish background')
const backgroundAfterBump = stampCatalogSheetHeal(raceAfterBump, 'background')
assert(catalogSheetHealDone(backgroundAfterBump, 'race'), 'background stamp keeps fresh race')
assert(catalogSheetHealDone(backgroundAfterBump, 'background'), 'background stamp finishes')

console.log('catalogSheetHeal.selfcheck ok')
