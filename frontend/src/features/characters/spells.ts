import {
  parseSpellCatalogData,
  type SpellComponents,
  type SpellScaleTable,
} from '../../shared/dnd/spellCatalog'
import * as AllyTargets from '../../shared/dnd/allyTargets'
import {
  clampPactSlots,
  clampSlot,
  countsTowardPrepareLimit,
  isRacialSpellAbility,
  isSpellcastingAbility,
  type PactSlotState,
  type RacialSpellAbility,
  type SpellSlotState,
  type SpellcastingAbility,
} from '../../shared/dnd/spells'
import type {
  SpellbookAcquisition,
  WizardSpellbookState,
} from '../../shared/dnd/wizardSpellbook'
import { asRecord, readNullableNumber, readNumber } from './sheetTypes'

export type ItemSpellCast = {
  slug: string
  resourceId: string | null
  /** 0 = does not spend charges. */
  charges: number
  castLevel: number
  chargePerLevel?: boolean
  maxLevel?: number | null
  /** When set, this DC replaces the character's (item bonuses are not added). */
  saveDc?: number | null
  attackBonus?: number | null
  itemName: string
}

export type SpellSourceKind =
  | 'catalog'
  | 'custom'
  | 'race'
  | 'feat'
  | 'subclass'
  | 'feature'

export type SheetSpell = {
  id: string
  name: string
  catalog_id: string | null
  level: number
  prepared: boolean
  notes: string
  casting_time: string
  range: string
  attack_or_save: string
  damage: string
  concentration: boolean
  duration?: string
  ritual?: boolean
  school?: string
  source_book?: string
  /** Snapshot for UI / later cast scaling; full description stays in catalog. */
  components?: SpellComponents
  damage_at_character_level?: SpellScaleTable
  damage_at_slot_level?: SpellScaleTable
  higher_levels?: string
  /** Full rules text snapshot from catalog (detail dialog). */
  description?: string
  /**
   * Who put this row on the sheet (race / feat / subclass domain…).
   * Manual adds stay `catalog` / `custom` / unset.
   */
  source_kind?: SpellSourceKind
  /**
   * Multiclass: which class this acquisition belongs to (PHB association).
   * Drives spell attack / save DC via cast profiles (M1+).
   */
  class_slug?: string | null
  /** Sheet class-level row id when known (stable across renames). */
  class_entry_id?: string | null
  /**
   * When the same catalog spell is learned under two classes, share a group id
   * so combat can show one row with dual cast options (M3).
   */
  acquisition_group_id?: string | null
  /**
   * Race grant mode mirrored from catalog.
   * innate: free racial cast, does not count toward prepare cap.
   * spell_list: mark/class-list expansion; player prepares like class spells.
   */
  race_grant?: 'innate' | 'spell_list'
  /** Feat grant mode (same semantics as race_grant). */
  feat_grant?: 'innate' | 'spell_list'
  /**
   * Always-prepared / granted: cannot unprepare; excluded from max_prepared.
   * Used for domain/oath lists, feat innate, class features, etc.
   */
  prepared_locked?: boolean
  /** Short RU reason for the lock chip («Домен жизни», «Fey Touched», …). */
  prepare_source_label?: string
  /**
   * Limited free casts from race/feat/feature (1/long rest, PB/long rest…).
   * Cast picker can spend this instead of a slot/pact; rest recovers `used`.
   */
  grant_cast?: SpellGrantCast
  /**
   * Cast from an active item: shared charge pool, fixed level, no spell slot.
   * Rebuilt by syncGearGrantSpells whenever the item is active.
   */
  item_cast?: ItemSpellCast
  /**
   * How this row is cast besides a normal class slot.
   * ritual_only — ritual, no slot (totem, ritual book, Book of Ancient Secrets).
   * ritual_or_slot — ritual or a slot/pact (Chain; known warlock rituals).
   * at_will — invocation, no slot, repeatable.
   * feature — a feature charge or ki, not a spell slot.
   */
  cast_access?: SpellCastAccess
  /** Which physical book this ritual row requires. */
  ritual_book?: RitualBookKind
  /** Copied into a ritual book (as opposed to the two free starters). */
  ritual_book_role?: 'starter' | 'copied'
  /** Feature or ki spend when `cast_access` is `feature`. */
  feature_spend?: SpellFeatureSpend
  /** Grant / ritual-book casting ability when the row has no class profile. */
  casting_ability?: RacialSpellAbility | null
  /**
   * Explicit innate free-cast rule from race data.
   * `unlimited` skips the long-rest counter.
   */
  innate_cast_limit?: 'unlimited' | 'proficiency_bonus' | number
  innate_cast_reset?: 'short' | 'long'
  /** This row spends a pact slot only (invocation), never a regular slot. */
  pact_only?: boolean
  /**
   * Wizard spellbook: how this leveled spell entered the book continuum.
   * Cantrips omit this. See docs/wizard-spellbook.md.
   */
  spellbook_acquisition?: SpellbookAcquisition
  /**
   * Wizard: currently written in the active physical spellbook.
   * Cleared on lose/destroy; prepared flags stay for casting from memory.
   */
  in_spellbook?: boolean
  /** 2024 Savant: free book spell granted at this wizard level (dropped on level-down). */
  savant_level?: number
  /** При касте — опциональные select’ы себя/союзников (если персонаж в лобби). */
  applies_to_allies?: boolean
  /** Сколько слотов целей (Благословение = 3); заполнение необязательно. */
  ally_target_count?: number
}

export type SpellCastAccess = 'ritual_only' | 'ritual_or_slot' | 'at_will' | 'feature'

export type RitualBookKind = 'feat' | 'ancient_secrets'

export type SpellFeatureSpend = {
  poolId: string
  classSlug: string
  classEntryId: string
  cost: number
  /** Max total ki on one elemental-discipline cast (base + upcasts). */
  costMax?: number
  label: string
  optionId?: string
}

export type RitualBookEntry = {
  slug: string
  name: string
  level: number
  listSlug: string
  starter?: boolean
}

export type RitualBookBinding = {
  itemId: string | null
  lost: boolean
  listSlug?: string | null
  /** Kept when the feat or invocation is removed, so access can return. */
  entries?: RitualBookEntry[]
}

export type RitualBooksState = {
  feat?: RitualBookBinding
  ancient_secrets?: RitualBookBinding
}

/** Free cast charge from a grant source (race innate, Fey Touched, …). */
export type SpellGrantCast = {
  max: number
  used: number
  reset: 'short' | 'long'
  /** Chip label in cast picker («Раса», «Черта», …). */
  label: string
}

export type SpellsState = {
  casting_ability: SpellcastingAbility | null
  /** Null = no hard prepare cap (set manually until class tables exist). */
  max_prepared: number | null
  slots: Record<string, SpellSlotState>
  pact_slots: PactSlotState | null
  known: SheetSpell[]
  /**
   * Derived from inventory (sync on inventory change — not at every cast).
   * Free material components covered by focus / component pouch.
   */
  has_spell_focus?: boolean
  has_component_pouch?: boolean
  /** Last applied gear spell_slots deltas — unequip restores base max. */
  gear_slot_deltas?: Record<string, number>
  /**
   * Wizard-only: physical spellbook binding, lose/replace, backups.
   * Absent / undefined for non-wizard sheets.
   */
  wizard_spellbook?: WizardSpellbookState
  /**
   * PHB 2014 wizard: prepared list may change only after a long rest (UIZ-04).
   * Cleared on продолжительный отдых; set when the player toggles preparation.
   */
  wizard_prep_locked?: boolean
  /**
   * Ritual Caster book and Book of Ancient Secrets (inside the Book of Shadows).
   * Inventory item ids only — no new database column.
   */
  ritual_books?: RitualBooksState
}

const EMPTY_SLOTS: Record<string, SpellSlotState> = Object.fromEntries(
  Array.from({ length: 9 }, (_, i) => [String(i + 1), { max: 0, used: 0 }]),
)

export function createSheetSpell(): SheetSpell {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `spell-${Date.now()}`,
    name: '',
    catalog_id: null,
    level: 1,
    prepared: true,
    notes: '',
    casting_time: '',
    range: '',
    attack_or_save: '',
    damage: '',
    concentration: false,
  }
}

/** Default source label for player-authored homebrew spells. */
export const CUSTOM_SPELL_SOURCE_DEFAULT = 'Хомбрю'

export function isCustomSheetSpell(spell: SheetSpell): boolean {
  return spell.source_kind === 'custom'
}

export type CustomSheetSpellInput = {
  name: string
  level: number
  casting_time?: string
  range?: string
  duration?: string
  concentration?: boolean
  ritual?: boolean
  components?: SpellComponents
  attack_or_save?: string
  damage?: string
  school?: string
  description?: string
  higher_levels?: string
  /** Shown as source badge; default «Хомбрю». */
  source_book?: string
  applies_to_allies?: boolean
  ally_target_count?: number
  notes?: string
}

/** Build a personal (non-catalog) sheet spell. Does not set prepared / book meta. */
export function createCustomSheetSpell(input: CustomSheetSpellInput): SheetSpell {
  const name = input.name.trim()
  const level = Math.max(0, Math.min(9, Math.floor(input.level)))
  const source = input.source_book?.trim() || CUSTOM_SPELL_SOURCE_DEFAULT
  const comps = input.components
  return {
    ...createSheetSpell(),
    name,
    catalog_id: null,
    level,
    prepared: level <= 0,
    source_kind: 'custom',
    source_book: source,
    casting_time: input.casting_time?.trim() ?? '',
    range: input.range?.trim() ?? '',
    attack_or_save: input.attack_or_save?.trim() ?? '',
    damage: input.damage?.trim() ?? '',
    concentration: Boolean(input.concentration),
    notes: input.notes?.trim() ?? '',
    ...(input.duration?.trim() ? { duration: input.duration.trim() } : {}),
    ...(input.ritual ? { ritual: true } : {}),
    ...(input.school?.trim() ? { school: input.school.trim() } : {}),
    ...(comps && (comps.v || comps.s || comps.m != null) ? { components: comps } : {}),
    ...(input.description?.trim() ? { description: input.description.trim() } : {}),
    ...(input.higher_levels?.trim() ? { higher_levels: input.higher_levels.trim() } : {}),
    ...(input.applies_to_allies
      ? {
          applies_to_allies: true as const,
          ally_target_count: Math.max(
            1,
            Math.min(6, Math.floor(input.ally_target_count ?? 1)),
          ),
        }
      : {}),
  }
}

/** Patch fields of an existing custom row (keeps id / prepare / book meta). */
export function updateCustomSheetSpell(
  spell: SheetSpell,
  input: CustomSheetSpellInput,
): SheetSpell {
  const next = createCustomSheetSpell(input)
  return {
    ...spell,
    name: next.name,
    level: next.level,
    catalog_id: null,
    source_kind: 'custom',
    source_book: next.source_book,
    casting_time: next.casting_time,
    range: next.range,
    attack_or_save: next.attack_or_save,
    damage: next.damage,
    concentration: next.concentration,
    notes: next.notes,
    duration: next.duration,
    ritual: next.ritual,
    school: next.school,
    components: next.components,
    description: next.description,
    higher_levels: next.higher_levels,
    applies_to_allies: next.applies_to_allies,
    ally_target_count: next.ally_target_count,
  }
}

function readSlot(raw: unknown): SpellSlotState {
  const row = asRecord(raw)
  return clampSlot({
    max: readNumber(row.max, 0),
    used: readNumber(row.used, 0),
    flexible: readNumber(row.flexible, 0),
  })
}

function readSpellSourceKind(raw: unknown, id: string): SpellSourceKind | undefined {
  if (
    raw === 'race' ||
    raw === 'feat' ||
    raw === 'subclass' ||
    raw === 'feature' ||
    raw === 'catalog' ||
    raw === 'custom'
  ) {
    return raw
  }
  if (id.startsWith('race-spell:')) return 'race'
  if (id.startsWith('feat-spell:')) return 'feat'
  if (id.startsWith('subclass-spell:')) return 'subclass'
  if (id.startsWith('feature-spell:')) return 'feature'
  return undefined
}

function readGrantMode(raw: unknown): 'innate' | 'spell_list' | undefined {
  if (raw === 'innate' || raw === 'spell_list') return raw
  return undefined
}

function readCastAccess(raw: unknown): SpellCastAccess | undefined {
  if (
    raw === 'ritual_only' ||
    raw === 'ritual_or_slot' ||
    raw === 'at_will' ||
    raw === 'feature'
  ) {
    return raw
  }
  return undefined
}

function readRitualBookKind(raw: unknown): RitualBookKind | undefined {
  if (raw === 'feat' || raw === 'ancient_secrets') return raw
  return undefined
}

function readFeatureSpend(raw: unknown): SpellFeatureSpend | undefined {
  const row = asRecord(raw)
  const poolId = typeof row.poolId === 'string' ? row.poolId : typeof row.pool_id === 'string' ? row.pool_id : ''
  const classSlug =
    typeof row.classSlug === 'string'
      ? row.classSlug
      : typeof row.class_slug === 'string'
        ? row.class_slug
        : ''
  const classEntryId =
    typeof row.classEntryId === 'string'
      ? row.classEntryId
      : typeof row.class_entry_id === 'string'
        ? row.class_entry_id
        : ''
  const label = typeof row.label === 'string' ? row.label : ''
  const cost = Math.max(1, Math.floor(readNumber(row.cost, 1)))
  const costMaxRaw = readNumber(row.costMax ?? row.cost_max, NaN)
  const costMax = Number.isFinite(costMaxRaw)
    ? Math.max(cost, Math.floor(costMaxRaw))
    : undefined
  if (!poolId || !classSlug || !classEntryId || !label) return undefined
  const optionId =
    typeof row.optionId === 'string'
      ? row.optionId
      : typeof row.option_id === 'string'
        ? row.option_id
        : undefined
  return {
    poolId,
    classSlug,
    classEntryId,
    cost,
    label,
    ...(costMax != null ? { costMax } : {}),
    ...(optionId ? { optionId } : {}),
  }
}

function readRitualBookEntry(raw: unknown): RitualBookEntry | null {
  const row = asRecord(raw)
  const slug = typeof row.slug === 'string' ? row.slug.trim() : ''
  const name = typeof row.name === 'string' ? row.name.trim() : ''
  const listSlug =
    typeof row.listSlug === 'string'
      ? row.listSlug.trim()
      : typeof row.list_slug === 'string'
        ? row.list_slug.trim()
        : ''
  const level = Math.max(1, Math.min(9, Math.floor(readNumber(row.level, 1))))
  if (!slug || !name) return null
  return {
    slug,
    name,
    level,
    listSlug,
    ...(row.starter === true ? { starter: true } : {}),
  }
}

function readRitualBookBinding(raw: unknown): RitualBookBinding | undefined {
  if (raw == null || typeof raw !== 'object') return undefined
  const row = asRecord(raw)
  const itemId =
    typeof row.itemId === 'string'
      ? row.itemId
      : typeof row.item_id === 'string'
        ? row.item_id
        : null
  const lost = row.lost === true
  const listSlug =
    typeof row.listSlug === 'string'
      ? row.listSlug
      : typeof row.list_slug === 'string'
        ? row.list_slug
        : undefined
  const entriesRaw = row.entries
  const entries = Array.isArray(entriesRaw)
    ? entriesRaw
        .map((item) => readRitualBookEntry(item))
        .filter((item): item is RitualBookEntry => item != null)
    : undefined
  if (!itemId && !lost && !listSlug && !entries?.length) return undefined
  return {
    itemId,
    lost,
    ...(listSlug ? { listSlug } : {}),
    ...(entries?.length ? { entries } : {}),
  }
}

function readRitualBooks(raw: unknown): RitualBooksState | undefined {
  if (raw == null || typeof raw !== 'object') return undefined
  const row = asRecord(raw)
  const feat = readRitualBookBinding(row.feat)
  const ancient = readRitualBookBinding(row.ancient_secrets ?? row.ancientSecrets)
  if (!feat && !ancient) return undefined
  return {
    ...(feat ? { feat } : {}),
    ...(ancient ? { ancient_secrets: ancient } : {}),
  }
}

function readScaleTable(raw: unknown): SpellScaleTable | undefined {
  const row = asRecord(raw)
  const out: SpellScaleTable = {}
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === 'string' && value.trim()) out[key] = value
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function readComponents(raw: unknown): SpellComponents | undefined {
  if (raw == null) return undefined
  if (Array.isArray(raw) || (typeof raw === 'object' && raw)) {
    return parseSpellCatalogData({ components: raw }).components
  }
  return undefined
}

function readSpell(raw: unknown, index: number): SheetSpell {
  const row = asRecord(raw)
  const level = Math.max(0, Math.min(9, Math.floor(readNumber(row.level, 0))))
  const id = typeof row.id === 'string' ? row.id : `spell-${index}`
  const sourceKind = readSpellSourceKind(row.source_kind ?? row.sourceKind, id)
  const raceGrant = readGrantMode(row.race_grant ?? row.raceGrant)
  const featGrant = readGrantMode(row.feat_grant ?? row.featGrant)
  const preparedLocked =
    row.prepared_locked === true ||
    row.preparedLocked === true ||
    raceGrant === 'innate' ||
    featGrant === 'innate' ||
    sourceKind === 'subclass'
  const prepareSourceLabel =
    typeof row.prepare_source_label === 'string'
      ? row.prepare_source_label
      : typeof row.prepareSourceLabel === 'string'
        ? row.prepareSourceLabel
        : undefined
  const components = readComponents(row.components)
  const damageAtCharacter = readScaleTable(row.damage_at_character_level)
  const damageAtSlot = readScaleTable(row.damage_at_slot_level)
  const grantCast = readGrantCast(row.grant_cast ?? row.grantCast)
  const castAccess = readCastAccess(row.cast_access ?? row.castAccess)
  const ritualBook = readRitualBookKind(row.ritual_book ?? row.ritualBook)
  const featureSpend = readFeatureSpend(row.feature_spend ?? row.featureSpend)
  const castingAbilityRaw = row.casting_ability ?? row.castingAbility
  const castingAbility =
    sourceKind === 'race' ||
    id.startsWith('race-spell:') ||
    sourceKind === 'feat' ||
    id.startsWith('feat-spell:')
      ? isRacialSpellAbility(castingAbilityRaw)
        ? castingAbilityRaw
        : undefined
      : isSpellcastingAbility(castingAbilityRaw)
        ? castingAbilityRaw
        : undefined
  const innateLimitRaw = row.innate_cast_limit ?? row.innateCastLimit
  const innateCastLimit =
    innateLimitRaw === 'unlimited' || innateLimitRaw === 'proficiency_bonus'
      ? innateLimitRaw
      : typeof innateLimitRaw === 'number' && Number.isFinite(innateLimitRaw)
        ? Math.max(0, Math.floor(innateLimitRaw))
        : undefined
  const innateResetRaw = row.innate_cast_reset ?? row.innateCastReset
  const innateCastReset =
    innateResetRaw === 'short' || innateResetRaw === 'long' ? innateResetRaw : undefined
  const ritualBookRole =
    row.ritual_book_role === 'starter' || row.ritual_book_role === 'copied'
      ? row.ritual_book_role
      : row.ritualBookRole === 'starter' || row.ritualBookRole === 'copied'
        ? row.ritualBookRole
        : undefined
  const acquisition = readSpellbookAcquisition(
    row.spellbook_acquisition ?? row.spellbookAcquisition,
  )
  const inSpellbook =
    row.in_spellbook === true || row.inSpellbook === true
      ? true
      : row.in_spellbook === false || row.inSpellbook === false
        ? false
        : undefined
  return {
    id,
    name: typeof row.name === 'string' ? row.name : '',
    catalog_id: typeof row.catalog_id === 'string' ? row.catalog_id : null,
    level,
    prepared: row.prepared !== false || preparedLocked,
    notes: typeof row.notes === 'string' ? row.notes : '',
    casting_time: typeof row.casting_time === 'string' ? row.casting_time : '',
    range: typeof row.range === 'string' ? row.range : '',
    attack_or_save:
      typeof row.attack_or_save === 'string'
        ? row.attack_or_save
        : typeof row.save === 'string'
          ? row.save
          : '',
    damage: typeof row.damage === 'string' ? row.damage : '',
    concentration: Boolean(row.concentration),
    ...(() => {
      const name = typeof row.name === 'string' ? row.name : ''
      const catalogId = typeof row.catalog_id === 'string' ? row.catalog_id : null
      const appliesExplicit = row.applies_to_allies
      const guessed = AllyTargets.guessAppliesToAllies(name, catalogId)
      // Heuristic wins over a stale explicit false (prod cast dialog had no targets).
      const applies =
        guessed ||
        (typeof appliesExplicit === 'boolean' ? appliesExplicit : false)
      if (!applies) return {}
      const countRaw = row.ally_target_count
      const count =
        typeof countRaw === 'number' && countRaw >= 1
          ? Math.min(6, Math.floor(countRaw))
          : AllyTargets.guessAllyTargetCount(name, catalogId)
      return { applies_to_allies: true as const, ally_target_count: count }
    })(),
    ...(typeof row.duration === 'string' && row.duration
      ? { duration: row.duration }
      : {}),
    ...(row.ritual === true ? { ritual: true } : {}),
    ...(typeof row.school === 'string' && row.school ? { school: row.school } : {}),
    ...(typeof row.source_book === 'string' && row.source_book
      ? { source_book: row.source_book }
      : {}),
    ...(components ? { components } : {}),
    ...(damageAtCharacter ? { damage_at_character_level: damageAtCharacter } : {}),
    ...(damageAtSlot ? { damage_at_slot_level: damageAtSlot } : {}),
    ...(typeof row.higher_levels === 'string' && row.higher_levels
      ? { higher_levels: row.higher_levels }
      : {}),
    ...(typeof row.description === 'string' && row.description.trim()
      ? { description: row.description }
      : {}),
    ...(sourceKind ? { source_kind: sourceKind } : {}),
    ...(typeof row.class_slug === 'string' && row.class_slug.trim()
      ? { class_slug: row.class_slug.trim() }
      : typeof row.classSlug === 'string' && row.classSlug.trim()
        ? { class_slug: row.classSlug.trim() }
        : {}),
    ...(typeof row.class_entry_id === 'string' && row.class_entry_id.trim()
      ? { class_entry_id: row.class_entry_id.trim() }
      : typeof row.classEntryId === 'string' && row.classEntryId.trim()
        ? { class_entry_id: row.classEntryId.trim() }
        : {}),
    ...(typeof row.acquisition_group_id === 'string' && row.acquisition_group_id.trim()
      ? { acquisition_group_id: row.acquisition_group_id.trim() }
      : typeof row.acquisitionGroupId === 'string' && row.acquisitionGroupId.trim()
        ? { acquisition_group_id: row.acquisitionGroupId.trim() }
        : {}),
    ...(raceGrant ? { race_grant: raceGrant } : {}),
    ...(featGrant ? { feat_grant: featGrant } : {}),
    ...(preparedLocked ? { prepared_locked: true } : {}),
    ...(prepareSourceLabel ? { prepare_source_label: prepareSourceLabel } : {}),
    ...(grantCast ? { grant_cast: grantCast } : {}),
    ...(readItemCast(row.item_cast ?? row.itemCast)
      ? { item_cast: readItemCast(row.item_cast ?? row.itemCast) }
      : {}),
    ...(castAccess ? { cast_access: castAccess } : {}),
    ...(ritualBook ? { ritual_book: ritualBook } : {}),
    ...(ritualBookRole ? { ritual_book_role: ritualBookRole } : {}),
    ...(featureSpend ? { feature_spend: featureSpend } : {}),
    ...(castingAbility ? { casting_ability: castingAbility } : {}),
    ...(innateCastLimit !== undefined ? { innate_cast_limit: innateCastLimit } : {}),
    ...(innateCastReset ? { innate_cast_reset: innateCastReset } : {}),
    ...(row.pact_only === true || row.pactOnly === true ? { pact_only: true } : {}),
    ...(acquisition ? { spellbook_acquisition: acquisition } : {}),
    ...(inSpellbook !== undefined ? { in_spellbook: inSpellbook } : {}),
    ...(typeof row.savant_level === 'number' && row.savant_level > 0
      ? { savant_level: Math.floor(row.savant_level) }
      : {}),
  }
}

function readSpellbookAcquisition(raw: unknown): SpellbookAcquisition | undefined {
  if (
    raw === 'starting' ||
    raw === 'level_up' ||
    raw === 'copied' ||
    raw === 'restored' ||
    raw === 'backup_copy' ||
    raw === 'feature'
  ) {
    return raw
  }
  return undefined
}

function readWizardSpellbook(raw: unknown): WizardSpellbookState | undefined {
  if (raw == null || typeof raw !== 'object') return undefined
  const row = asRecord(raw)
  const primary =
    typeof row.primaryBookItemId === 'string'
      ? row.primaryBookItemId
      : typeof row.primary_book_item_id === 'string'
        ? row.primary_book_item_id
        : null
  const bookLost = row.bookLost === true || row.book_lost === true
  const lostRaw = row.lostBookContents ?? row.lost_book_contents
  const lostBookContents = Array.isArray(lostRaw)
    ? lostRaw
        .map((item) => {
          const r = asRecord(item)
          const name = typeof r.name === 'string' ? r.name : ''
          const level = Math.max(0, Math.min(9, Math.floor(readNumber(r.level, 0))))
          if (!name && level <= 0) return null
          return {
            catalog_id: typeof r.catalog_id === 'string' ? r.catalog_id : null,
            name,
            level,
          }
        })
        .filter((x): x is NonNullable<typeof x> => x != null)
    : undefined
  const backupsRaw = row.backupBookItemIds ?? row.backup_book_item_ids
  const backupBookItemIds = Array.isArray(backupsRaw)
    ? backupsRaw.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : undefined
  if (!primary && !bookLost && !lostBookContents?.length && !backupBookItemIds?.length) {
    return undefined
  }
  return {
    primaryBookItemId: primary,
    bookLost,
    ...(lostBookContents?.length ? { lostBookContents } : {}),
    ...(backupBookItemIds?.length ? { backupBookItemIds } : {}),
  }
}

function readItemCast(raw: unknown): ItemSpellCast | undefined {
  const row = asRecord(raw)
  const slug = typeof row.slug === 'string' ? row.slug.trim() : ''
  if (!slug) return undefined
  const charges = Math.max(0, Math.floor(readNumber(row.charges, 0)))
  const castLevel = Math.max(0, Math.min(9, Math.floor(readNumber(row.castLevel, 0))))
  const resourceId =
    typeof row.resourceId === 'string' && row.resourceId.trim()
      ? row.resourceId.trim()
      : null
  const maxRaw = row.maxLevel
  const saveRaw = row.saveDc
  const attackRaw = row.attackBonus
  return {
    slug,
    resourceId,
    charges,
    castLevel,
    ...(row.chargePerLevel === true ? { chargePerLevel: true } : {}),
    ...(typeof maxRaw === 'number' ? { maxLevel: Math.floor(maxRaw) } : {}),
    ...(typeof saveRaw === 'number' ? { saveDc: Math.floor(saveRaw) } : {}),
    ...(typeof attackRaw === 'number' ? { attackBonus: Math.floor(attackRaw) } : {}),
    itemName: typeof row.itemName === 'string' ? row.itemName : '',
  }
}

function readGrantCast(raw: unknown): SpellGrantCast | undefined {
  const row = asRecord(raw)
  const max = Math.floor(readNumber(row.max, 0))
  if (max <= 0) return undefined
  const resetRaw = row.reset
  const reset: 'short' | 'long' = resetRaw === 'short' ? 'short' : 'long'
  const label =
    typeof row.label === 'string' && row.label.trim() ? row.label.trim() : 'Грант'
  return {
    max,
    used: Math.min(max, Math.max(0, Math.floor(readNumber(row.used, 0)))),
    reset,
    label,
  }
}

/** Proficiency bonus for character level (PHB 2014). */
export function proficiencyBonusForLevel(level: number): number {
  const lvl = Math.max(1, Math.floor(level))
  return Math.max(2, Math.min(6, 2 + Math.floor((lvl - 1) / 4)))
}

/**
 * Parse free-cast limit from grant notes («1/длинный отдых», «ПБ раз / длинный отдых»).
 * Returns null when notes don't describe a limited free cast.
 */
export function parseGrantCastLimitFromNotes(
  notes: string | null | undefined,
  proficiencyBonus: number,
): { max: number; reset: 'short' | 'long' } | null {
  const text = (notes ?? '').toLowerCase()
  if (!text.trim()) return null
  const reset: 'short' | 'long' = /коротк/.test(text) ? 'short' : 'long'
  const pb = Math.max(1, Math.floor(proficiencyBonus))
  if (/пб\s*раз|пб\s*\/|prof(?:iciency)?\s*bonus/i.test(text)) {
    return { max: pb, reset }
  }
  const numbered = text.match(/(\d+)\s*\/\s*(?:длинн|коротк|день|long|short)/)
  if (numbered) {
    return { max: Math.max(1, Math.floor(Number(numbered[1]))), reset }
  }
  if (/без\s+ячейк|без\s+слота|once\s+per|1\s*раз/.test(text)) {
    return { max: 1, reset }
  }
  return null
}

/** Whether this sheet spell is an innate race/feat grant that can get free casts. */
export function isInnateGrantSpell(spell: SheetSpell): boolean {
  if (spell.level <= 0) return false
  if (
    spell.cast_access === 'ritual_only' ||
    spell.cast_access === 'at_will' ||
    spell.cast_access === 'feature'
  ) {
    return false
  }
  if (spell.ritual_book) return false
  if (spell.race_grant === 'innate') return true
  if (spell.feat_grant === 'innate') return true
  return false
}

export function grantCastRemaining(spell: SheetSpell): number {
  const grant = spell.grant_cast
  if (!grant || grant.max <= 0) return 0
  return Math.max(0, grant.max - grant.used)
}

export function canSpendGrantCast(spell: SheetSpell): boolean {
  return grantCastRemaining(spell) > 0
}

export type CastGrantOption = {
  spellId: string
  label: string
  remaining: number
  max: number
  reset: 'short' | 'long'
}

/**
 * Free-cast charges for this spell and sibling sheet rows that share
 * catalog_id / name (race innate, feat, artifact gear grant…).
 */
export function listCastGrantOptions(
  spell: SheetSpell,
  known: SheetSpell[],
): CastGrantOption[] {
  if (spell.level <= 0) return []
  const nameKey = spell.name.trim().toLowerCase()
  const catalogId = spell.catalog_id
  const seen = new Set<string>()
  const out: CastGrantOption[] = []
  for (const row of known) {
    if (!row.grant_cast || row.grant_cast.max <= 0) continue
    if (row.level !== spell.level) continue
    const sameRow = row.id === spell.id
    const sameCatalog = Boolean(catalogId && row.catalog_id === catalogId)
    const sameName = Boolean(nameKey && row.name.trim().toLowerCase() === nameKey)
    if (!sameRow && !sameCatalog && !sameName) continue
    if (seen.has(row.id)) continue
    seen.add(row.id)
    out.push({
      spellId: row.id,
      label:
        row.grant_cast.label?.trim() ||
        row.prepare_source_label?.trim() ||
        'Грант',
      remaining: grantCastRemaining(row),
      max: row.grant_cast.max,
      reset: row.grant_cast.reset,
    })
  }
  return out
}

/** Build / refresh grant_cast for an innate leveled grant spell. Preserves used. */
export function withInnateGrantCast(
  spell: SheetSpell,
  options: { proficiencyBonus: number; label?: string },
): SheetSpell {
  if (!isInnateGrantSpell(spell)) {
    if (!spell.grant_cast) return spell
    const { grant_cast: _drop, ...rest } = spell
    return rest
  }
  if (spell.innate_cast_limit === 'unlimited' || spell.innate_cast_limit === 0) {
    if (!spell.grant_cast) return spell
    const { grant_cast: _drop, ...rest } = spell
    return rest
  }
  const parsed = parseGrantCastLimitFromNotes(spell.notes, options.proficiencyBonus)
  const explicitMax =
    spell.innate_cast_limit === 'proficiency_bonus'
      ? Math.max(1, Math.floor(options.proficiencyBonus))
      : typeof spell.innate_cast_limit === 'number'
        ? Math.max(1, spell.innate_cast_limit)
        : null
  const max = explicitMax ?? parsed?.max ?? 1
  const reset = spell.innate_cast_reset ?? parsed?.reset ?? 'long'
  const label =
    options.label ??
    spell.prepare_source_label ??
    (spell.source_kind === 'feat'
      ? 'Черта'
      : spell.source_kind === 'race'
        ? 'Раса'
        : 'Грант')
  const prevUsed = spell.grant_cast?.used ?? 0
  return {
    ...spell,
    grant_cast: {
      max,
      used: Math.min(max, Math.max(0, prevUsed)),
      reset,
      label,
    },
  }
}

/** Ensure innate race/feat leveled spells carry grant_cast charges. */
export function ensureInnateGrantCasts(
  known: SheetSpell[],
  proficiencyBonus: number,
): SheetSpell[] {
  let changed = false
  const next = known.map((spell) => {
    if (!isInnateGrantSpell(spell)) return spell
    const updated = withInnateGrantCast(spell, { proficiencyBonus })
    if (
      updated.grant_cast?.max !== spell.grant_cast?.max ||
      updated.grant_cast?.reset !== spell.grant_cast?.reset ||
      updated.grant_cast?.label !== spell.grant_cast?.label ||
      (spell.grant_cast == null && updated.grant_cast != null)
    ) {
      changed = true
      return updated
    }
    return spell
  })
  return changed ? next : known
}

export function spendGrantCast(known: SheetSpell[], spellId: string): SheetSpell[] {
  return known.map((spell) => {
    if (spell.id !== spellId || !spell.grant_cast) return spell
    if (grantCastRemaining(spell) <= 0) return spell
    return {
      ...spell,
      grant_cast: {
        ...spell.grant_cast,
        used: Math.min(spell.grant_cast.max, spell.grant_cast.used + 1),
      },
    }
  })
}

/** Recover grant_cast.used on short/long rest (long also clears short). */
export function recoverGrantCastsOnRest(
  known: SheetSpell[],
  kind: 'short' | 'long',
): SheetSpell[] {
  let changed = false
  const next = known.map((spell) => {
    const grant = spell.grant_cast
    if (!grant || grant.used <= 0) return spell
    if (kind === 'short' && grant.reset !== 'short') return spell
    changed = true
    return { ...spell, grant_cast: { ...grant, used: 0 } }
  })
  return changed ? next : known
}

export function raceSpellId(raceSlug: string, spellId: string): string {
  return `race-spell:${raceSlug}:${spellId}`
}

export function featSpellId(grantId: string, spellId: string): string {
  return `feat-spell:${grantId}:${spellId}`
}

export function subclassSpellId(
  classEntryId: string,
  subclassSlug: string,
  spellKey: string,
): string {
  return `subclass-spell:${classEntryId}:${subclassSlug}:${spellKey}`
}

export function featureSpellId(featureId: string, spellKey: string): string {
  return `feature-spell:${featureId}:${spellKey}`
}

export function spellKeyFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '')
}

export function isRaceSheetSpell(spell: SheetSpell): boolean {
  return spell.source_kind === 'race' || spell.id.startsWith('race-spell:')
}

export function isFeatSheetSpell(spell: SheetSpell): boolean {
  return spell.source_kind === 'feat' || spell.id.startsWith('feat-spell:')
}

export function isSubclassSheetSpell(spell: SheetSpell): boolean {
  return spell.source_kind === 'subclass' || spell.id.startsWith('subclass-spell:')
}

/** Always-prepared from any source: race innate, feat innate, domain/oath, feature. */
export function isPreparedLocked(spell: SheetSpell): boolean {
  if (spell.prepared_locked) return true
  if (spell.race_grant === 'innate') return true
  if (spell.feat_grant === 'innate') return true
  return false
}

export type SpellSourceBadge = {
  label: string
  title: string
  /** Origin bucket for styling / analytics. */
  kind: 'race' | 'feat' | 'subclass' | 'feature' | 'grant' | 'custom'
}

/**
 * Badge for spells granted by race / feat / archetype / gear / feature,
 * plus personal homebrew («Хомбрю»).
 * Covers both always-prepared (innate, domain) and mark/list expansions
 * that the player prepares into normal slots.
 */
export function spellSourceBadge(spell: SheetSpell): SpellSourceBadge | null {
  const custom = spell.prepare_source_label?.trim() || ''
  const usesNote =
    spell.grant_cast && spell.grant_cast.max > 0
      ? ` · ${spell.grant_cast.label} ${grantCastRemaining(spell)}/${spell.grant_cast.max} без ячейки`
      : ''

  if (isCustomSheetSpell(spell)) {
    const label = spell.source_book?.trim() || CUSTOM_SPELL_SOURCE_DEFAULT
    return {
      label,
      title: `Своё заклинание · ${label} — только на этом листе`,
      kind: 'custom',
    }
  }

  if (isRaceSheetSpell(spell) || spell.race_grant) {
    if (spell.race_grant === 'spell_list') {
      const label = custom || 'Метка'
      return {
        label,
        title: (spell.notes ?? '').includes('доступно только заклинателям')
          ? `Список расы/метки · ${label} — доступно только заклинателям`
          : `Список расы/метки · ${label} — готовь как классовое, только ячейки`,
        kind: 'race',
      }
    }
    const label = custom || 'Раса'
    return {
      label,
      title: `Всегда подготовлено · ${label} — вне лимита подготовки${usesNote}`,
      kind: 'race',
    }
  }

  if (isFeatSheetSpell(spell) || spell.feat_grant) {
    if (spell.feat_grant === 'spell_list') {
      const label = custom || 'Черта'
      return {
        label,
        title: `Список черты · ${label} — готовь как классовое, только ячейки`,
        kind: 'feat',
      }
    }
    const label = custom || 'Черта'
    return {
      label,
      title: `Всегда подготовлено · ${label} — вне лимита подготовки${usesNote}`,
      kind: 'feat',
    }
  }

  if (isSubclassSheetSpell(spell) || spell.source_kind === 'subclass') {
    const label = custom || 'Архетип'
    return {
      label,
      title: `Всегда подготовлено · ${label} — домен/клятва/архетип, вне лимита${usesNote}`,
      kind: 'subclass',
    }
  }

  if (spell.source_kind === 'feature' || spell.id.startsWith('feature-spell:') || spell.id.startsWith('gear-spell:')) {
    const label = custom || (spell.id.startsWith('gear-spell:') ? 'Предмет' : 'Умение')
    return {
      label,
      title: `Всегда подготовлено · ${label}${usesNote}`,
      kind: 'feature',
    }
  }

  if (isPreparedLocked(spell)) {
    return {
      label: custom || 'Всегда',
      title: `Всегда подготовлено · ${custom || 'грант'}${usesNote}`,
      kind: 'grant',
    }
  }

  return null
}

/** Soft highlight for grant-origin spells (not catalog / custom homebrew). */
export function isGrantedSpellHighlight(spell: SheetSpell): boolean {
  const badge = spellSourceBadge(spell)
  return badge != null && badge.kind !== 'custom'
}

/** Append a custom spell to known; optional prepare / wizard book meta like catalog adds. */
export function addCustomSpellToKnown(
  known: SheetSpell[],
  input: CustomSheetSpellInput,
  options?: {
    prepare?: boolean
    maxPrepared?: number | null
    spellbook_acquisition?: SpellbookAcquisition
    in_spellbook?: boolean
  },
): SheetSpell[] {
  const spell = createCustomSheetSpell(input)
  const withBookMeta: SheetSpell = {
    ...spell,
    ...(options?.spellbook_acquisition && spell.level > 0
      ? { spellbook_acquisition: options.spellbook_acquisition }
      : {}),
    ...(options?.in_spellbook !== undefined && spell.level > 0
      ? { in_spellbook: options.in_spellbook }
      : {}),
  }
  let next = [...known, withBookMeta]
  const prepare = options?.prepare ?? withBookMeta.level <= 0
  if (prepare && withBookMeta.level > 0) {
    next = setSpellPrepared(next, withBookMeta.id, true, options?.maxPrepared ?? null)
  }
  return next
}

export function preparedLockChip(spell: SheetSpell): {
  label: string
  title: string
} | null {
  if (!isPreparedLocked(spell)) return null
  const badge = spellSourceBadge(spell)
  if (badge) return { label: badge.label, title: badge.title }
  return {
    label: 'Всегда',
    title: 'Всегда подготовлено — вне лимита подготовки',
  }
}

/** Mark a sheet row as always-prepared from a grant source (subclass / feat / feature). */
export function asAlwaysPreparedSpell(
  spell: SheetSpell,
  input: {
    source_kind: Extract<SpellSourceKind, 'subclass' | 'feat' | 'feature'>
    label: string
    feat_grant?: 'innate' | 'spell_list'
    /** MC cast profile (domain/oath/circle → parent class). */
    class_slug?: string | null
    class_entry_id?: string | null
  },
): SheetSpell {
  const classSlug = input.class_slug?.trim() || spell.class_slug || null
  const classEntryId =
    input.class_entry_id?.trim() || spell.class_entry_id || null
  return {
    ...spell,
    prepared: true,
    prepared_locked: true,
    source_kind: input.source_kind,
    prepare_source_label: input.label,
    notes: spell.notes?.trim()
      ? spell.notes
      : `Всегда подготовлено · ${input.label}`,
    ...(input.feat_grant ? { feat_grant: input.feat_grant } : {}),
    ...(classSlug ? { class_slug: classSlug } : {}),
    ...(classEntryId ? { class_entry_id: classEntryId } : {}),
  }
}

export function stripRaceSheetSpells(known: SheetSpell[]): SheetSpell[] {
  return known.filter((spell) => !isRaceSheetSpell(spell))
}

export function stripFeatSheetSpells(known: SheetSpell[]): SheetSpell[] {
  return known.filter((spell) => !isFeatSheetSpell(spell))
}

/** Drop sheet rows for one applied feat grant (keep other feats). */
export function stripFeatSheetSpellsForGrant(
  known: SheetSpell[],
  grantId: string,
): SheetSpell[] {
  const prefix = `feat-spell:${grantId}:`
  return known.filter(
    (spell) => !(isFeatSheetSpell(spell) && spell.id.startsWith(prefix)),
  )
}

/**
 * Keep race/feat grants; drop subclass always-prepared and class-tagged known
 * that no longer match remaining class slugs (create-pipeline class swap / MC prune).
 */
export function retainSpellsForRemainingClasses(
  known: SheetSpell[],
  remainingClassSlugs: string[],
  options?: { dropUntagged?: boolean },
): SheetSpell[] {
  const allowed = new Set(
    remainingClassSlugs
      .map((slug) => slug.trim().toLowerCase())
      .filter(Boolean),
  )
  const dropUntagged = options?.dropUntagged ?? allowed.size === 0
  return known.filter((spell) => {
    if (isRaceSheetSpell(spell)) return true
    if (isFeatSheetSpell(spell)) return true
    if (isSubclassSheetSpell(spell)) return false
    if (spell.prepared_locked && spell.source_kind === 'subclass') return false
    if (
      spell.source_kind === 'feature' ||
      spell.id.startsWith('feature-spell:') ||
      spell.id.startsWith('gear-spell:')
    ) {
      const slug = (spell.class_slug ?? '').trim().toLowerCase()
      if (slug) return allowed.has(slug)
      return false
    }
    const slug = (spell.class_slug ?? '').trim().toLowerCase()
    if (slug) return allowed.has(slug)
    return !dropUntagged
  })
}

export function readSpells(sheet: Record<string, unknown>): SpellsState {
  const spells = asRecord(sheet.spells)
  const slotsRaw = asRecord(spells.slots)
  const slots: Record<string, SpellSlotState> = { ...EMPTY_SLOTS }
  for (let level = 1; level <= 9; level += 1) {
    const key = String(level)
    if (slotsRaw[key] != null) slots[key] = readSlot(slotsRaw[key])
  }

  const knownRaw = Array.isArray(spells.known)
    ? spells.known
    : Array.isArray(spells.prepared)
      ? spells.prepared
      : []

  const pactRaw = asRecord(spells.pact_slots)
  const hasPactKeys =
    pactRaw.max != null || pactRaw.used != null || pactRaw.level != null || pactRaw.enabled === true
  const pact_slots = hasPactKeys
    ? clampPactSlots({
        max: readNumber(pactRaw.max, 0),
        used: readNumber(pactRaw.used, 0),
        level: readNumber(pactRaw.level, 1),
      })
    : null
  const pactNormalized =
    pact_slots && pact_slots.max <= 0 && pactRaw.enabled !== true ? null : pact_slots

  const gearDeltasRaw = asRecord(spells.gear_slot_deltas)
  const gear_slot_deltas: Record<string, number> = {}
  for (const [key, value] of Object.entries(gearDeltasRaw)) {
    if (typeof value === 'number' && Number.isFinite(value) && value !== 0) {
      gear_slot_deltas[key] = Math.floor(value)
    }
  }

  return {
    casting_ability: isSpellcastingAbility(spells.casting_ability)
      ? spells.casting_ability
      : null,
    max_prepared: readNullableNumber(spells.max_prepared),
    slots,
    pact_slots: pactNormalized,
    known: knownRaw.map((item, index) => readSpell(item, index)),
    has_spell_focus: Boolean(spells.has_spell_focus),
    has_component_pouch: Boolean(spells.has_component_pouch),
    ...(Object.keys(gear_slot_deltas).length > 0 ? { gear_slot_deltas } : {}),
    ...((): { wizard_spellbook?: WizardSpellbookState } => {
      const wizard_spellbook = readWizardSpellbook(
        spells.wizard_spellbook ?? spells.wizardSpellbook,
      )
      return wizard_spellbook ? { wizard_spellbook } : {}
    })(),
    ...((): { ritual_books?: RitualBooksState } => {
      const ritual_books = readRitualBooks(spells.ritual_books ?? spells.ritualBooks)
      return ritual_books ? { ritual_books } : {}
    })(),
    ...(spells.wizard_prep_locked === true ? { wizard_prep_locked: true } : {}),
  }
}

export function spellsToSheet(state: SpellsState): Record<string, unknown> {
  const slots: Record<string, SpellSlotState> = {}
  for (let level = 1; level <= 9; level += 1) {
    const key = String(level)
    const slot = clampSlot(state.slots[key] ?? { max: 0, used: 0 })
    if (slot.max > 0 || slot.used > 0) slots[key] = slot
  }

  return {
    spells: {
      casting_ability: state.casting_ability,
      max_prepared: state.max_prepared,
      slots,
      pact_slots: state.pact_slots,
      has_spell_focus: Boolean(state.has_spell_focus),
      has_component_pouch: Boolean(state.has_component_pouch),
      ...(state.gear_slot_deltas && Object.keys(state.gear_slot_deltas).length > 0
        ? { gear_slot_deltas: state.gear_slot_deltas }
        : {}),
      ...(state.wizard_spellbook
        ? {
            wizard_spellbook: {
              primaryBookItemId: state.wizard_spellbook.primaryBookItemId,
              bookLost: Boolean(state.wizard_spellbook.bookLost),
              ...(state.wizard_spellbook.lostBookContents?.length
                ? { lostBookContents: state.wizard_spellbook.lostBookContents }
                : {}),
              ...(state.wizard_spellbook.backupBookItemIds?.length
                ? { backupBookItemIds: state.wizard_spellbook.backupBookItemIds }
                : {}),
            },
          }
        : {}),
      ...(state.ritual_books ? { ritual_books: state.ritual_books } : {}),
      ...(state.wizard_prep_locked ? { wizard_prep_locked: true } : {}),
      known: state.known.map((spell) => ({
        id: spell.id,
        name: spell.name,
        catalog_id: spell.catalog_id,
        level: spell.level,
        prepared: spell.level <= 0 ? true : spell.prepared,
        notes: spell.notes,
        casting_time: spell.casting_time,
        range: spell.range,
        attack_or_save: spell.attack_or_save,
        damage: spell.damage,
        concentration: spell.concentration,
        ...(spell.applies_to_allies
          ? {
              applies_to_allies: true,
              ally_target_count: Math.max(1, Math.min(6, spell.ally_target_count ?? 1)),
            }
          : {}),
        ...(spell.duration ? { duration: spell.duration } : {}),
        ...(spell.ritual ? { ritual: true } : {}),
        ...(spell.school ? { school: spell.school } : {}),
        ...(spell.source_book ? { source_book: spell.source_book } : {}),
        ...(spell.components ? { components: spell.components } : {}),
        ...(spell.damage_at_character_level
          ? { damage_at_character_level: spell.damage_at_character_level }
          : {}),
        ...(spell.damage_at_slot_level
          ? { damage_at_slot_level: spell.damage_at_slot_level }
          : {}),
        ...(spell.higher_levels ? { higher_levels: spell.higher_levels } : {}),
        ...(spell.description ? { description: spell.description } : {}),
        ...(spell.source_kind ? { source_kind: spell.source_kind } : {}),
        ...(spell.class_slug ? { class_slug: spell.class_slug } : {}),
        ...(spell.class_entry_id ? { class_entry_id: spell.class_entry_id } : {}),
        ...(spell.acquisition_group_id
          ? { acquisition_group_id: spell.acquisition_group_id }
          : {}),
        ...(spell.race_grant ? { race_grant: spell.race_grant } : {}),
        ...(spell.feat_grant ? { feat_grant: spell.feat_grant } : {}),
        ...(spell.prepared_locked || isPreparedLocked(spell)
          ? { prepared_locked: true }
          : {}),
        ...(spell.prepare_source_label
          ? { prepare_source_label: spell.prepare_source_label }
          : {}),
        ...(spell.grant_cast
          ? {
              grant_cast: {
                max: spell.grant_cast.max,
                used: spell.grant_cast.used,
                reset: spell.grant_cast.reset,
                label: spell.grant_cast.label,
              },
            }
          : {}),
        ...(spell.item_cast ? { item_cast: spell.item_cast } : {}),
        ...(spell.cast_access ? { cast_access: spell.cast_access } : {}),
        ...(spell.ritual_book ? { ritual_book: spell.ritual_book } : {}),
        ...(spell.ritual_book_role ? { ritual_book_role: spell.ritual_book_role } : {}),
        ...(spell.feature_spend ? { feature_spend: spell.feature_spend } : {}),
        ...(spell.casting_ability ? { casting_ability: spell.casting_ability } : {}),
        ...(spell.innate_cast_limit !== undefined
          ? { innate_cast_limit: spell.innate_cast_limit }
          : {}),
        ...(spell.innate_cast_reset ? { innate_cast_reset: spell.innate_cast_reset } : {}),
        ...(spell.pact_only ? { pact_only: true } : {}),
        ...(spell.spellbook_acquisition
          ? { spellbook_acquisition: spell.spellbook_acquisition }
          : {}),
        ...(spell.in_spellbook !== undefined ? { in_spellbook: spell.in_spellbook } : {}),
      })),
      prepared: state.known
        .filter((spell) => spell.level <= 0 || spell.prepared)
        .map((spell) => spell.id),
    },
  }
}

export function readCatalogSpellFields(data: Record<string, unknown>): Partial<SheetSpell> {
  const parsed = parseSpellCatalogData(data)
  return {
    level: parsed.level,
    casting_time: parsed.casting_time_label,
    range: parsed.range,
    attack_or_save: parsed.attack_or_save,
    damage: parsed.damage,
    concentration: parsed.concentration,
    duration: parsed.duration,
    ritual: parsed.ritual,
    school: parsed.school,
    source_book: parsed.source_book,
    components: parsed.components,
    ...(parsed.damage_at_character_level
      ? { damage_at_character_level: parsed.damage_at_character_level }
      : {}),
    ...(parsed.damage_at_slot_level
      ? { damage_at_slot_level: parsed.damage_at_slot_level }
      : {}),
    ...(parsed.higher_levels ? { higher_levels: parsed.higher_levels } : {}),
    ...(parsed.description ? { description: parsed.description } : {}),
  }
}

/** Display order inside a circle: А→Я by Russian name (case-insensitive; ё≈е). */
export function compareSpellDisplayName(a: string, b: string): number {
  return a.localeCompare(b, 'ru', { sensitivity: 'base' })
}

export function groupSpellsByLevel(spells: SheetSpell[]): Array<{ level: number; spells: SheetSpell[] }> {
  const map = new Map<number, SheetSpell[]>()
  for (const spell of spells) {
    const list = map.get(spell.level) ?? []
    list.push(spell)
    map.set(spell.level, list)
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([level, grouped]) => ({
      level,
      spells: [...grouped].sort((a, b) => compareSpellDisplayName(a.name, b.name)),
    }))
}

/**
 * Class prepare budget: leveled + prepared, excluding locked grants
 * (race/feat innate, domain/oath, class-feature always-prepared).
 */
export function spellCountsTowardPrepareCap(spell: SheetSpell): boolean {
  if (!countsTowardPrepareLimit(spell.level)) return false
  if (!spell.prepared) return false
  if (isPreparedLocked(spell)) return false
  return true
}

function lockedPrepareIdentity(known: SheetSpell[]): { names: Set<string>; catalogIds: Set<string> } {
  const names = new Set<string>()
  const catalogIds = new Set<string>()
  for (const spell of known) {
    if (spell.level <= 0 || !spell.prepared || !isPreparedLocked(spell)) continue
    const key = spellKeyFromName(spell.name)
    if (key) names.add(key)
    if (spell.catalog_id) catalogIds.add(spell.catalog_id)
  }
  return { names, catalogIds }
}

function isDuplicateOfLockedPrepare(
  spell: SheetSpell,
  locked: { names: Set<string>; catalogIds: Set<string> },
): boolean {
  if (isPreparedLocked(spell)) return false
  if (spell.catalog_id && locked.catalogIds.has(spell.catalog_id)) return true
  const key = spellKeyFromName(spell.name)
  return Boolean(key && locked.names.has(key))
}

export function countPreparedLeveled(known: SheetSpell[]): number {
  const locked = lockedPrepareIdentity(known)
  return known.filter(
    (spell) =>
      spellCountsTowardPrepareCap(spell) && !isDuplicateOfLockedPrepare(spell, locked),
  ).length
}

/** Prepared leveled spells that count toward the prepare cap, per class_slug. */
export function countPreparedLeveledBySlug(
  known: SheetSpell[],
): Record<string, number> {
  const locked = lockedPrepareIdentity(known)
  const out: Record<string, number> = {}
  for (const spell of known) {
    if (!spellCountsTowardPrepareCap(spell)) continue
    if (isDuplicateOfLockedPrepare(spell, locked)) continue
    const slug = (spell.class_slug ?? '').trim().toLowerCase()
    if (!slug) continue
    out[slug] = (out[slug] ?? 0) + 1
  }
  return out
}

/** Always-prepared leveled grants (domain / oath / innate) — outside prepare caps. */
export function countAlwaysPreparedLeveled(known: SheetSpell[]): number {
  return known.filter(
    (spell) =>
      spell.level > 0 &&
      spell.prepared &&
      isPreparedLocked(spell),
  ).length
}

/** Player-chosen cantrips (excludes racial / feat / locked grants). */
export function countLearnedCantrips(known: SheetSpell[]): number {
  return known.filter((spell) => spell.level <= 0 && canRemoveSheetSpell(spell)).length
}

/** Player cantrips tagged with class_slug (M2 per-class budgets). */
export function countLearnedCantripsForSlug(
  known: SheetSpell[],
  classSlug: string,
): number {
  const slug = classSlug.trim().toLowerCase()
  if (!slug) return 0
  return known.filter(
    (spell) =>
      spell.level <= 0 &&
      canRemoveSheetSpell(spell) &&
      (spell.class_slug ?? '').trim().toLowerCase() === slug,
  ).length
}

/** Counts player cantrips per class_slug (untagged omitted). */
export function countLearnedCantripsBySlug(
  known: SheetSpell[],
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const spell of known) {
    if (spell.level > 0 || !canRemoveSheetSpell(spell)) continue
    const slug = (spell.class_slug ?? '').trim().toLowerCase()
    if (!slug) continue
    out[slug] = (out[slug] ?? 0) + 1
  }
  return out
}

/** Locked feature cantrips (e.g. Pact of the Tome) — shown outside class budgets. */
export function countLockedFeatureCantrips(known: SheetSpell[]): number {
  return known.filter(
    (spell) =>
      spell.level <= 0 &&
      isPreparedLocked(spell) &&
      (spell.source_kind === 'feature' || spell.id.startsWith('feature-spell:')),
  ).length
}

/** Player-chosen leveled spells on the known list / in the spellbook. */
export function countLearnedLeveled(known: SheetSpell[]): number {
  return known.filter((spell) => spell.level > 0 && canRemoveSheetSpell(spell)).length
}

export function countLearnedLeveledForSlug(
  known: SheetSpell[],
  classSlug: string,
): number {
  const slug = classSlug.trim().toLowerCase()
  if (!slug) return 0
  return known.filter((spell) => {
    if (spell.level <= 0 || !canRemoveSheetSpell(spell)) return false
    const tagged = (spell.class_slug ?? '').trim().toLowerCase()
    if (tagged) return tagged === slug
    // Legacy wizard book rows without class_slug (MAG-01): count for wizard only.
    if (slug === 'wizard') {
      const acquisition = (spell.spellbook_acquisition ?? '').trim()
      if (acquisition) return true
      if (spell.in_spellbook === true) return true
    }
    return false
  }).length
}

/** Leveled spells currently written in the wizard's active book (UIZ-07 counters). */
export function countInSpellbookForSlug(
  known: SheetSpell[],
  classSlug: string,
): number {
  const slug = classSlug.trim().toLowerCase()
  if (!slug) return 0
  return known.filter((spell) => {
    if (spell.level <= 0 || !canRemoveSheetSpell(spell)) return false
    if (spell.in_spellbook === false) return false
    const tagged = (spell.class_slug ?? '').trim().toLowerCase()
    if (tagged) return tagged === slug
    if (slug === 'wizard') {
      const acquisition = (spell.spellbook_acquisition ?? '').trim()
      if (acquisition) return true
      return spell.in_spellbook == null || spell.in_spellbook === true
    }
    return false
  }).length
}

export function wizardPrepareCapOverBySlug(
  known: SheetSpell[],
  budgets: Array<{ slug: string; maxPrepared: number | null }>,
): Record<string, number> {
  const prepared = countPreparedLeveledBySlug(known)
  const out: Record<string, number> = {}
  for (const row of budgets) {
    if (row.maxPrepared == null || row.maxPrepared <= 0) continue
    const used = prepared[row.slug] ?? 0
    if (used > row.maxPrepared) out[row.slug] = used - row.maxPrepared
  }
  return out
}

/** Combat list: cantrips + prepared leveled spells. */
export function isReadyInCombat(spell: SheetSpell): boolean {
  return spell.level <= 0 || spell.prepared
}

/**
 * Combat/cast availability including wizard ritual-from-book (PHB):
 * ritual in the active book may be cast without preparing when the book is present.
 */
export function isAvailableToCast(
  spell: SheetSpell,
  opts?: {
    learnMode?: 'known' | 'prepared_list' | 'spellbook' | null
    hasSpellbook?: boolean
  },
): boolean {
  if (isReadyInCombat(spell)) return true
  if (
    opts?.learnMode === 'spellbook' &&
    opts.hasSpellbook &&
    spell.ritual &&
    spell.level > 0 &&
    spell.in_spellbook !== false
  ) {
    return true
  }
  return false
}

export type PrepareCapScope = {
  /**
   * When set, the prepare cap is checked only against spells of this class_slug
   * (multiclass morning prep / per-class budgets). Omit for a global sheet cap.
   */
  scopeSlug?: string | null
}

/** Per-class prepare cap (MAG-01): warlock known must not eat paladin prepare budget. */
export function prepareCapForSpell(
  spell: SheetSpell,
  learnBudgets: Array<{
    slug: string
    maxPrepared: number | null
  }> | null | undefined,
  fallbackMax: number | null,
): { maxPrepared: number | null; scopeSlug: string | null } {
  const slug = (spell.class_slug ?? '').trim().toLowerCase()
  const prepareRows =
    learnBudgets?.filter(
      (row) => row.maxPrepared != null && (row.maxPrepared ?? 0) > 0,
    ) ?? []
  if (slug && prepareRows.length > 0) {
    const row = prepareRows.find((item) => item.slug === slug)
    if (row?.maxPrepared != null) {
      // Always scope when the spell is tagged — known casters (warlock) must not
      // eat a paladin/cleric prepare budget even if they are the only prepare row.
      return {
        maxPrepared: row.maxPrepared,
        scopeSlug: slug,
      }
    }
  }
  return { maxPrepared: fallbackMax, scopeSlug: null }
}

export function canPrepareSpell(
  known: SheetSpell[],
  spell: SheetSpell,
  maxPrepared: number | null,
  options?: PrepareCapScope,
): boolean {
  if (isPreparedLocked(spell)) return true
  if (!countsTowardPrepareLimit(spell.level)) return true
  if (spell.prepared) return true
  if (maxPrepared == null) return true
  const scope = (options?.scopeSlug ?? '').trim().toLowerCase()
  if (scope) {
    return (countPreparedLeveledBySlug(known)[scope] ?? 0) < maxPrepared
  }
  return countPreparedLeveled(known) < maxPrepared
}

export function setSpellPrepared(
  known: SheetSpell[],
  spellId: string,
  prepared: boolean,
  maxPrepared: number | null,
  options?: PrepareCapScope,
): SheetSpell[] {
  return known.map((spell) => {
    if (spell.id !== spellId) return spell
    if (spell.level <= 0 || isPreparedLocked(spell)) {
      return { ...spell, prepared: true }
    }
    if (prepared && !canPrepareSpell(known, spell, maxPrepared, options)) {
      return spell
    }
    return { ...spell, prepared }
  })
}

/** Drop locked grant rows (player cannot delete them from the list). */
export function canRemoveSheetSpell(spell: SheetSpell): boolean {
  return !isPreparedLocked(spell) && !isRaceSheetSpell(spell) && !isFeatSheetSpell(spell)
}

/**
 * Known casters (bard / sorcerer / warlock / ranger / EK / AT): no daily prepare
 * budget — spells on the list are always available. Prepared casters
 * (cleric / druid / paladin / wizard / artificer) use max_prepared.
 */
export function isKnownSpellcastingMode(input: {
  maxPrepared: number | null
  /** From suggestSpellcasting; omit when unknown. */
  hasCasterSuggestion?: boolean
}): boolean {
  if (input.maxPrepared != null) return false
  if (input.hasCasterSuggestion === false) return false
  return true
}

/** Ensure known-list spells are combat-ready (prepared=true). */
export function ensureKnownSpellsReady(known: SheetSpell[]): SheetSpell[] {
  let changed = false
  const next = known.map((spell) => {
    if (spell.level > 0 && !spell.prepared) {
      changed = true
      return { ...spell, prepared: true }
    }
    return spell
  })
  return changed ? next : known
}

export function sheetSpellFromCatalog(entry: {
  id: string
  name_ru: string
  /** Prefer for ally heuristics — id is often a UUID. */
  slug?: string
  data?: Record<string, unknown>
}): SheetSpell {
  const fields = readCatalogSpellFields(entry.data ?? {})
  const level = fields.level ?? 0
  return {
    ...createSheetSpell(),
    name: entry.name_ru,
    catalog_id: entry.id,
    level,
    prepared: level <= 0,
    casting_time: fields.casting_time ?? '',
    range: fields.range ?? '',
    attack_or_save: fields.attack_or_save ?? '',
    damage: fields.damage ?? '',
    concentration: Boolean(fields.concentration),
    ...(() => {
      // Prefer slug: catalog_id is a UUID and won't match ALLY_CATALOG_RE.
      const catalogKey = entry.slug || entry.id
      const applies = AllyTargets.guessAppliesToAllies(entry.name_ru, catalogKey)
      if (!applies) return {}
      return {
        applies_to_allies: true as const,
        ally_target_count: AllyTargets.guessAllyTargetCount(entry.name_ru, catalogKey),
      }
    })(),
    ...(fields.duration ? { duration: fields.duration } : {}),
    ...(fields.ritual ? { ritual: true } : {}),
    ...(fields.school ? { school: fields.school } : {}),
    ...(fields.source_book ? { source_book: fields.source_book } : {}),
    ...(fields.components ? { components: fields.components } : {}),
    ...(fields.damage_at_character_level
      ? { damage_at_character_level: fields.damage_at_character_level }
      : {}),
    ...(fields.damage_at_slot_level
      ? { damage_at_slot_level: fields.damage_at_slot_level }
      : {}),
    ...(fields.higher_levels ? { higher_levels: fields.higher_levels } : {}),
    ...(fields.description ? { description: fields.description } : {}),
  }
}

export function knownHasCatalogId(known: SheetSpell[], catalogId: string): boolean {
  return known.some((spell) => spell.catalog_id === catalogId)
}

/** True when the same catalog spell is already bound to this class (M4 dual-learn). */
export function knownHasCatalogIdForSlug(
  known: SheetSpell[],
  catalogId: string,
  classSlug?: string | null,
): boolean {
  const slug = classSlug?.trim().toLowerCase() || null
  if (!slug) return knownHasCatalogId(known, catalogId)
  return known.some(
    (spell) =>
      spell.catalog_id === catalogId &&
      (spell.class_slug ?? '').trim().toLowerCase() === slug,
  )
}

/** Other class bindings of the same catalog spell (for §2.4 warn). */
export function otherClassBindingsForCatalog(
  known: SheetSpell[],
  catalogId: string,
  classSlug?: string | null,
): SheetSpell[] {
  const slug = classSlug?.trim().toLowerCase() || null
  return known.filter((spell) => {
    if (spell.catalog_id !== catalogId) return false
    const rowSlug = (spell.class_slug ?? '').trim().toLowerCase() || null
    if (!slug) return true
    return rowSlug !== slug
  })
}

export function addCatalogSpellToKnown(
  known: SheetSpell[],
  entry: { id: string; name_ru: string; data?: Record<string, unknown> },
  options?: {
    prepare?: boolean
    maxPrepared?: number | null
    spellbook_acquisition?: SpellbookAcquisition
    in_spellbook?: boolean
    /** Multiclass: which class this acquisition belongs to. */
    class_slug?: string | null
    class_entry_id?: string | null
  },
): SheetSpell[] {
  // Same catalog under a different class_slug is a second binding (M4 §2.4).
  if (knownHasCatalogIdForSlug(known, entry.id, options?.class_slug)) return known
  const entryKey = spellKeyFromName(entry.name_ru)
  const lockedTwin = known.some(
    (spell) =>
      isPreparedLocked(spell) &&
      (spell.catalog_id === entry.id ||
        (entryKey !== '' && spellKeyFromName(spell.name) === entryKey)),
  )
  if (lockedTwin) return known
  const spell = sheetSpellFromCatalog(entry)
  const prepare = options?.prepare ?? spell.level <= 0
  const maxPrepared = options?.maxPrepared ?? null
  const withBookMeta: SheetSpell = {
    ...spell,
    ...(options?.spellbook_acquisition && spell.level > 0
      ? { spellbook_acquisition: options.spellbook_acquisition }
      : {}),
    ...(options?.in_spellbook !== undefined && spell.level > 0
      ? { in_spellbook: options.in_spellbook }
      : {}),
    ...(options?.class_slug ? { class_slug: options.class_slug } : {}),
    ...(options?.class_entry_id ? { class_entry_id: options.class_entry_id } : {}),
  }
  let next = [...known, withBookMeta]
  if (prepare && withBookMeta.level > 0) {
    next = setSpellPrepared(next, withBookMeta.id, true, maxPrepared)
  }
  return next
}

/** Add a scroll-bound spell into the sheet / spellbook (no catalog fetch required). */
export function addScrollSpellToKnown(
  known: SheetSpell[],
  binding: {
    catalog_id: string | null
    name: string
    level: number
    school?: string | null
    ritual?: boolean
  },
  options?: {
    prepare?: boolean
    maxPrepared?: number | null
    spellbook_acquisition?: SpellbookAcquisition
    in_spellbook?: boolean
  },
): SheetSpell[] {
  if (binding.catalog_id && knownHasCatalogId(known, binding.catalog_id)) {
    // Already on sheet — ensure in_spellbook if requested.
    if (options?.in_spellbook) {
      return known.map((spell) =>
        spell.catalog_id === binding.catalog_id && spell.level > 0
          ? {
              ...spell,
              in_spellbook: true,
              spellbook_acquisition:
                spell.spellbook_acquisition ?? options.spellbook_acquisition ?? 'copied',
            }
          : spell,
      )
    }
    return known
  }
  const level = Math.max(0, Math.floor(binding.level))
  const spell: SheetSpell = {
    ...createSheetSpell(),
    name: binding.name.trim(),
    catalog_id: binding.catalog_id,
    level,
    prepared: level <= 0,
    ...(binding.school ? { school: binding.school } : {}),
    ...(binding.ritual ? { ritual: true } : {}),
    ...(options?.spellbook_acquisition && level > 0
      ? { spellbook_acquisition: options.spellbook_acquisition }
      : {}),
    ...(options?.in_spellbook !== undefined && level > 0
      ? { in_spellbook: options.in_spellbook }
      : {}),
  }
  let next = [...known, spell]
  if ((options?.prepare ?? false) && level > 0) {
    next = setSpellPrepared(next, spell.id, true, options?.maxPrepared ?? null)
  }
  return next
}
