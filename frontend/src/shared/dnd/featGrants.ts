/** Feat catalog → picks → ledger (mirrors race/class grants). */

import type { NaturalArmor } from './armor'
import {
  spellOptionsForClassList,
  type FeatSpellCatalogRow,
  type FeatSpellListOption,
} from './featSpellListOptions'
import {
  eldritchAdeptInvocationOptions,
  fightingInitiateStyleOptions,
  skillToolQuota,
  type FeatChoiceListContext,
} from './featChoiceLists'
import { SKILL_DEFS } from '../../features/characters/sheetTypes'

export type { FeatSpellCatalogRow, FeatSpellListOption }
export type FeatSpellOneOptionsFrom = 'class_spell_list' | 'class_ritual_list'

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

export type ArmorProfKey = 'light' | 'medium' | 'heavy' | 'shields'

/** Innate / spell-list grant mode for feat spells. */
export type FeatSpellGrant = 'innate' | 'spell_list'

export type FeatChoiceDef =
  | {
      id: string
      type: 'ability_one'
      amount: number
      from: AbilityKey[]
      label_ru: string
    }
  | {
      id: string
      type: 'enum'
      label_ru: string
      options: Array<{ id: string; label_ru: string }>
    }
  | {
      id: string
      /** Pick N distinct options (maneuvers, metamagic, runes…). */
      type: 'enum_multi'
      label_ru: string
      count: number
      /** When true, count = max(1, floor(PB/2)) from character level. */
      countFromHalfPb: boolean
      /** Each option becomes an innate spell (Rune Shaper). */
      grantSpells: boolean
      spellLevel: number
      spellNotesRu: string | null
      options: Array<{
        id: string
        label_ru: string
        /** Spell name on sheet when grantSpells; defaults to label_ru. */
        spellNameRu?: string
        level?: number
      }>
    }
  | {
      id: string
      /** Expertise on a skill you are (or will become) proficient in. */
      type: 'expertise'
      count: number
      label_ru: string
    }
  | {
      id: string
      type: 'languages'
      count: number
      label_ru: string
    }
  | {
      id: string
      type: 'skill_or_tool'
      count: number
      /** Exact skill picks. Null keeps the mixed skill-or-tool count. */
      skillCount: number | null
      /** Exact tool picks. Null keeps the mixed skill-or-tool count. */
      toolCount: number | null
      label_ru: string
    }
  | {
      id: string
      type: 'weapons'
      count: number
      label_ru: string
    }
  | {
      id: string
      type: 'note'
      label_ru: string
      text_ru: string
    }
  | {
      id: string
      /** Pick one spell; option id becomes spell slug on the sheet. */
      type: 'spell_one'
      label_ru: string
      level: number
      grant: FeatSpellGrant
      notesRu: string | null
      /**
       * When set, only options whose `lists` include picks.enumIds[filterEnum]
       * are valid (Magic Initiate / Strixhaven college lists).
       */
      filterEnum: string | null
      /**
       * Resolve options from the spell catalog for the class picked via
       * filterEnum (`class_spell_list`) or ritual-only subset
       * (`class_ritual_list`). Hardcoded `options` are a fallback when the
       * catalog is unavailable.
       */
      optionsFrom: FeatSpellOneOptionsFrom | null
      /** Picks in the same uniqueGroup must be distinct spell ids. */
      uniqueGroup: string | null
      /** Fixed casting ability for this pick (e.g. artificer INT). */
      castingAbility: AbilityKey | null
      options: Array<{
        id: string
        label_ru: string
        level?: number
        lists?: string[]
      }>
    }

export type FeatResourceGrant = {
  pool_id: string
  pool_name_ru: string
  uses: number
  /** When true, pool max = character proficiency bonus (FTD dragon gifts). */
  usesProficiencyBonus: boolean
  recovery: 'short_rest' | 'long_rest'
}

/** Fixed spell granted by a feat (mirrors race racial_spells). */
export type FeatSpell = {
  id: string
  spellSlug: string | null
  nameRu: string
  level: number
  castingAbility: AbilityKey | null
  notesRu: string | null
  unlockLevel: number
  grant: FeatSpellGrant
}

export function proficiencyBonusForLevel(level: number): number {
  const lvl = Math.max(1, Math.floor(level))
  return Math.max(2, Math.min(6, 2 + Math.floor((lvl - 1) / 4)))
}

export type FeatGrantsPackage = {
  abilityBonuses: Partial<Record<AbilityKey, number>>
  armorProficiencies: ArmorProfKey[]
  weaponNames: string[]
  skills: string[]
  tools: string[]
  languages: string[]
  savingThrows: AbilityKey[]
  initiativeBonus: number
  speedBonus: number
  passiveBonus: number
  hpPerLevel: number
  acBonusDualWield: number
  flags: string[]
  resource: FeatResourceGrant | null
  /** Extra pools when a feat has more than one counter. */
  resources?: FeatResourceGrant[]
  unarmedDamage: string | null
  naturalArmor: NaturalArmor | null
  /** Fixed spells / cantrips applied to sheet.known on grant. */
  spells: FeatSpell[]
  /** Skills that gain expertise from this feat. */
  expertiseSkills: string[]
  benefitsRu: string
  summaryRu: string
  enumPicks: Record<string, string>
  /** Multi-select enum picks (maneuvers / metamagic / runes…). */
  enumMultiPicks: Record<string, string[]>
}

export type FeatGrantDef = {
  slug: string
  labelRu: string
  prerequisitesRu: string | null
  prerequisites: {
    abilities?: Partial<Record<AbilityKey, number>>
    abilitiesOneOf?: Array<Partial<Record<AbilityKey, number>>>
    armor?: ArmorProfKey[]
    /**
     * Access OR-group with classesAny / backgroundsAny:
     * spellcasting, martial_weapon_prof — any one path unlocks the feat.
     */
    flagsAny?: string[]
    /** Match race slug or parent slug (elf covers wood_elf via parent). */
    racesAny?: string[]
    /** OR-group with racesAny: character size (e.g. Squat Nimbleness). */
    sizeAny?: string[]
    /** Minimum total character level (Strixhaven Mascot = 4). */
    minLevel?: number
    /** Required feat slugs already on the sheet (e.g. strixhaven_initiate). */
    featsAll?: string[]
    /** Mutually exclusive: fail if any listed slug is already owned. */
    featsNone?: string[]
    /** Class catalog slugs (fighter, wizard…) — OR with backgrounds/flags. */
    classesAny?: string[]
    /** Background catalog slugs — OR with classes/flags. */
    backgroundsAny?: string[]
    /**
     * Owned feat must have enum pick in ids_any
     * (e.g. initiate moon=nuitari for Black Robes).
     */
    featEnumsAll?: Array<{
      slug: string
      choiceId: string
      optionIds: string[]
    }>
  }
  choices: FeatChoiceDef[]
  fixedGrants: FeatGrantsPackage
  /**
   * Fixed skills that become proficiency, or expertise if the character
   * already has proficiency (UA Stealthy / skill feats).
   */
  skillOrExpertise: string[]
}

export type FeatGrantPicks = {
  abilityKeys: Partial<Record<string, AbilityKey>>
  enumIds: Partial<Record<string, string>>
  enumLists: Partial<Record<string, string[]>>
  expertiseSkills: string[]
  languages: string[]
  skills: string[]
  tools: string[]
  weapons: string[]
}

export type FeatGrantSource =
  | {
      kind: 'asi'
      classEntryId: string
      featureId: string
      atClassLevel: number
    }
  | {
      kind: 'race'
      raceCatalogId: string
      raceSlug: string
    }
  | {
      kind: 'background'
      backgroundSlug: string
    }
  | { kind: 'manual' }

export type AppliedFeatGrant = {
  id: string
  featCatalogId: string
  slug: string
  nameRu: string
  source: FeatGrantSource
  applied: FeatGrantsPackage
  picks: FeatGrantPicks
}

const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const ARMOR_KEYS: ArmorProfKey[] = ['light', 'medium', 'heavy', 'shields']

const COMMON_LANGUAGES = [
  'Общий',
  'Дварфийский',
  'Эльфийский',
  'Великаний',
  'Гномий',
  'Гоблинский',
  'Полуросличий',
  'Орочий',
  'Подземный',
  'Небесный',
  'Драконий',
  'Бездны',
  'Инфернальный',
  'Первичный',
  'Акван',
  'Сильван',
]

export function commonLanguageOptions(): string[] {
  return [...COMMON_LANGUAGES]
}

export function emptyFeatPicks(): FeatGrantPicks {
  return {
    abilityKeys: {},
    enumIds: {},
    enumLists: {},
    expertiseSkills: [],
    languages: [],
    skills: [],
    tools: [],
    weapons: [],
  }
}

export function resolveEnumMultiCount(
  choice: Extract<FeatChoiceDef, { type: 'enum_multi' }>,
  characterLevel: number,
): number {
  if (choice.countFromHalfPb) {
    return Math.max(1, Math.floor(proficiencyBonusForLevel(characterLevel) / 2))
  }
  return Math.max(1, choice.count)
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function readNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const trimmed = value.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
  }
  return out
}

function parseAbilityMap(raw: unknown): Partial<Record<AbilityKey, number>> {
  const obj = asRecord(raw)
  const out: Partial<Record<AbilityKey, number>> = {}
  for (const key of ABILITY_KEYS) {
    const value = obj[key]
    if (typeof value === 'number' && Number.isFinite(value) && value !== 0) {
      out[key] = Math.floor(value)
    }
  }
  return out
}

function parseArmorList(raw: unknown): ArmorProfKey[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((item): item is ArmorProfKey =>
    ARMOR_KEYS.includes(item as ArmorProfKey),
  )
}

function parseStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return uniqueStrings(raw.filter((item): item is string => typeof item === 'string'))
}

function parseChoices(raw: unknown): FeatChoiceDef[] {
  if (!Array.isArray(raw)) return []
  const out: FeatChoiceDef[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = readString(row.id)
    const type = readString(row.type)
    const label = readString(row.label_ru) ?? readString(row.labelRu) ?? id
    if (!id || !type || !label) continue
    if (type === 'ability_one') {
      const from = Array.isArray(row.from)
        ? row.from.filter((key): key is AbilityKey =>
            ABILITY_KEYS.includes(key as AbilityKey),
          )
        : [...ABILITY_KEYS]
      out.push({
        id,
        type: 'ability_one',
        amount: Math.max(0, Math.floor(readNumber(row.amount, 1))),
        from,
        label_ru: label,
      })
      continue
    }
    if (type === 'enum') {
      const options = Array.isArray(row.options)
        ? row.options
            .map((opt) => {
              const o = asRecord(opt)
              const optId = readString(o.id)
              const optLabel = readString(o.label_ru) ?? readString(o.labelRu)
              if (!optId || !optLabel) return null
              return { id: optId, label_ru: optLabel }
            })
            .filter((opt): opt is { id: string; label_ru: string } => opt != null)
        : []
      out.push({ id, type: 'enum', label_ru: label, options })
      continue
    }
    if (type === 'enum_multi') {
      const options = Array.isArray(row.options)
        ? row.options
            .map((opt) => {
              const o = asRecord(opt)
              const optId = readString(o.id)
              const optLabel = readString(o.label_ru) ?? readString(o.labelRu)
              if (!optId || !optLabel) return null
              const spellName =
                readString(o.spell_name_ru) ?? readString(o.spellNameRu) ?? undefined
              const optLevelRaw = o.level
              const level =
                typeof optLevelRaw === 'number' && Number.isFinite(optLevelRaw)
                  ? Math.max(0, Math.min(9, Math.floor(optLevelRaw)))
                  : undefined
              return {
                id: optId,
                label_ru: optLabel,
                ...(spellName ? { spellNameRu: spellName } : {}),
                ...(level != null ? { level } : {}),
              }
            })
            .filter(
              (
                opt,
              ): opt is {
                id: string
                label_ru: string
                spellNameRu?: string
                level?: number
              } => opt != null,
            )
        : []
      out.push({
        id,
        type: 'enum_multi',
        label_ru: label,
        count: Math.max(1, Math.floor(readNumber(row.count, 1))),
        countFromHalfPb: Boolean(
          row.count_from_half_pb ?? row.countFromHalfPb ?? row.count_from === 'half_pb',
        ),
        grantSpells: Boolean(row.grant_spells ?? row.grantSpells),
        spellLevel: Math.max(0, Math.min(9, Math.floor(readNumber(row.spell_level ?? row.spellLevel, 1)))),
        spellNotesRu: readString(row.spell_notes_ru) ?? readString(row.spellNotesRu),
        options,
      })
      continue
    }
    if (type === 'expertise') {
      out.push({
        id,
        type: 'expertise',
        count: Math.max(1, Math.floor(readNumber(row.count, 1))),
        label_ru: label,
      })
      continue
    }
    if (type === 'languages') {
      out.push({
        id,
        type: 'languages',
        count: Math.max(1, Math.floor(readNumber(row.count, 1))),
        label_ru: label,
      })
      continue
    }
    if (type === 'skill_or_tool') {
      const skillRaw = row.skill_count ?? row.skillCount
      const toolRaw = row.tool_count ?? row.toolCount
      const skillCount =
        typeof skillRaw === 'number' && Number.isFinite(skillRaw)
          ? Math.max(0, Math.floor(skillRaw))
          : null
      const toolCount =
        typeof toolRaw === 'number' && Number.isFinite(toolRaw)
          ? Math.max(0, Math.floor(toolRaw))
          : null
      const split = (skillCount ?? 0) + (toolCount ?? 0)
      out.push({
        id,
        type: 'skill_or_tool',
        count: split > 0 ? split : Math.max(1, Math.floor(readNumber(row.count, 1))),
        skillCount,
        toolCount,
        label_ru: label,
      })
      continue
    }
    if (type === 'weapons') {
      out.push({
        id,
        type: 'weapons',
        count: Math.max(1, Math.floor(readNumber(row.count, 1))),
        label_ru: label,
      })
      continue
    }
    if (type === 'note') {
      out.push({
        id,
        type: 'note',
        label_ru: label,
        text_ru: readString(row.text_ru) ?? readString(row.textRu) ?? '',
      })
      continue
    }
    if (type === 'spell_one') {
      const options = Array.isArray(row.options)
        ? row.options
            .map((opt) => {
              const o = asRecord(opt)
              const optId = readString(o.id)
              const optLabel = readString(o.label_ru) ?? readString(o.labelRu)
              if (!optId || !optLabel) return null
              const optLevelRaw = o.level
              const level =
                typeof optLevelRaw === 'number' && Number.isFinite(optLevelRaw)
                  ? Math.max(0, Math.min(9, Math.floor(optLevelRaw)))
                  : undefined
              const lists = parseStringList(o.lists ?? o.list)
              return {
                id: optId,
                label_ru: optLabel,
                ...(level != null ? { level } : {}),
                ...(lists.length ? { lists } : {}),
              }
            })
            .filter(
              (
                opt,
              ): opt is {
                id: string
                label_ru: string
                level?: number
                lists?: string[]
              } => opt != null,
            )
        : []
      const grantRaw = row.grant ?? row.grant_mode ?? row.grantMode
      const abilityRaw = row.casting_ability ?? row.castingAbility
      const castingAbility =
        typeof abilityRaw === 'string' && ABILITY_KEYS.includes(abilityRaw as AbilityKey)
          ? (abilityRaw as AbilityKey)
          : null
      const optionsFromRaw =
        readString(row.options_from) ?? readString(row.optionsFrom)
      const optionsFrom: FeatSpellOneOptionsFrom | null =
        optionsFromRaw === 'class_spell_list' ||
        optionsFromRaw === 'class_ritual_list'
          ? optionsFromRaw
          : null
      out.push({
        id,
        type: 'spell_one',
        label_ru: label,
        level: Math.max(0, Math.min(9, Math.floor(readNumber(row.level, 1)))),
        grant: grantRaw === 'spell_list' ? 'spell_list' : 'innate',
        notesRu: readString(row.notes_ru) ?? readString(row.notesRu),
        filterEnum:
          readString(row.filter_enum) ?? readString(row.filterEnum) ?? null,
        optionsFrom,
        uniqueGroup:
          readString(row.unique_group) ?? readString(row.uniqueGroup) ?? null,
        castingAbility,
        options,
      })
    }
  }
  return out
}

/** Options visible for a spell_one choice given current enum picks. */
export function spellOneOptionsForPicks(
  choice: Extract<FeatChoiceDef, { type: 'spell_one' }>,
  enumIds: Partial<Record<string, string>>,
  spellCatalog?: FeatSpellCatalogRow[] | null,
): Array<{ id: string; label_ru: string; level?: number; lists?: string[] }> {
  if (choice.optionsFrom && choice.filterEnum) {
    const selected = enumIds[choice.filterEnum]?.trim().toLowerCase()
    if (!selected) return []
    if (spellCatalog?.length) {
      return spellOptionsForClassList({
        spells: spellCatalog,
        classSlug: selected,
        level: choice.level,
        ritualOnly: choice.optionsFrom === 'class_ritual_list',
        ritualCasterList: choice.optionsFrom === 'class_ritual_list',
      })
    }
    // Catalog not loaded yet — fall back to hardcoded lists if present.
  }
  if (!choice.filterEnum) return choice.options
  const selected = enumIds[choice.filterEnum]?.trim().toLowerCase()
  if (!selected) return []
  return choice.options.filter((opt) => {
    if (!opt.lists?.length) return true
    return opt.lists.some((list) => list.toLowerCase() === selected)
  })
}

function emptyPackage(partial?: Partial<FeatGrantsPackage>): FeatGrantsPackage {
  return {
    abilityBonuses: {},
    armorProficiencies: [],
    weaponNames: [],
    skills: [],
    tools: [],
    languages: [],
    savingThrows: [],
    initiativeBonus: 0,
    speedBonus: 0,
    passiveBonus: 0,
    hpPerLevel: 0,
    acBonusDualWield: 0,
    flags: [],
    resource: null,
    unarmedDamage: null,
    naturalArmor: null,
    spells: [],
    expertiseSkills: [],
    benefitsRu: '',
    summaryRu: '',
    enumPicks: {},
    enumMultiPicks: {},
    ...partial,
  }
}

function readFeatSpellGrant(raw: unknown): FeatSpellGrant {
  if (raw === 'spell_list') return 'spell_list'
  return 'innate'
}

function parseFeatSpells(raw: unknown): FeatSpell[] {
  if (!Array.isArray(raw)) return []
  const out: FeatSpell[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    const nameRu =
      typeof row.name_ru === 'string'
        ? row.name_ru.trim()
        : typeof row.nameRu === 'string'
          ? row.nameRu.trim()
          : ''
    if (!id || !nameRu) continue
    const spellSlugRaw = row.spell_slug ?? row.spellSlug ?? row.slug
    const spellSlug =
      typeof spellSlugRaw === 'string' && spellSlugRaw.trim()
        ? spellSlugRaw.trim()
        : null
    const level = Math.max(0, Math.min(9, Math.floor(readNumber(row.level, 0))))
    const abilityRaw = row.casting_ability ?? row.castingAbility
    const castingAbility =
      typeof abilityRaw === 'string' && ABILITY_KEYS.includes(abilityRaw as AbilityKey)
        ? (abilityRaw as AbilityKey)
        : null
    const notesRu =
      typeof row.notes_ru === 'string'
        ? row.notes_ru.trim()
        : typeof row.notesRu === 'string'
          ? row.notesRu.trim()
          : null
    const unlockRaw = row.unlock_level ?? row.unlockLevel ?? row.min_level ?? row.minLevel
    const unlockLevel = Math.max(
      1,
      Math.min(20, Math.floor(readNumber(unlockRaw, 1))),
    )
    out.push({
      id,
      spellSlug,
      nameRu,
      level,
      castingAbility,
      notesRu: notesRu || null,
      unlockLevel,
      grant: readFeatSpellGrant(row.grant ?? row.grant_mode ?? row.grantMode),
    })
  }
  return out
}

function parseNaturalArmor(raw: unknown): NaturalArmor | null {
  const obj = asRecord(raw)
  const base = readNumber(obj.base, 0)
  if (!base) return null
  const modRaw = obj.mod
  const mod =
    modRaw === 'str' ||
    modRaw === 'dex' ||
    modRaw === 'con' ||
    modRaw === 'int' ||
    modRaw === 'wis' ||
    modRaw === 'cha'
      ? modRaw
      : null
  return {
    base: Math.floor(base),
    mod,
    modCap:
      typeof obj.modCap === 'number'
        ? obj.modCap
        : typeof obj.mod_cap === 'number'
          ? obj.mod_cap
          : null,
    allowsShield: obj.allowsShield !== false && obj.allows_shield !== false,
    armoredBonus:
      typeof obj.armoredBonus === 'number'
        ? obj.armoredBonus
        : typeof obj.armored_bonus === 'number'
          ? obj.armored_bonus
          : undefined,
    labelRu:
      readString(obj.label_ru) ?? readString(obj.labelRu) ?? 'Природный доспех',
  }
}

function parseResourceList(raw: unknown): FeatResourceGrant[] {
  if (!Array.isArray(raw)) return []
  const out: FeatResourceGrant[] = []
  for (const item of raw) {
    const parsed = parseResource(item)
    if (parsed) out.push(parsed)
  }
  return out
}

function parseResource(raw: unknown): FeatResourceGrant | null {
  const obj = asRecord(raw)
  const poolId = readString(obj.pool_id) ?? readString(obj.poolId)
  const name = readString(obj.pool_name_ru) ?? readString(obj.poolNameRu)
  if (!poolId || !name) return null
  const recovery =
    obj.recovery === 'short_rest' || obj.recovery === 'long_rest'
      ? obj.recovery
      : 'long_rest'
  const usesProficiencyBonus = Boolean(
    obj.uses_proficiency_bonus ?? obj.usesProficiencyBonus,
  )
  return {
    pool_id: poolId,
    pool_name_ru: name,
    uses: Math.max(usesProficiencyBonus ? 0 : 1, Math.floor(readNumber(obj.uses, 1))),
    usesProficiencyBonus,
    recovery,
  }
}

export function resolveFeatResourceMax(
  resource: FeatResourceGrant,
  characterLevel: number,
): number {
  if (resource.usesProficiencyBonus) {
    return proficiencyBonusForLevel(characterLevel)
  }
  return Math.max(1, resource.uses)
}

export function featGrantDefFromCatalog(input: {
  slug: string
  nameRu: string
  data: Record<string, unknown> | null | undefined
}): FeatGrantDef | null {
  const data = asRecord(input.data)
  const grants = asRecord(data.grants)
  const prereq = asRecord(data.prerequisites)
  const abilitiesOneOf = Array.isArray(prereq.abilities_one_of)
    ? prereq.abilities_one_of.map((row) => parseAbilityMap(row))
    : Array.isArray(prereq.abilitiesOneOf)
      ? prereq.abilitiesOneOf.map((row) => parseAbilityMap(row))
      : undefined
  const flagsAny = parseStringList(prereq.flags_any ?? prereq.flagsAny)
  const racesAny = parseStringList(prereq.races_any ?? prereq.racesAny)
  const sizeAny = parseStringList(prereq.size_any ?? prereq.sizeAny).map((item) =>
    item.toLowerCase(),
  )
  const featsAll = parseStringList(prereq.feats_all ?? prereq.featsAll)
  const featsNone = parseStringList(prereq.feats_none ?? prereq.featsNone)
  const classesAny = parseStringList(prereq.classes_any ?? prereq.classesAny).map((item) =>
    item.toLowerCase(),
  )
  const backgroundsAny = parseStringList(
    prereq.backgrounds_any ?? prereq.backgroundsAny,
  ).map((item) => item.toLowerCase())
  const featEnumsRaw = prereq.feat_enums_all ?? prereq.featEnumsAll
  const featEnumsAll: Array<{
    slug: string
    choiceId: string
    optionIds: string[]
  }> = []
  if (Array.isArray(featEnumsRaw)) {
    for (const row of featEnumsRaw) {
      const obj = asRecord(row)
      const slug = readString(obj.slug)
      const choiceId = readString(obj.choice) ?? readString(obj.choice_id) ?? readString(obj.choiceId)
      const optionIds = parseStringList(obj.ids_any ?? obj.idsAny ?? obj.option_ids ?? obj.optionIds).map(
        (item) => item.toLowerCase(),
      )
      if (slug && choiceId && optionIds.length) {
        featEnumsAll.push({
          slug: slug.toLowerCase(),
          choiceId,
          optionIds,
        })
      }
    }
  }
  const minLevelRaw = prereq.min_level ?? prereq.minLevel
  const minLevel =
    typeof minLevelRaw === 'number' && Number.isFinite(minLevelRaw)
      ? Math.max(1, Math.floor(minLevelRaw))
      : undefined

  const def: FeatGrantDef = {
    slug: input.slug,
    labelRu: input.nameRu,
    prerequisitesRu: readString(data.prerequisites_ru) ?? readString(data.prerequisitesRu),
    prerequisites: {
      abilities: parseAbilityMap(prereq.abilities),
      abilitiesOneOf,
      armor: parseArmorList(prereq.armor),
      flagsAny: flagsAny.length ? flagsAny : undefined,
      racesAny: racesAny.length ? racesAny : undefined,
      sizeAny: sizeAny.length ? sizeAny : undefined,
      minLevel,
      featsAll: featsAll.length ? featsAll : undefined,
      featsNone: featsNone.length ? featsNone : undefined,
      classesAny: classesAny.length ? classesAny : undefined,
      backgroundsAny: backgroundsAny.length ? backgroundsAny : undefined,
      featEnumsAll: featEnumsAll.length ? featEnumsAll : undefined,
    },
    choices: parseChoices(data.choices),
    skillOrExpertise: parseStringList(
      grants.skill_or_expertise ?? grants.skillOrExpertise,
    ),
    fixedGrants: emptyPackage({
      abilityBonuses: parseAbilityMap(grants.ability_bonuses ?? grants.abilityBonuses),
      armorProficiencies: parseArmorList(
        grants.armor_proficiencies ?? grants.armorProficiencies,
      ),
      weaponNames: parseStringList(
        grants.weapon_proficiencies ?? grants.weaponProficiencies,
      ),
      skills: parseStringList(grants.skills ?? grants.skill_proficiencies),
      tools: parseStringList(grants.tools ?? grants.tool_proficiencies),
      languages: parseStringList(grants.languages),
      initiativeBonus: readNumber(
        grants.initiative_bonus ?? grants.initiativeBonus,
        0,
      ),
      speedBonus: readNumber(grants.speed_bonus ?? grants.speedBonus, 0),
      passiveBonus: readNumber(grants.passive_bonus ?? grants.passiveBonus, 0),
      hpPerLevel: readNumber(grants.hp_per_level ?? grants.hpPerLevel, 0),
      acBonusDualWield: readNumber(
        grants.ac_bonus_dual_wield ?? grants.acBonusDualWield,
        0,
      ),
      flags: parseStringList(grants.flags),
      resource: parseResource(grants.resource),
      resources: parseResourceList(grants.resources),
      unarmedDamage:
        readString(grants.unarmed_damage) ?? readString(grants.unarmedDamage),
      naturalArmor: parseNaturalArmor(
        grants.natural_armor ?? grants.naturalArmor,
      ),
      spells: parseFeatSpells(grants.spells ?? grants.feat_spells ?? grants.featSpells),
      expertiseSkills: parseStringList(
        grants.expertise_skills ?? grants.expertiseSkills,
      ),
      benefitsRu: readString(data.benefits_ru) ?? readString(data.benefitsRu) ?? '',
      summaryRu: readString(data.summary_ru) ?? readString(data.summaryRu) ?? '',
    }),
  }
  return withRitualCasterPhb(def)
}

/** PHB list includes sorcerer even when a stored catalog row is older. */
function withRitualCasterPhb(def: FeatGrantDef): FeatGrantDef {
  if (def.slug !== 'ritual_caster') return def
  return {
    ...def,
    choices: def.choices.map((choice) => {
      if (choice.type === 'ability_one' && choice.id === 'ability') {
        return { ...choice, label_ru: 'Предпосылка (Инт или Муд 13+)' }
      }
      if (choice.type !== 'enum' || choice.id !== 'list') return choice
      if (choice.options.some((opt) => opt.id === 'sorcerer')) return choice
      const options = [...choice.options]
      const warlock = options.findIndex((opt) => opt.id === 'warlock')
      const sorcerer = { id: 'sorcerer', label_ru: 'Чародей' }
      if (warlock >= 0) options.splice(warlock, 0, sorcerer)
      else options.push(sorcerer)
      return { ...choice, options }
    }),
  }
}

export type OwnedFeatEnumSnapshot = {
  slug: string
  enumIds: Record<string, string>
}

export type FeatPrereqContext = {
  abilities: Record<AbilityKey, number>
  armor: Partial<Record<ArmorProfKey, boolean>>
  hasSpellcasting: boolean
  /** Racial spells, feat spells, or class magic. Class-only feats ignore this. */
  hasAnySpellcasting?: boolean
  hasMartialWeapons?: boolean
  raceSlug?: string | null
  raceParentSlug?: string | null
  size?: string | null
  characterLevel?: number
  ownedFeatSlugs?: string[]
  classSlugs?: string[]
  backgroundSlug?: string | null
  /** Enum picks from owned feat grants (moon / plane / strike type). */
  ownedFeatEnums?: OwnedFeatEnumSnapshot[]
}

/** Enum picks from ledger rows for feat_enums_all checks. */
export function ownedFeatEnumsFromLedger(
  ledger: AppliedFeatGrant[],
): OwnedFeatEnumSnapshot[] {
  return ledger.map((row) => {
    const enumIds: Record<string, string> = {}
    for (const [key, value] of Object.entries({
      ...row.applied.enumPicks,
      ...row.picks.enumIds,
    })) {
      if (typeof value === 'string' && value.trim()) {
        enumIds[key] = value
      }
    }
    return { slug: row.slug, enumIds }
  })
}

/** These feats need the Spellcasting or Pact Magic class feature, not race or feat spells. */
const CLASS_SPELLCASTING_FEAT_SLUGS = new Set([
  'eldritch_adept',
  'metamagic_adept',
  'cartomancer',
  'rune_shaper',
])

/** Prerequisites only (no choice picks). Used to hide ineligible feats in the picker. */
export function featPrerequisitesUnmet(
  def: FeatGrantDef,
  input: FeatPrereqContext,
): string | null {
  const need = def.prerequisites
  const { abilities, armor, hasSpellcasting } = input

  for (const [key, min] of Object.entries(need.abilities ?? {}) as Array<
    [AbilityKey, number]
  >) {
    if ((abilities[key] ?? 10) < min) {
      return `Требуется ${key.toUpperCase()} ${min}+`
    }
  }
  if (need.abilitiesOneOf?.length) {
    const ok = need.abilitiesOneOf.some((row) =>
      Object.entries(row).every(
        ([key, min]) => (abilities[key as AbilityKey] ?? 10) >= (min ?? 0),
      ),
    )
    if (!ok) return 'Не выполнены требования к характеристикам'
  }
  for (const key of need.armor ?? []) {
    if (!armor[key]) return `Требуется владение: ${key}`
  }

  const accessPaths: boolean[] = []
  if (need.classesAny?.length) {
    const ownedClasses = new Set(
      (input.classSlugs ?? []).map((slug) => slug.trim().toLowerCase()),
    )
    accessPaths.push(need.classesAny.some((slug) => ownedClasses.has(slug)))
  }
  if (need.backgroundsAny?.length) {
    const bg = (input.backgroundSlug ?? '').trim().toLowerCase()
    accessPaths.push(Boolean(bg) && need.backgroundsAny.includes(bg))
  }
  if (need.flagsAny?.includes('spellcasting')) {
    const classOnly = CLASS_SPELLCASTING_FEAT_SLUGS.has(def.slug.trim().toLowerCase())
    accessPaths.push(
      classOnly ? hasSpellcasting : (input.hasAnySpellcasting ?? hasSpellcasting),
    )
  }
  if (need.flagsAny?.includes('martial_weapon_prof')) {
    accessPaths.push(Boolean(input.hasMartialWeapons))
  }
  if (accessPaths.length > 0 && !accessPaths.some(Boolean)) {
    return def.prerequisitesRu
      ? `Требования: ${def.prerequisitesRu}`
      : 'Не выполнены требования (класс / предыстория / владение)'
  }

  if (need.minLevel != null) {
    const level = Math.max(1, Math.floor(input.characterLevel ?? 1))
    if (level < need.minLevel) {
      return `Требуется ${need.minLevel}-й уровень персонажа`
    }
  }
  const ownedFeats = new Set(
    (input.ownedFeatSlugs ?? []).map((slug) => slug.trim().toLowerCase()),
  )
  if (need.featsAll?.length) {
    const missing = need.featsAll.filter((slug) => !ownedFeats.has(slug.toLowerCase()))
    if (missing.length) {
      return def.prerequisitesRu
        ? `Требования: ${def.prerequisitesRu}`
        : `Сначала возьми черту: ${missing.join(', ')}`
    }
  }
  if (need.featsNone?.length) {
    const blocked = need.featsNone.filter((slug) => ownedFeats.has(slug.toLowerCase()))
    if (blocked.length) {
      return def.prerequisitesRu
        ? `Требования: ${def.prerequisitesRu}`
        : `Несовместимо с чертой: ${blocked.join(', ')}`
    }
  }
  if (need.featEnumsAll?.length) {
    const bySlug = new Map<string, OwnedFeatEnumSnapshot>()
    for (const row of input.ownedFeatEnums ?? []) {
      bySlug.set(row.slug.trim().toLowerCase(), row)
    }
    for (const needEnum of need.featEnumsAll) {
      const owned = bySlug.get(needEnum.slug)
      const picked = owned?.enumIds[needEnum.choiceId]?.trim().toLowerCase() ?? ''
      if (!picked || !needEnum.optionIds.includes(picked)) {
        return def.prerequisitesRu
          ? `Требования: ${def.prerequisitesRu}`
          : 'Нужен другой выбор в предыдущей черте (луна / план / удар)'
      }
    }
  }
  if (need.racesAny?.length || need.sizeAny?.length) {
    const raceOk = matchRacePrerequisite({
      allowed: need.racesAny ?? [],
      raceSlug: input.raceSlug,
      raceParentSlug: input.raceParentSlug,
    })
    const sizeOk =
      Boolean(need.sizeAny?.length) &&
      Boolean(input.size) &&
      need.sizeAny!.includes(String(input.size).toLowerCase())
    if (need.racesAny?.length && need.sizeAny?.length) {
      if (!raceOk && !sizeOk) {
        return def.prerequisitesRu
          ? `Требования: ${def.prerequisitesRu}`
          : 'Раса или размер не подходят'
      }
    } else if (need.racesAny?.length && !raceOk) {
      return def.prerequisitesRu
        ? `Требования: ${def.prerequisitesRu}`
        : 'Раса не подходит для этой черты'
    } else if (need.sizeAny?.length && !sizeOk) {
      return 'Размер не подходит для этой черты'
    }
  }
  return null
}

function choiceListContext(input: {
  proficientSkills?: string[]
  classSlugs?: string[]
  characterLevel?: number
  knownSpellSlugs?: string[]
  pactBoon?: string | null
  ownedInvocationIds?: string[]
  takenFightingStyles?: string[]
  allowedSources?: string[] | null
  knownLanguages?: string[]
  knownTools?: string[]
}): FeatChoiceListContext {
  return {
    proficientSkills: input.proficientSkills,
    knownLanguages: input.knownLanguages,
    knownTools: input.knownTools,
    takenFightingStyles: input.takenFightingStyles,
    classSlugs: input.classSlugs,
    characterLevel: input.characterLevel,
    knownSpellSlugs: input.knownSpellSlugs,
    pactBoon: input.pactBoon,
    ownedInvocationIds: input.ownedInvocationIds,
    allowedSources: input.allowedSources,
  }
}

export function validateFeatGrantPicks(input: {
  def: FeatGrantDef
  picks: FeatGrantPicks
  abilities: Record<AbilityKey, number>
  armor: Partial<Record<ArmorProfKey, boolean>>
  hasSpellcasting: boolean
  hasAnySpellcasting?: boolean
  /** Martial weapon proficiency (Fighting Initiate). */
  hasMartialWeapons?: boolean
  raceSlug?: string | null
  raceParentSlug?: string | null
  size?: string | null
  characterLevel?: number
  ownedFeatSlugs?: string[]
  /** Class catalog slugs from class_grants ledger. */
  classSlugs?: string[]
  /** Background catalog slug from identity.backgroundSlug. */
  backgroundSlug?: string | null
  ownedFeatEnums?: OwnedFeatEnumSnapshot[]
  /** Skill keys the character is proficient in (for expertise). */
  proficientSkills?: string[]
  /** Required when a spell_one choice uses options_from class_* lists. */
  spellCatalog?: FeatSpellCatalogRow[] | null
  knownLanguages?: string[]
  knownTools?: string[]
  takenFightingStyles?: string[]
  knownSpellSlugs?: string[]
  pactBoon?: string | null
  ownedInvocationIds?: string[]
  allowedSources?: string[] | null
}): string | null {
  const { def, picks } = input
  const prereqFail = featPrerequisitesUnmet(def, input)
  if (prereqFail) return prereqFail

  for (const choice of def.choices) {
    if (choice.type === 'note') continue
    if (choice.type === 'ability_one') {
      const key = picks.abilityKeys[choice.id]
      if (!key || !choice.from.includes(key)) {
        return `Выбери: ${choice.label_ru}`
      }
      continue
    }
    if (choice.type === 'enum') {
      const id = picks.enumIds[choice.id]
      const options =
        def.slug === 'fighting_initiate' && choice.id === 'style'
          ? fightingInitiateStyleOptions(choiceListContext(input))
          : choice.options
      if (!id || !options.some((opt) => opt.id === id)) {
        return `Выбери: ${choice.label_ru}`
      }
      continue
    }
    if (choice.type === 'enum_multi') {
      const need = resolveEnumMultiCount(choice, input.characterLevel ?? 1)
      const list = picks.enumLists[choice.id] ?? []
      if (list.length !== need) {
        return `Выбери ${need}: ${choice.label_ru}`
      }
      const allowed = new Set(
        def.slug === 'eldritch_adept' && choice.id === 'invocation'
          ? eldritchAdeptInvocationOptions(choiceListContext(input)).map((opt) => opt.id)
          : choice.options.map((opt) => opt.id),
      )
      if (list.some((id) => !allowed.has(id))) {
        return `Некорректный выбор: ${choice.label_ru}`
      }
      if (new Set(list).size !== list.length) {
        return `Выборы в «${choice.label_ru}» должны быть разными`
      }
      continue
    }
    if (choice.type === 'expertise') {
      if (picks.expertiseSkills.length !== choice.count) {
        return `Выбери: ${choice.label_ru}`
      }
      const owned = new Set([
        ...(input.proficientSkills ?? []),
        ...picks.skills,
      ])
      for (const skill of picks.expertiseSkills) {
        if (!owned.has(skill)) {
          return 'Экспертиза только для навыка, которым владеешь'
        }
      }
      if (new Set(picks.expertiseSkills).size !== picks.expertiseSkills.length) {
        return 'Экспертиза: навыки должны быть разными'
      }
      continue
    }
    if (choice.type === 'spell_one') {
      const id = picks.enumIds[choice.id]
      const allowed = spellOneOptionsForPicks(
        choice,
        picks.enumIds,
        input.spellCatalog,
      )
      if (!id || !allowed.some((opt) => opt.id === id)) {
        if (choice.filterEnum && !picks.enumIds[choice.filterEnum]) {
          return `Сначала выбери: ${
            def.choices.find((row) => row.id === choice.filterEnum)?.label_ru ??
            'список'
          }`
        }
        if (choice.optionsFrom && !input.spellCatalog?.length) {
          return 'Список заклинаний ещё загружается — подожди секунду'
        }
        return `Выбери: ${choice.label_ru}`
      }
      continue
    }
    if (choice.type === 'languages') {
      if (picks.languages.length !== choice.count) {
        return `Выбери ${choice.count} языка`
      }
      const known = new Set((input.knownLanguages ?? []).map((name) => name.trim().toLowerCase()))
      if (picks.languages.some((name) => known.has(name.trim().toLowerCase()))) {
        return 'Этот язык уже известен'
      }
      continue
    }
    if (choice.type === 'skill_or_tool') {
      const quota = skillToolQuota(choice)
      const ownedSkills = new Set((input.proficientSkills ?? []).map((key) => key.trim().toLowerCase()))
      if (picks.skills.some((key) => ownedSkills.has(key.trim().toLowerCase()))) {
        return 'Этот навык уже есть'
      }
      const ownedTools = new Set((input.knownTools ?? []).map((name) => name.trim().toLowerCase()))
      if (picks.tools.some((name) => ownedTools.has(name.trim().toLowerCase()))) {
        return 'Этот инструмент уже есть'
      }
      const skillLabels = new Set(SKILL_DEFS.map((skill) => skill.label.trim().toLowerCase()))
      if (quota.toolCount != null && quota.toolCount > 0 && picks.tools.some((name) => skillLabels.has(name.trim().toLowerCase()))) {
        return 'Нужен инструмент, а не навык'
      }
      if (quota.skillCount != null || quota.toolCount != null) {
        if (quota.skillCount != null && picks.skills.length !== quota.skillCount) {
          return quota.skillCount === 1
            ? 'Выбери один навык'
            : `Выбери навыки: ${quota.skillCount}`
        }
        if (quota.toolCount != null && picks.tools.length !== quota.toolCount) {
          return quota.toolCount === 1
            ? 'Выбери один инструмент'
            : `Выбери инструменты: ${quota.toolCount}`
        }
        if (quota.skillCount == null && picks.skills.length + picks.tools.length !== choice.count) {
          return `Выбери ${choice.count} навыка/инструмента`
        }
        if (quota.toolCount == null && quota.skillCount != null && picks.tools.length > 0) {
          return 'Нужен навык, а не инструмент'
        }
        continue
      }
      if (picks.skills.length + picks.tools.length !== choice.count) {
        return `Выбери ${choice.count} навыка/инструмента`
      }
      continue
    }
    if (choice.type === 'weapons') {
      if (picks.weapons.length !== choice.count) {
        return `Выбери ${choice.count} вида оружия`
      }
    }
  }

  const uniqueGroups = new Map<string, string[]>()
  for (const choice of def.choices) {
    if (choice.type !== 'spell_one' || !choice.uniqueGroup) continue
    const id = picks.enumIds[choice.id]
    if (!id) continue
    const list = uniqueGroups.get(choice.uniqueGroup) ?? []
    list.push(id)
    uniqueGroups.set(choice.uniqueGroup, list)
  }
  for (const [group, ids] of uniqueGroups) {
    if (new Set(ids).size !== ids.length) {
      return `Заговоры/заклинания в группе «${group}» должны быть разными`
    }
  }
  return null
}

export function matchRacePrerequisite(input: {
  allowed: string[]
  raceSlug?: string | null
  raceParentSlug?: string | null
}): boolean {
  if (!input.allowed.length) return true
  const candidates = [input.raceSlug, input.raceParentSlug]
    .filter((value): value is string => Boolean(value && value.trim()))
    .map((value) => value.trim().toLowerCase())
  if (!candidates.length) return false
  const allowed = new Set(input.allowed.map((item) => item.toLowerCase()))
  for (const slug of candidates) {
    if (allowed.has(slug)) return true
  }
  // Parent/child: allowed "elf" matches wood_elf / high_elf; allowed "dragonborn"
  // matches dragonborn_chromatic. Exact child requirement (high_elf) does not
  // match via bare parent "elf" unless parent is also listed.
  for (const slug of candidates) {
    for (const allow of allowed) {
      if (slug.startsWith(`${allow}_`)) return true
      // half_elf_drow ends with _drow and _elf_drow; half-elf is not a drow or wood elf.
      if (slug.startsWith('half_')) continue
      if (slug.endsWith(`_${allow}`) && allow !== 'elf') return true
    }
  }
  return false
}

export function buildAppliedFeatPackage(input: {
  def: FeatGrantDef
  picks: FeatGrantPicks
  characterLevel?: number
  /** Skill keys the character is already proficient in (skill_or_expertise). */
  proficientSkills?: string[]
  spellCatalog?: FeatSpellCatalogRow[] | null
}): FeatGrantsPackage {
  const { def, picks } = input
  const abilityBonuses: Partial<Record<AbilityKey, number>> = {
    ...def.fixedGrants.abilityBonuses,
  }
  const savingThrows: AbilityKey[] = [...def.fixedGrants.savingThrows]
  const enumPicks: Record<string, string> = {}
  const enumMultiPicks: Record<string, string[]> = {}
  const skillsFromEnum: string[] = []
  const skillsFromOrExpertise: string[] = []
  const pickedSpells: FeatSpell[] = []
  const expertiseSkills = [
    ...def.fixedGrants.expertiseSkills,
    ...picks.expertiseSkills,
  ]

  const proficient = new Set(
    (input.proficientSkills ?? []).map((key) => key.trim().toLowerCase()),
  )
  // Skills granted by this package also count as proficient for skill_or_expertise
  // (e.g. same feat grants a skill pick + expertise path — not used by Stealthy).
  for (const key of [...def.fixedGrants.skills, ...picks.skills]) {
    proficient.add(key.trim().toLowerCase())
  }
  for (const skill of def.skillOrExpertise) {
    const key = skill.trim().toLowerCase()
    if (!key) continue
    if (proficient.has(key)) {
      expertiseSkills.push(key)
    } else {
      skillsFromOrExpertise.push(key)
      proficient.add(key)
    }
  }

  for (const choice of def.choices) {
    if (choice.type === 'ability_one') {
      const key = picks.abilityKeys[choice.id]
      if (!key || !choice.amount) continue
      abilityBonuses[key] = (abilityBonuses[key] ?? 0) + choice.amount
      if (def.slug === 'resilient') {
        if (!savingThrows.includes(key)) savingThrows.push(key)
      }
      continue
    }
    if (choice.type === 'enum') {
      const id = picks.enumIds[choice.id]
      if (id) {
        enumPicks[choice.id] = id
        if (choice.id === 'skill' || choice.id === 'skills') {
          skillsFromEnum.push(id)
        }
      }
      continue
    }
    if (choice.type === 'enum_multi') {
      const list = picks.enumLists[choice.id] ?? []
      if (!list.length) continue
      enumMultiPicks[choice.id] = [...list]
      if (choice.grantSpells) {
        for (const optId of list) {
          const opt = choice.options.find((row) => row.id === optId)
          if (!opt) continue
          pickedSpells.push({
            id: `${choice.id}:${opt.id}`,
            spellSlug: opt.id,
            nameRu: opt.spellNameRu ?? opt.label_ru,
            level: opt.level ?? choice.spellLevel,
            castingAbility: null,
            notesRu: choice.spellNotesRu,
            unlockLevel: 1,
            grant: 'innate',
          })
        }
      }
      continue
    }
    if (choice.type === 'spell_one') {
      const id = picks.enumIds[choice.id]
      if (!id) continue
      const opt = spellOneOptionsForPicks(
        choice,
        picks.enumIds,
        input.spellCatalog,
      ).find((row) => row.id === id)
      if (!opt) continue
      enumPicks[choice.id] = id
      pickedSpells.push({
        id: `${choice.id}:${opt.id}`,
        spellSlug: opt.id,
        nameRu: opt.label_ru,
        level: opt.level ?? choice.level,
        castingAbility: choice.castingAbility,
        notesRu: choice.notesRu,
        unlockLevel: 1,
        grant: choice.grant,
      })
    }
  }

  if (def.slug === 'resilient') {
    const key = picks.abilityKeys.ability
    if (key && !savingThrows.includes(key)) savingThrows.push(key)
  }

  const castingFromList: Partial<Record<string, AbilityKey>> = {
    bard: 'cha',
    cleric: 'wis',
    druid: 'wis',
    warlock: 'cha',
    wizard: 'int',
    sorcerer: 'cha',
    artificer: 'int',
  }
  const listKey = enumPicks.list ?? picks.enumIds.list
  const castEnum = enumPicks.cast ?? picks.enumIds.cast
  const abilityCast = picks.abilityKeys.ability
  const castingAbility: AbilityKey | null =
    castEnum && ABILITY_KEYS.includes(castEnum as AbilityKey)
      ? (castEnum as AbilityKey)
      : abilityCast && !def.choices.some((c) => c.type === 'ability_one' && c.amount > 0)
        ? abilityCast
        : listKey
          ? (castingFromList[listKey] ?? null)
          : null

  /** Plane → cantrip for Scion of the Outer Planes. */
  const planeCantrips: Record<string, FeatSpell> = {
    chaos: {
      id: 'minor_illusion',
      spellSlug: 'minor_illusion',
      nameRu: 'Малая иллюзия',
      level: 0,
      castingAbility: null,
      notesRu: 'планарное влияние (хаос)',
      unlockLevel: 1,
      grant: 'innate',
    },
    evil: {
      id: 'chill_touch',
      spellSlug: 'chill_touch',
      nameRu: 'Леденящее прикосновение',
      level: 0,
      castingAbility: null,
      notesRu: 'планарное влияние (зло)',
      unlockLevel: 1,
      grant: 'innate',
    },
    good: {
      id: 'sacred_flame',
      spellSlug: 'sacred_flame',
      nameRu: 'Священное пламя',
      level: 0,
      castingAbility: null,
      notesRu: 'планарное влияние (добро)',
      unlockLevel: 1,
      grant: 'innate',
    },
    law: {
      id: 'guidance',
      spellSlug: 'guidance',
      nameRu: 'Указание',
      level: 0,
      castingAbility: null,
      notesRu: 'планарное влияние (закон)',
      unlockLevel: 1,
      grant: 'innate',
    },
    outlands: {
      id: 'mage_hand',
      spellSlug: 'mage_hand',
      nameRu: 'Волшебная рука',
      level: 0,
      castingAbility: null,
      notesRu: 'планарное влияние (Внешние земли)',
      unlockLevel: 1,
      grant: 'innate',
    },
  }
  const planeKey = enumPicks.plane ?? picks.enumIds.plane
  const planeSpell =
    def.slug === 'scion_of_the_outer_planes' && planeKey
      ? planeCantrips[planeKey] ?? null
      : null

  const allSpells = [
    ...def.fixedGrants.spells,
    ...pickedSpells,
    ...(planeSpell ? [planeSpell] : []),
  ].map((spell) =>
    spell.castingAbility || !castingAbility
      ? spell
      : { ...spell, castingAbility },
  )

  const choiceFlags = choiceResistanceFlags(def.slug, enumPicks)
  const brawlerWeapons =
    def.slug === 'tavern_brawler' ? ['Импровизированное оружие'] : []

  return emptyPackage({
    ...def.fixedGrants,
    abilityBonuses,
    savingThrows,
    skills: uniqueStrings([
      ...def.fixedGrants.skills,
      ...picks.skills,
      ...skillsFromEnum,
      ...skillsFromOrExpertise,
    ]),
    tools: uniqueStrings([...def.fixedGrants.tools, ...picks.tools]),
    languages: uniqueStrings([...def.fixedGrants.languages, ...picks.languages]),
    weaponNames: uniqueStrings([
      ...def.fixedGrants.weaponNames,
      ...picks.weapons,
      ...brawlerWeapons,
    ]),
    flags: uniqueStrings([...def.fixedGrants.flags, ...choiceFlags]),
    spells: allSpells,
    expertiseSkills: uniqueStrings(expertiseSkills),
    enumPicks,
    enumMultiPicks,
  })
}

/** Resistance flags from a feat choice. The sheet already maps these flags. */
function choiceResistanceFlags(
  slug: string,
  enumPicks: Record<string, string>,
): string[] {
  if (slug === 'scion_of_the_outer_planes') {
    const plane = enumPicks.plane
    const byPlane: Record<string, string> = {
      chaos: 'resist_poison',
      evil: 'resist_necrotic',
      good: 'resist_radiant',
      law: 'resist_force',
      outlands: 'resist_psychic',
    }
    const flag = plane ? byPlane[plane] : undefined
    return flag ? [flag] : []
  }
  if (slug === 'planar_wanderer') {
    const adapt = enumPicks.adapt
    const byAdapt: Record<string, string> = {
      acid: 'resist_acid',
      cold: 'resist_cold',
      fire: 'resist_fire',
    }
    const flag = adapt ? byAdapt[adapt] : undefined
    return flag ? [flag] : []
  }
  return []
}

const ABILITY_LABEL_RU: Record<AbilityKey, string> = {
  str: 'Сила',
  dex: 'Ловкость',
  con: 'Телосложение',
  int: 'Интеллект',
  wis: 'Мудрость',
  cha: 'Харизма',
}

function shortChoiceLabel(label: string): string {
  const cut = label.split(' — ')[0]?.trim()
  return cut || label.trim()
}

function choiceOptionLabel(
  def: FeatGrantDef | null | undefined,
  choiceId: string,
  optionId: string,
): string {
  const choice = def?.choices.find((row) => row.id === choiceId)
  if (choice && (choice.type === 'enum' || choice.type === 'enum_multi')) {
    const hit = choice.options.find((opt) => opt.id === optionId)
    if (hit?.label_ru) return shortChoiceLabel(hit.label_ru)
  }
  if (choice?.type === 'spell_one') {
    const hit = choice.options.find((opt) => opt.id === optionId)
    if (hit?.label_ru) return hit.label_ru
  }
  return optionId
}

/**
 * Chosen feat options for the existing feature card.
 * College, moon, plane, strike, invocation, metamagic, fighting style, mascot form.
 */
export function featChoiceSummaryRu(
  grant: AppliedFeatGrant,
  input?: {
    def?: FeatGrantDef | null
    ledger?: readonly AppliedFeatGrant[]
    defsBySlug?: ReadonlyMap<string, FeatGrantDef>
  },
): string {
  const def = input?.def ?? input?.defsBySlug?.get(grant.slug) ?? null
  const parts: string[] = []
  const enumPicks = { ...grant.picks.enumIds, ...grant.applied.enumPicks }
  const enumLists = { ...grant.picks.enumLists, ...grant.applied.enumMultiPicks }

  if (def) {
    for (const choice of def.choices) {
      if (choice.type === 'enum') {
        const id = enumPicks[choice.id]
        if (!id) continue
        parts.push(`${choice.label_ru}: ${choiceOptionLabel(def, choice.id, id)}`)
        continue
      }
      if (choice.type === 'enum_multi') {
        const list = enumLists[choice.id] ?? []
        if (!list.length) continue
        const labels = list.map((id) => choiceOptionLabel(def, choice.id, id))
        parts.push(`${choice.label_ru}: ${labels.join(', ')}`)
        continue
      }
      if (choice.type === 'spell_one') {
        const id = enumPicks[choice.id]
        if (!id) continue
        const spell = grant.applied.spells.find((row) => row.id === `${choice.id}:${id}`)
        parts.push(`${choice.label_ru}: ${spell?.nameRu || choiceOptionLabel(def, choice.id, id)}`)
        continue
      }
      if (choice.type === 'ability_one') {
        const key = grant.picks.abilityKeys[choice.id]
        if (!key) continue
        parts.push(`${choice.label_ru}: ${ABILITY_LABEL_RU[key]}`)
      }
    }
  } else {
    for (const [choiceId, id] of Object.entries(enumPicks)) {
      if (!id) continue
      parts.push(`${choiceId}: ${id}`)
    }
    for (const [choiceId, list] of Object.entries(enumLists)) {
      if (!list?.length) continue
      parts.push(`${choiceId}: ${list.join(', ')}`)
    }
  }

  if (grant.applied.weaponNames.length) {
    parts.push(`оружие: ${grant.applied.weaponNames.join(', ')}`)
  }
  if (grant.picks.languages.length || grant.applied.languages.length) {
    const langs = grant.applied.languages.length
      ? grant.applied.languages
      : grant.picks.languages
    parts.push(`языки: ${langs.join(', ')}`)
  }
  if (grant.applied.tools.length) {
    parts.push(`инструменты: ${grant.applied.tools.join(', ')}`)
  }

  if (grant.slug === 'strixhaven_mascot') {
    const initiate = (input?.ledger ?? []).find((row) => row.slug === 'strixhaven_initiate')
    const collegeId =
      initiate?.applied.enumPicks.college ?? initiate?.picks.enumIds.college ?? ''
    if (collegeId) {
      const initiateDef = input?.defsBySlug?.get('strixhaven_initiate') ?? null
      parts.push(
        `форма талисмана: ${choiceOptionLabel(initiateDef, 'college', collegeId)}`,
      )
    }
  }

  return parts.join(' · ')
}

function parseEnumMultiMap(raw: unknown): Record<string, string[]> {
  const obj = asRecord(raw)
  const out: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (!Array.isArray(value)) continue
    const list = uniqueStrings(
      value.filter((item): item is string => typeof item === 'string'),
    )
    if (list.length) out[key] = list
  }
  return out
}

/** Fighting style id from Fighting Initiate feat grant, if any. */
export function fightingStyleFromFeatGrants(
  ledger: AppliedFeatGrant[],
): string | null {
  for (const row of ledger) {
    if (row.slug !== 'fighting_initiate') continue
    const style = row.applied.enumPicks.style ?? row.picks.enumIds.style
    if (typeof style === 'string' && style.trim()) return style
  }
  return null
}

/** Best natural armor granted by feats (e.g. Dragon Hide). */
export function naturalArmorFromFeatGrants(
  ledger: AppliedFeatGrant[],
): NaturalArmor | null {
  let best: NaturalArmor | null = null
  for (const row of ledger) {
    const armor = row.applied.naturalArmor
    if (!armor) continue
    if (!best || armor.base > best.base) best = armor
  }
  return best
}

export function newFeatGrantId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `feat-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function readFeatGrantLedger(raw: unknown): AppliedFeatGrant[] {
  if (!Array.isArray(raw)) return []
  const out: AppliedFeatGrant[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = readString(row.id)
    const featCatalogId = readString(row.featCatalogId) ?? readString(row.feat_catalog_id)
    const slug = readString(row.slug)
    const nameRu = readString(row.nameRu) ?? readString(row.name_ru)
    if (!id || !featCatalogId || !slug || !nameRu) continue
    const sourceRaw = asRecord(row.source)
    let source: FeatGrantSource
    if (sourceRaw.kind === 'asi') {
      const classEntryId = readString(sourceRaw.classEntryId)
      const featureId = readString(sourceRaw.featureId)
      if (!classEntryId || !featureId) continue
      source = {
        kind: 'asi',
        classEntryId,
        featureId,
        atClassLevel: Math.max(1, Math.floor(readNumber(sourceRaw.atClassLevel, 1))),
      }
    } else if (sourceRaw.kind === 'race') {
      const raceCatalogId = readString(sourceRaw.raceCatalogId)
      const raceSlug = readString(sourceRaw.raceSlug) ?? 'race'
      if (!raceCatalogId) continue
      source = { kind: 'race', raceCatalogId, raceSlug }
    } else if (sourceRaw.kind === 'background') {
      const backgroundSlug =
        readString(sourceRaw.backgroundSlug) ?? readString(sourceRaw.background_slug)
      if (!backgroundSlug) continue
      source = { kind: 'background', backgroundSlug }
    } else {
      source = { kind: 'manual' }
    }
    const appliedRaw = asRecord(row.applied)
    const picksRaw = asRecord(row.picks)
    const applied = emptyPackage({
      abilityBonuses: parseAbilityMap(appliedRaw.abilityBonuses ?? appliedRaw.ability_bonuses),
      armorProficiencies: parseArmorList(
        appliedRaw.armorProficiencies ?? appliedRaw.armor_proficiencies,
      ),
      weaponNames: parseStringList(appliedRaw.weaponNames ?? appliedRaw.weapon_names),
      skills: parseStringList(appliedRaw.skills),
      tools: parseStringList(appliedRaw.tools),
      languages: parseStringList(appliedRaw.languages),
      savingThrows: Array.isArray(appliedRaw.savingThrows)
        ? appliedRaw.savingThrows.filter((key): key is AbilityKey =>
            ABILITY_KEYS.includes(key as AbilityKey),
          )
        : [],
      initiativeBonus: readNumber(
        appliedRaw.initiativeBonus ?? appliedRaw.initiative_bonus,
        0,
      ),
      speedBonus: readNumber(appliedRaw.speedBonus ?? appliedRaw.speed_bonus, 0),
      passiveBonus: readNumber(appliedRaw.passiveBonus ?? appliedRaw.passive_bonus, 0),
      hpPerLevel: readNumber(appliedRaw.hpPerLevel ?? appliedRaw.hp_per_level, 0),
      acBonusDualWield: readNumber(
        appliedRaw.acBonusDualWield ?? appliedRaw.ac_bonus_dual_wield,
        0,
      ),
      flags: parseStringList(appliedRaw.flags),
      resource: parseResource(appliedRaw.resource),
      resources: parseResourceList(appliedRaw.resources),
      unarmedDamage:
        readString(appliedRaw.unarmedDamage) ?? readString(appliedRaw.unarmed_damage),
      naturalArmor: parseNaturalArmor(
        appliedRaw.naturalArmor ?? appliedRaw.natural_armor,
      ),
      spells: parseFeatSpells(appliedRaw.spells ?? appliedRaw.feat_spells ?? appliedRaw.featSpells),
      expertiseSkills: parseStringList(
        appliedRaw.expertiseSkills ?? appliedRaw.expertise_skills,
      ),
      benefitsRu: readString(appliedRaw.benefitsRu) ?? readString(appliedRaw.benefits_ru) ?? '',
      summaryRu: readString(appliedRaw.summaryRu) ?? readString(appliedRaw.summary_ru) ?? '',
      enumPicks: Object.fromEntries(
        Object.entries(asRecord(appliedRaw.enumPicks ?? appliedRaw.enum_picks)).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      ),
      enumMultiPicks: parseEnumMultiMap(
        appliedRaw.enumMultiPicks ?? appliedRaw.enum_multi_picks,
      ),
    })
    const abilityKeys: Partial<Record<string, AbilityKey>> = {}
    for (const [key, value] of Object.entries(asRecord(picksRaw.abilityKeys))) {
      if (ABILITY_KEYS.includes(value as AbilityKey)) {
        abilityKeys[key] = value as AbilityKey
      }
    }
    out.push({
      id,
      featCatalogId,
      slug,
      nameRu,
      source,
      applied,
      picks: {
        abilityKeys,
        enumIds: Object.fromEntries(
          Object.entries(asRecord(picksRaw.enumIds)).filter(
            (entry): entry is [string, string] => typeof entry[1] === 'string',
          ),
        ),
        enumLists: parseEnumMultiMap(picksRaw.enumLists ?? picksRaw.enum_lists),
        expertiseSkills: parseStringList(
          picksRaw.expertiseSkills ?? picksRaw.expertise_skills,
        ),
        languages: parseStringList(picksRaw.languages),
        skills: parseStringList(picksRaw.skills),
        tools: parseStringList(picksRaw.tools),
        weapons: parseStringList(picksRaw.weapons),
      },
    })
  }
  return out
}

export function sumFeatInitiativeBonus(ledger: AppliedFeatGrant[]): number {
  return ledger.reduce((sum, row) => sum + (row.applied.initiativeBonus || 0), 0)
}

export function sumFeatSpeedBonus(ledger: AppliedFeatGrant[]): number {
  return ledger.reduce((sum, row) => sum + (row.applied.speedBonus || 0), 0)
}

export function sumFeatPassiveBonus(ledger: AppliedFeatGrant[]): number {
  return ledger.reduce((sum, row) => sum + (row.applied.passiveBonus || 0), 0)
}

export function sumFeatHpPerLevel(ledger: AppliedFeatGrant[]): number {
  return ledger.reduce((sum, row) => sum + (row.applied.hpPerLevel || 0), 0)
}

export function featTraitsSnippet(ledger: AppliedFeatGrant[]): string {
  if (!ledger.length) return ''
  return ledger
    .map((row) => {
      const body = row.applied.summaryRu || row.applied.benefitsRu
      const extras: string[] = []
      if (row.applied.expertiseSkills.length) {
        extras.push(`экспертиза: ${row.applied.expertiseSkills.join(', ')}`)
      }
      for (const [choiceId, list] of Object.entries(row.applied.enumMultiPicks)) {
        if (list.length) extras.push(`${choiceId}: ${list.join(', ')}`)
      }
      const adapt = row.applied.enumPicks.adapt
      if (adapt) extras.push(`адаптация: ${adapt}`)
      const head = body ? `Черта «${row.nameRu}»: ${body}` : `Черта «${row.nameRu}»`
      return extras.length ? `${head} (${extras.join('; ')})` : head
    })
    .join('\n\n')
}

/** Race grants a real feat pick (Custom Lineage / human variant) — not cantrip notes. */
export function raceRequiresFeatPick(def: {
  featPick?: boolean
  featNoteRu?: string | null
  slug?: string
}): boolean {
  if (def.featPick === true) return true
  if (def.slug === 'custom_lineage' || def.slug === 'human_variant') return true
  return false
}
