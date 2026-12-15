/** PHB 2014 race grants: catalog.data → picks → ledger (mirrors classGrants). */

import {
  bonusCantripLabelRu,
  WIZARD_CANTRIP_NAMES,
} from './bonusCantrips'
import type { NaturalArmor } from './armor'
import { canonicalLanguageList } from './languages'
import {
  readRaceTraitCards,
  type RaceTraitCard,
} from './raceTraitCards'
import {
  readRaceRollBonuses,
  type RaceRollBonus,
} from './raceRollBonuses'
import {
  GRAPPLING_APPENDAGES_ID,
  simicActiveChoices,
  simicLevel5Required,
  simicTraitLines,
} from './simicEnhancement'

export type { RaceRollBonus }

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

export type { NaturalArmor }

/** Race natural weapon that becomes an attack card on the sheet. */
export type RaceNaturalWeapon = {
  id: string
  nameRu: string
  damage: string
  damageType: string
  ability: AbilityKey
  proficient: boolean
  notesRu: string | null
}

/**
 * How a racial spell lands on the sheet.
 * - innate: always known when unlocked; free racial cast (does not eat prepare cap).
 * - spell_list: only if the character has Spellcasting/Pact Magic; added to class list
 *   (prepare/learn like class spells; not auto-prepared).
 */
export type RaceSpellGrant = 'innate' | 'spell_list'

/** Innate / mark-list racial spell entry from catalog.data.racial_spells. */
export type RaceRacialSpell = {
  id: string
  /** Optional SRD/catalog slug for enrichment later. */
  spellSlug: string | null
  nameRu: string
  /**
   * Cast-as circle 0–9 for this racial grant (not character unlock level).
   * For innate upcasts (e.g. Tiefling Hellish Rebuke) this is the trait cast
   * level (2), which may be higher than the spell’s native circle.
   */
  level: number
  castingAbility: AbilityKey | null
  /** MPMM races that choose Int/Wis/Cha. Empty when the ability is fixed. */
  castingAbilityChoices: AbilityKey[]
  notesRu: string | null
  /**
   * Explicit free-cast limit from catalog.
   * `unlimited` = no long-rest counter. Null = fall back to notes.
   */
  uses: number | 'proficiency_bonus' | 'unlimited' | null
  usesReset: 'short' | 'long'
  /**
   * Minimum total character level before this entry applies.
   * Omitted / 1 = available from level 1. Used mainly for innate unlocks.
   */
  unlockLevel: number
  grant: RaceSpellGrant
}

export type RaceSize = 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'gargantuan'

export const RACE_SIZE_LABELS: Record<RaceSize, string> = {
  tiny: 'Крошечный',
  small: 'Маленький',
  medium: 'Средний',
  large: 'Большой',
  huge: 'Огромный',
  gargantuan: 'Громадный',
}

/** Display label for sheet size (race-driven; unknown → Средний). */
export function raceSizeLabel(raw: string | null | undefined): string {
  if (raw && raw in RACE_SIZE_LABELS) {
    return RACE_SIZE_LABELS[raw as RaceSize]
  }
  return RACE_SIZE_LABELS.medium
}

/** One ASI bucket inside a mode, e.g. «+2 to one ability». */
export type AbilityBonusBucket = {
  amount: number
  count: number
}

/** Tasha/MPMM fork: pick one mode, then fill its buckets. */
export type AbilityBonusMode = {
  id: string
  labelRu: string
  buckets: AbilityBonusBucket[]
}

/**
 * ASI choice package.
 * - Legacy: `{ count, amount, from }` — N picks of the same amount.
 * - Flexible: `{ from, preset: 'tasha_flexible' }` or explicit `modes`.
 */
export type AbilityBonusChoice = {
  from: AbilityKey[] | 'any'
  exclude?: AbilityKey[]
  /** Legacy single-mode pick count (all get `amount`). */
  count?: number
  /** Legacy single-mode amount per pick. */
  amount?: number
  /** Named preset expanded in `resolveAbilityBonusModes`. */
  preset?: 'tasha_flexible'
  modes?: AbilityBonusMode[]
}

/** Official MPMM / Tasha flexible ASI: +2/+1 or three +1. */
export const TASHA_FLEXIBLE_ASI_MODES: AbilityBonusMode[] = [
  {
    id: 'plus2_plus1',
    labelRu:
      'Увеличьте одну любую характеристику на +2 и любую другую характеристику на +1',
    buckets: [
      { amount: 2, count: 1 },
      { amount: 1, count: 1 },
    ],
  },
  {
    id: 'plus1x3',
    labelRu:
      'Увеличьте одну любую характеристику на +1, любую другую на +1 и третью на +1',
    buckets: [{ amount: 1, count: 3 }],
  },
]

export type SkillChoice = {
  count: number
  from: string[] | 'any'
}

export type ToolChoice = {
  count: number
  from: string[]
}

export type RaceAncestryOption = {
  id: string
  labelRu: string
  damage: string
  breath: string
  /** EGW draconblood / ravenite keep breath but drop ancestry resistance. Default true. */
  grantsResistance: boolean
}

/** Custom Lineage-style fork: darkvision OR a skill (etc.). */
export type VariableTraitChoice = {
  id: string
  labelRu: string
  summaryRu: string | null
  darkvision: number | null
  skillChoices: SkillChoice | null
  /** Permanent alt speeds granted by this fork (Simic Hybrid animal enhancement). */
  movement: RaceMovementSpec | null
}

/** SCAG half-elf versatility: exactly one heritage trait. */
export type LegacyTraitChoice = {
  id: string
  labelRu: string
  summaryRu: string | null
  speed: number | null
  weaponProficiencies: string[]
  /** When true, the race spell_choices list is required for this trait. */
  requiresSpellChoice: boolean
  /** SCAG tiefling: this choice replaces the race innate spell list, including an empty list. */
  replacesRacialSpells: boolean
  racialSpells: RaceRacialSpell[]
  /** When non-empty, these cards replace the race trait cards. */
  traitCards: RaceTraitCard[]
  movement: RaceMovementSpec | null
  /** Winged tiefling: fly only while heavy armor is not worn. */
  flyArmorGate: 'heavy' | null
}

export type RaceNamedChoice = {
  id: string
  labelRu: string
  summaryRu: string | null
  fromLevel: number
}

/** One alt speed: fixed ft or same as walking speed. */
export type RaceMovementValue = number | 'walk'

/**
 * Catalog **permanent** movement package (climb / swim / fly).
 * Omitted keys = none. Never use for temporary abilities (Radiant Soul, etc.) —
 * those belong in `activatedMovement`.
 */
export type RaceMovementSpec = {
  climb: RaceMovementValue | null
  swim: RaceMovementValue | null
  fly: RaceMovementValue | null
}

/** Resolved ft for sheet combat (null = no that speed). */
export type RaceMovementResolved = {
  climb: number | null
  swim: number | null
  fly: number | null
}

/** Temporary / activated movement (action → fly 1 min, etc.). Not sheet flySpeed. */
export type RaceSpellChoiceOption = {
  spellSlug: string
  nameRu: string
}

/** Player picks one innate cantrip (and sometimes casting ability) from catalog spell_choices. */
export type RaceSpellChoiceDef = {
  id: string
  labelRu: string
  pick: number
  castingAbilityChoices: AbilityKey[]
  castingAbilityFixed: AbilityKey | null
  options: RaceSpellChoiceOption[]
  /** e.g. wizard_cantrips — expanded at parse/UI time */
  optionsFrom: string | null
}

/** PB / fixed pools for activatable racial traits (Звёздный шаг, …). */
export type RaceRacialResourceDef = {
  id: string
  nameRu: string
  maxFrom: 'proficiency_bonus' | 'fixed' | 'constitution_modifier'
  maxFixed: number
  reset: 'short' | 'long'
}

export type RaceActivatedMovement = {
  id: string
  nameRu: string
  summaryRu: string
  mode: 'fly' | 'climb' | 'swim'
  /** Fixed ft or same as walking speed. */
  speed: RaceMovementValue
  fromLevel: number
  durationRu: string
  rechargeRu: string
}

/** Structured combat modifiers from race (Hare-Trigger, etc.). */
export type RaceCombatBonuses = {
  /** Add proficiency bonus to initiative. */
  initiative: 'proficiency_bonus' | null
}

export type RaceGrantDef = {
  slug: string
  labelRu: string
  parentSlug: string | null
  /** Same stats, different book (aarakocra MPMM vs EEPC, duergar SCAG vs MPMM). */
  versionFamily: string | null
  rulesVersion: string | null
  selectable: boolean
  speed: number
  /** Default / fixed size when there is no choice fork. */
  size: RaceSize
  /** When length > 1, player picks one size in the setup dialog. */
  sizeChoices: RaceSize[]
  darkvision: number
  abilityBonuses: Partial<Record<AbilityKey, number>>
  abilityBonusChoices: AbilityBonusChoice | null
  languages: string[]
  languagesChoose: number
  skillProficiencies: string[]
  skillChoices: SkillChoice | null
  toolProficiencies: string[]
  toolChoices: ToolChoice | null
  weaponProficiencies: string[]
  armorProficiencies: Array<'light' | 'medium' | 'heavy' | 'shields'>
  ancestryChoices: RaceAncestryOption[]
  featNoteRu: string | null
  /** Explicit feat grant at race setup (Custom Lineage / human variant). */
  featPick: boolean
  traitsText: string
  /** Named trait cards for abilities panel (optional catalog.data.trait_cards). */
  traitCards: RaceTraitCard[]
  naturalArmor: NaturalArmor | null
  naturalWeapons: RaceNaturalWeapon[]
  /** Permanent alt speeds only. */
  movement: RaceMovementSpec
  /** Temporary movement modes — never written to sheet fly/climb/swim. */
  activatedMovement: RaceActivatedMovement[]
  damageResistances: string[]
  /** Permanent damage immunities from catalog.data.damage_immunities. */
  damageImmunities: string[]
  /** Permanent condition immunities from catalog.data.condition_immunities. */
  conditionImmunities: string[]
  combatBonuses: RaceCombatBonuses
  /** ERLW marks / pale elf — structured check dice & advantage. */
  rollBonuses: RaceRollBonus[]
  racialSpells: RaceRacialSpell[]
  spellChoices: RaceSpellChoiceDef[]
  racialResources: RaceRacialResourceDef[]
  variableTraitChoices: VariableTraitChoice[]
  /** Second animal enhancement, offered from level 5 (Simic Hybrid). */
  variableTraitChoicesLevel5: VariableTraitChoice[]
  legacyTraitChoices: LegacyTraitChoice[]
  legacyTraitLabelRu: string | null
  legacyTraitHintRu: string | null
  legacyTraitRequiredRu: string | null
  revelationChoices: RaceNamedChoice[]
  seasonChoices: RaceNamedChoice[]
}

export type RaceGrantPicks = {
  /** Selected ASI mode id when `ability_bonus_choices` has modes/preset. */
  abilityBonusModeId: string | null
  /**
   * Ability keys in bucket order for the selected mode
   * (e.g. plus2_plus1 → [keyFor+2, keyFor+1]; plus1x3 → three +1 keys).
   */
  abilityBonusKeys: AbilityKey[]
  /** Chosen size when `sizeChoices` offers Medium/Small (etc.). */
  size: RaceSize | null
  /** Custom Lineage variable trait (darkvision vs skill). Simic Hybrid level 1. */
  variableTraitId: string | null
  /** Simic Hybrid second animal enhancement. Effects apply from level 5. */
  variableTraitLevel5Id: string | null
  /** Grappling appendages: claws or tentacles. Same attack either way. */
  appendageKind: 'claws' | 'tentacles' | null
  languages: string[]
  skills: string[]
  tools: string[]
  ancestryId: string | null
  /** Feat catalog id when race grants a feat (Custom Lineage). */
  featCatalogId: string | null
  /** spell_choices: choice id → spell_slug */
  spellChoiceIds: Record<string, string>
  /** spell_choices with multiple casting abilities: choice id → ability */
  spellChoiceAbility: Record<string, AbilityKey>
  /** One Int/Wis/Cha pick for innate spells that list casting_ability_choices. */
  castingAbility: AbilityKey | null
  /** SCAG half-elf: one heritage trait id. */
  legacyTraitId: string | null
  /** MPMM aasimar celestial revelation. */
  revelationId: string | null
  /** MPMM eladrin season. */
  seasonId: string | null
}

export type AppliedRaceGrant = {
  raceCatalogId: string
  slug: string
  parentSlug: string | null
  speed: number
  size: string
  darkvision: number
  abilityBonuses: Partial<Record<AbilityKey, number>>
  languages: string[]
  skills: string[]
  tools: string[]
  armorKeys: Array<'light' | 'medium' | 'heavy' | 'shields'>
  weaponNames: string[]
  traitsText: string
  traitCards: RaceTraitCard[]
  ancestryId: string | null
  featNoteRu: string | null
  naturalArmor: NaturalArmor | null
  naturalWeapons: RaceNaturalWeapon[]
  movement: RaceMovementResolved
  /** True when catalog fly is tied to walk (persists fly=walk trait after numeric resolve). */
  flyEqualsWalk?: boolean
  activatedMovement: RaceActivatedMovement[]
  damageResistances: string[]
  /** Permanent damage immunities from catalog.data.damage_immunities. */
  damageImmunities: string[]
  /** Permanent condition immunities from catalog.data.condition_immunities. */
  conditionImmunities: string[]
  combatBonuses: RaceCombatBonuses
  /** ERLW marks / pale elf — structured check dice & advantage. */
  rollBonuses: RaceRollBonus[]
  racialSpells: RaceRacialSpell[]
  racialResources: RaceRacialResourceDef[]
  /** B-08 / MPMM aasimar: chosen celestial revelation id. */
  revelationId?: string | null
  /** True when revelation is pre-filled but level < 3. */
  revelationDeferred?: boolean
  /** B-08 / MPMM eladrin season id. */
  seasonId?: string | null
  /** Chosen Int/Wis/Cha for MPMM innate spells. */
  castingAbility?: AbilityKey | null
  legacyTraitId?: string | null
}

const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const SIZE_VALUES: RaceSize[] = [
  'tiny',
  'small',
  'medium',
  'large',
  'huge',
  'gargantuan',
]
const ARMOR_KEYS = ['light', 'medium', 'heavy', 'shields'] as const

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function readStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const name = item.trim().replace(/\s+/g, ' ')
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out
}

function isAbilityKey(value: unknown): value is AbilityKey {
  return typeof value === 'string' && ABILITY_KEYS.includes(value as AbilityKey)
}

function readAbilityBonuses(raw: unknown): Partial<Record<AbilityKey, number>> {
  const obj = asRecord(raw)
  const result: Partial<Record<AbilityKey, number>> = {}
  for (const key of ABILITY_KEYS) {
    const n = readNumber(obj[key], NaN)
    if (Number.isFinite(n) && n !== 0) result[key] = Math.trunc(n)
  }
  return result
}

function readSize(value: unknown): RaceSize {
  return SIZE_VALUES.includes(value as RaceSize) ? (value as RaceSize) : 'medium'
}

function readMovementValue(raw: unknown): RaceMovementValue | null {
  if (raw === 'walk' || raw === 'WALK') return 'walk'
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.max(0, Math.floor(raw))
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw.trim())) {
    const n = Number(raw.trim())
    return n > 0 ? n : null
  }
  return null
}

function readMovementSpec(raw: unknown): RaceMovementSpec {
  const obj = asRecord(raw)
  return {
    climb: readMovementValue(obj.climb),
    swim: readMovementValue(obj.swim),
    fly: readMovementValue(obj.fly),
  }
}

function readActivatedMovement(raw: unknown): RaceActivatedMovement[] {
  if (!Array.isArray(raw)) return []
  const out: RaceActivatedMovement[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    const nameRu =
      typeof row.name_ru === 'string'
        ? row.name_ru.trim()
        : typeof row.nameRu === 'string'
          ? row.nameRu.trim()
          : ''
    const summaryRu =
      typeof row.summary_ru === 'string'
        ? row.summary_ru.trim()
        : typeof row.summaryRu === 'string'
          ? row.summaryRu.trim()
          : ''
    const modeRaw = typeof row.mode === 'string' ? row.mode.trim() : ''
    const mode =
      modeRaw === 'fly' || modeRaw === 'climb' || modeRaw === 'swim'
        ? modeRaw
        : null
    const speed = readMovementValue(row.speed)
    const fromLevel = Math.max(
      1,
      Math.floor(readNumber(row.from_level ?? row.fromLevel, 1)),
    )
    const durationRu =
      typeof row.duration_ru === 'string'
        ? row.duration_ru.trim()
        : typeof row.durationRu === 'string'
          ? row.durationRu.trim()
          : ''
    const rechargeRu =
      typeof row.recharge_ru === 'string'
        ? row.recharge_ru.trim()
        : typeof row.rechargeRu === 'string'
          ? row.rechargeRu.trim()
          : ''
    if (!id || !nameRu || !mode || speed == null || seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      nameRu,
      summaryRu,
      mode,
      speed,
      fromLevel,
      durationRu,
      rechargeRu,
    })
  }
  return out
}

function readCombatBonuses(raw: unknown): RaceCombatBonuses {
  const obj = asRecord(raw)
  const initiativeRaw = obj.initiative
  const initiative =
    initiativeRaw === 'proficiency_bonus' ||
    initiativeRaw === 'proficiencyBonus'
      ? 'proficiency_bonus'
      : null
  return { initiative }
}

/** Initiative from race combat_bonuses (e.g. Hare-Trigger = PB). */
export function initiativeBonusFromRaceGrant(input: {
  grant: Pick<AppliedRaceGrant, 'combatBonuses'> | null | undefined
  proficiencyBonus: number
}): number {
  if (input.grant?.combatBonuses?.initiative !== 'proficiency_bonus') return 0
  return Math.max(0, Math.floor(input.proficiencyBonus))
}

function readMovementResolved(raw: unknown): RaceMovementResolved {
  const obj = asRecord(raw)
  const readFt = (value: unknown): number | null => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
    return Math.max(0, Math.floor(value))
  }
  return {
    climb: readFt(obj.climb),
    swim: readFt(obj.swim),
    fly: readFt(obj.fly),
  }
}

/** Resolve catalog movement against walk speed (for apply). */
/** Catalog movement, plus the chosen variable trait when that fork grants a speed. */
export function raceMovementSpecForPicks(input: {
  def: Pick<
    RaceGrantDef,
    'slug' | 'movement' | 'variableTraitChoices' | 'variableTraitChoicesLevel5' | 'legacyTraitChoices'
  >
  picks: Pick<RaceGrantPicks, 'variableTraitId' | 'variableTraitLevel5Id'> & {
    legacyTraitId?: string | null
  }
  characterLevel?: number
}): RaceMovementSpec {
  const level = Math.max(1, Math.floor(input.characterLevel ?? 1))
  const forks =
    input.def.variableTraitChoicesLevel5.length > 0
      ? simicActiveChoices({
          def: input.def,
          picks: input.picks,
          characterLevel: level,
        })
      : [resolveVariableTraitChoice(input)].filter(
          (row): row is VariableTraitChoice => row != null,
        )
  let climb = input.def.movement.climb
  let swim = input.def.movement.swim
  let fly = input.def.movement.fly
  for (const fork of forks) {
    const extra = fork.movement
    if (!extra) continue
    climb = extra.climb ?? climb
    swim = extra.swim ?? swim
    fly = extra.fly ?? fly
  }
  const legacy = resolveLegacyTraitChoice({
    def: input.def,
    picks: { legacyTraitId: input.picks.legacyTraitId ?? null },
  })
  const legacyMove = legacy?.movement
  if (!legacyMove) return { climb, swim, fly }
  return {
    climb: legacyMove.climb ?? climb,
    swim: legacyMove.swim ?? swim,
    fly: legacyMove.fly ?? fly,
  }
}

export function raceTraitCardsForPicks(input: {
  def: Pick<RaceGrantDef, 'traitCards' | 'legacyTraitChoices'>
  picks: Pick<RaceGrantPicks, 'legacyTraitId'>
}): RaceTraitCard[] {
  const legacy = resolveLegacyTraitChoice(input)
  if (legacy && legacy.traitCards.length > 0) return legacy.traitCards
  return input.def.traitCards
}

export function raceFlyArmorGateForPicks(input: {
  def: Pick<RaceGrantDef, 'legacyTraitChoices'>
  picks: Pick<RaceGrantPicks, 'legacyTraitId'>
}): 'heavy' | null {
  return resolveLegacyTraitChoice(input)?.flyArmorGate ?? null
}

export function resolveRaceMovement(input: {
  walk: number
  movement: RaceMovementSpec
}): RaceMovementResolved {
  const resolve = (value: RaceMovementValue | null): number | null => {
    if (value == null) return null
    if (value === 'walk') return Math.max(0, Math.floor(input.walk))
    return value
  }
  return {
    climb: resolve(input.movement.climb),
    swim: resolve(input.movement.swim),
    fly: resolve(input.movement.fly),
  }
}

/** Catalog says racial fly tracks current walk (MPMM aarakocra/fairy/owlin, …). */
export function raceMovementFlyEqualsWalk(movement: RaceMovementSpec): boolean {
  return movement.fly === 'walk'
}

/** Subrace rows that are alternate book versions of the same race (not PHB subraces). */
export function raceBookVersionForkPicker(
  root: Pick<RaceGrantDef, 'versionFamily'> | null | undefined,
  forks: Array<Pick<RaceGrantDef, 'versionFamily'>>,
): boolean {
  const family = root?.versionFamily
  if (!family || forks.length === 0) return false
  return forks.every((row) => row.versionFamily === family)
}

export function raceRulesVersionLabelRu(rulesVersion: string | null | undefined): string {
  const key = (rulesVersion ?? '').trim().toLowerCase()
  if (key === 'mpmm') return 'MPMM'
  if (key === 'eepc') return 'EEPC / POA'
  if (key === 'scag') return 'SCAG'
  if (key === 'mtf') return 'MToF'
  return key ? key.toUpperCase() : ''
}

/**
 * Legacy sheets only stored a numeric fly snapshot. Infer fly=walk races when
 * permanent fly matches racial walk and the slug uses the medium/heavy armor gate.
 */
export function inferRacialFlyEqualsWalk(input: {
  slug: string | null | undefined
  raceWalkFt: number
  resolvedFlyFt: number | null | undefined
  movementSpec?: RaceMovementSpec | null
}): boolean {
  if (input.movementSpec && raceMovementFlyEqualsWalk(input.movementSpec)) return true
  if (input.movementSpec?.fly != null && input.movementSpec.fly !== 'walk') return false
  const fly = input.resolvedFlyFt
  if (fly == null || fly <= 0) return false
  const walk = Math.max(0, Math.floor(input.raceWalkFt))
  if (fly !== walk) return false
  const slug = (input.slug ?? '').trim()
  return slug === 'aarakocra' || slug === 'fairy' || slug === 'owlin'
}

export function formatRaceMovementHint(movement: RaceMovementResolved): string | null {
  const bits: string[] = []
  if (movement.climb != null) bits.push(`лаз. ${movement.climb}`)
  if (movement.swim != null) bits.push(`плав. ${movement.swim}`)
  if (movement.fly != null) bits.push(`полёт ${movement.fly}`)
  return bits.length > 0 ? bits.join(' · ') : null
}

export function movementSpecHasAny(movement: RaceMovementSpec): boolean {
  return movement.climb != null || movement.swim != null || movement.fly != null
}

function readSizeChoices(raw: unknown, fallback: RaceSize): RaceSize[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<RaceSize>()
  const out: RaceSize[] = []
  for (const item of raw) {
    if (!SIZE_VALUES.includes(item as RaceSize)) continue
    const size = item as RaceSize
    if (seen.has(size)) continue
    seen.add(size)
    out.push(size)
  }
  if (out.length <= 1) return out
  // Prefer medium then small for stable chip order when both present.
  const rank = (size: RaceSize) =>
    size === 'medium' ? 0 : size === 'small' ? 1 : SIZE_VALUES.indexOf(size) + 2
  out.sort((a, b) => rank(a) - rank(b))
  if (!out.includes(fallback)) {
    // keep fallback as default only; do not inject into choices
  }
  return out
}

/** Resolved size after picks (choice fork or fixed catalog size). */
export function resolveRaceSize(input: {
  def: Pick<RaceGrantDef, 'size' | 'sizeChoices'>
  picks: Pick<RaceGrantPicks, 'size'>
}): RaceSize {
  const choices = input.def.sizeChoices
  if (choices.length > 1) {
    if (input.picks.size && choices.includes(input.picks.size)) {
      return input.picks.size
    }
  }
  return input.def.size
}

function readAbilityBonusBuckets(raw: unknown): AbilityBonusBucket[] {
  if (!Array.isArray(raw)) return []
  const out: AbilityBonusBucket[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const amount = Math.trunc(readNumber(row.amount, 0))
    const count = Math.max(0, Math.floor(readNumber(row.count, 0)))
    if (!amount || count <= 0) continue
    out.push({ amount, count })
  }
  return out
}

function readAbilityBonusModes(raw: unknown): AbilityBonusMode[] {
  if (!Array.isArray(raw)) return []
  const out: AbilityBonusMode[] = []
  for (const item of raw) {
    const row = asRecord(item)
    if (typeof row.id !== 'string' || !row.id.trim()) continue
    const buckets = readAbilityBonusBuckets(row.buckets)
    if (buckets.length === 0) continue
    const labelRu =
      typeof row.label_ru === 'string'
        ? row.label_ru
        : typeof row.labelRu === 'string'
          ? row.labelRu
          : row.id
    out.push({ id: row.id.trim(), labelRu, buckets })
  }
  return out
}

function readAbilityBonusChoices(raw: unknown): AbilityBonusChoice | null {
  const obj = asRecord(raw)
  const exclude = Array.isArray(obj.exclude)
    ? obj.exclude.filter(isAbilityKey)
    : undefined

  let from: AbilityKey[] | 'any' = 'any'
  if (obj.from !== 'any' && obj.from != null) {
    if (!Array.isArray(obj.from)) return null
    const keys = obj.from.filter(isAbilityKey)
    if (keys.length === 0) return null
    from = keys
  }

  const modes = readAbilityBonusModes(obj.modes)
  const preset = obj.preset === 'tasha_flexible' ? 'tasha_flexible' : undefined
  if (preset || modes.length > 0) {
    return { from, exclude, preset, modes: modes.length > 0 ? modes : undefined }
  }

  const count = Math.max(0, Math.floor(readNumber(obj.count, 0)))
  if (count <= 0) return null
  const amount = Math.trunc(readNumber(obj.amount, 1)) || 1
  return { count, amount, from, exclude }
}

/** Resolve concrete modes (preset / explicit / legacy count+amount). */
export function resolveAbilityBonusModes(
  choice: AbilityBonusChoice | null,
): AbilityBonusMode[] {
  if (!choice) return []
  if (choice.preset === 'tasha_flexible') return TASHA_FLEXIBLE_ASI_MODES
  if (choice.modes && choice.modes.length > 0) return choice.modes
  const count = choice.count ?? 0
  const amount = choice.amount ?? 1
  if (count <= 0) return []
  return [
    {
      id: 'default',
      labelRu: `+${amount} к ${count} характеристикам`,
      buckets: [{ amount, count }],
    },
  ]
}

export function abilityBonusModeSlotCount(mode: AbilityBonusMode): number {
  return mode.buckets.reduce((sum, bucket) => sum + bucket.count, 0)
}

/** Expand buckets to a flat amount list matching `abilityBonusKeys` order. */
export function expandAbilityBonusAmounts(mode: AbilityBonusMode): number[] {
  const amounts: number[] = []
  for (const bucket of mode.buckets) {
    for (let i = 0; i < bucket.count; i += 1) amounts.push(bucket.amount)
  }
  return amounts
}

export function resolveSelectedAbilityBonusMode(input: {
  choice: AbilityBonusChoice | null
  modeId: string | null | undefined
}): AbilityBonusMode | null {
  const modes = resolveAbilityBonusModes(input.choice)
  if (modes.length === 0) return null
  if (modes.length === 1) return modes[0] ?? null
  if (!input.modeId) return null
  return modes.find((mode) => mode.id === input.modeId) ?? null
}

function readNamedChoices(raw: unknown): RaceNamedChoice[] {
  if (!Array.isArray(raw)) return []
  const out: RaceNamedChoice[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    if (!id || seen.has(id)) continue
    const labelRu =
      typeof row.label_ru === 'string'
        ? row.label_ru.trim()
        : typeof row.labelRu === 'string'
          ? row.labelRu.trim()
          : id
    const summaryRaw = row.summary_ru ?? row.summaryRu
    const summaryRu =
      typeof summaryRaw === 'string' && summaryRaw.trim() ? summaryRaw.trim() : null
    const fromRaw = row.from_level ?? row.fromLevel
    const fromLevel = Math.max(1, Math.floor(readNumber(fromRaw, 1)))
    seen.add(id)
    out.push({ id, labelRu, summaryRu, fromLevel })
  }
  return out
}

function readLegacyTraitChoices(raw: unknown): LegacyTraitChoice[] {
  if (!Array.isArray(raw)) return []
  const out: LegacyTraitChoice[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    if (!id || seen.has(id)) continue
    const labelRu =
      typeof row.label_ru === 'string'
        ? row.label_ru.trim()
        : typeof row.labelRu === 'string'
          ? row.labelRu.trim()
          : id
    const summaryRaw = row.summary_ru ?? row.summaryRu
    const speedRaw = row.speed
    const speed =
      typeof speedRaw === 'number' && Number.isFinite(speedRaw) && speedRaw > 0
        ? Math.floor(speedRaw)
        : null
    seen.add(id)
    out.push({
      id,
      labelRu,
      summaryRu:
        typeof summaryRaw === 'string' && summaryRaw.trim() ? summaryRaw.trim() : null,
      speed,
      weaponProficiencies: readStringList(
        row.weapon_proficiencies ?? row.weaponProficiencies,
      ),
      requiresSpellChoice: Boolean(
        row.requires_spell_choice ?? row.requiresSpellChoice,
      ),
      replacesRacialSpells: Array.isArray(row.racial_spells ?? row.racialSpells),
      racialSpells: readRacialSpells(row.racial_spells ?? row.racialSpells),
      traitCards: readRaceTraitCards(row.trait_cards ?? row.traitCards),
      movement:
        row.movement && typeof row.movement === 'object'
          ? readMovementSpec(row.movement)
          : null,
      flyArmorGate:
        row.fly_armor_gate === 'heavy' || row.flyArmorGate === 'heavy' ? 'heavy' : null,
    })
  }
  return out
}

function readOptionalRu(data: Record<string, unknown>, snake: string, camel: string): string | null {
  const raw = data[snake] ?? data[camel]
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null
}

function readVariableTraitChoices(raw: unknown): VariableTraitChoice[] {
  if (!Array.isArray(raw)) return []
  const out: VariableTraitChoice[] = []
  for (const item of raw) {
    const row = asRecord(item)
    if (typeof row.id !== 'string' || !row.id.trim()) continue
    const labelRu =
      typeof row.label_ru === 'string'
        ? row.label_ru
        : typeof row.labelRu === 'string'
          ? row.labelRu
          : row.id
    const dvRaw = row.darkvision
    const darkvision =
      typeof dvRaw === 'number' && Number.isFinite(dvRaw) && dvRaw > 0
        ? Math.floor(dvRaw)
        : null
    const skillChoices = readSkillChoice(row.skill_choices ?? row.skillChoices)
    const movementRaw = row.movement
    const movement =
      movementRaw && typeof movementRaw === 'object' ? readMovementSpec(movementRaw) : null
    const summaryRu =
      typeof row.summary_ru === 'string'
        ? row.summary_ru
        : typeof row.summaryRu === 'string'
          ? row.summaryRu
          : null
    out.push({
      id: row.id.trim(),
      labelRu,
      summaryRu,
      darkvision,
      skillChoices,
      movement: movement && movementSpecHasAny(movement) ? movement : null,
    })
  }
  return out
}

function readSkillChoice(raw: unknown): SkillChoice | null {
  const obj = asRecord(raw)
  const count = Math.max(0, Math.floor(readNumber(obj.count, 0)))
  if (count <= 0) return null
  if (obj.from === 'any') return { count, from: 'any' }
  if (!Array.isArray(obj.from)) return null
  const from = obj.from.filter((item): item is string => typeof item === 'string')
  if (from.length === 0) return null
  return { count, from }
}

function readToolChoice(raw: unknown): ToolChoice | null {
  const obj = asRecord(raw)
  const count = Math.max(0, Math.floor(readNumber(obj.count, 0)))
  if (count <= 0) return null
  if (!Array.isArray(obj.from)) return null
  const from = readStringList(obj.from)
  if (from.length === 0) return null
  return { count, from }
}

function readAncestries(raw: unknown): RaceAncestryOption[] {
  if (!Array.isArray(raw)) return []
  const out: RaceAncestryOption[] = []
  for (const item of raw) {
    const row = asRecord(item)
    if (typeof row.id !== 'string' || typeof row.label_ru !== 'string') continue
    out.push({
      id: row.id,
      labelRu: row.label_ru,
      damage: typeof row.damage === 'string' ? row.damage : '',
      breath: typeof row.breath === 'string' ? row.breath : '',
      grantsResistance: row.grants_resistance !== false && row.grantsResistance !== false,
    })
  }
  return out
}

function readArmor(raw: unknown): RaceGrantDef['armorProficiencies'] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is RaceGrantDef['armorProficiencies'][number] =>
      typeof item === 'string' &&
      (ARMOR_KEYS as readonly string[]).includes(item),
  )
}

function readNaturalWeapons(raw: unknown): RaceNaturalWeapon[] {
  if (!Array.isArray(raw)) return []
  const out: RaceNaturalWeapon[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    const nameRu =
      typeof row.name_ru === 'string'
        ? row.name_ru.trim()
        : typeof row.nameRu === 'string'
          ? row.nameRu.trim()
          : ''
    const damage = typeof row.damage === 'string' ? row.damage.trim() : ''
    if (!id || !nameRu || !damage) continue
    const abilityRaw = row.ability
    const ability =
      typeof abilityRaw === 'string' && ABILITY_KEYS.includes(abilityRaw as AbilityKey)
        ? (abilityRaw as AbilityKey)
        : 'str'
    const damageType =
      typeof row.damage_type === 'string'
        ? row.damage_type.trim()
        : typeof row.damageType === 'string'
          ? row.damageType.trim()
          : ''
    const notesRu =
      typeof row.notes_ru === 'string'
        ? row.notes_ru.trim()
        : typeof row.notesRu === 'string'
          ? row.notesRu.trim()
          : null
    out.push({
      id,
      nameRu,
      damage,
      damageType,
      ability,
      proficient: row.proficient !== false,
      notesRu: notesRu || null,
    })
  }
  return out
}

function readRaceSpellGrant(raw: unknown): RaceSpellGrant {
  if (raw === 'spell_list' || raw === 'spellList' || raw === 'mark_list') {
    return 'spell_list'
  }
  return 'innate'
}

function englishCantripToSlug(nameEn: string): string {
  return nameEn.trim().toLowerCase().replace(/\s+/g, '_')
}

/** Sorcerer cantrips from the bundled 2014 catalog (PHB + later sorcerer additions). */
const SORCERER_CANTRIPS: Array<{ spellSlug: string; nameRu: string }> = [
  { spellSlug: 'acid_splash', nameRu: 'Брызги кислоты' },
  { spellSlug: 'blade_ward', nameRu: 'Защита от оружия' },
  { spellSlug: 'booming_blade', nameRu: 'Громовой клинок' },
  { spellSlug: 'chill_touch', nameRu: 'Леденящее прикосновение' },
  { spellSlug: 'control_flames', nameRu: 'Власть над огнём' },
  { spellSlug: 'create_bonfire', nameRu: 'Сотворение костра' },
  { spellSlug: 'dancing_lights', nameRu: 'Пляшущие огоньки' },
  { spellSlug: 'fire_bolt', nameRu: 'Огненный снаряд' },
  { spellSlug: 'friends', nameRu: 'Дружба' },
  { spellSlug: 'frostbite', nameRu: 'Обморожение' },
  { spellSlug: 'green_flame_blade', nameRu: 'Клинок зелёного пламени' },
  { spellSlug: 'gust', nameRu: 'Шквал' },
  { spellSlug: 'infestation', nameRu: 'Нашествие' },
  { spellSlug: 'light', nameRu: 'Свет' },
  { spellSlug: 'lightning_lure', nameRu: 'Лассо молнии' },
  { spellSlug: 'mage_hand', nameRu: 'Волшебная рука' },
  { spellSlug: 'mending', nameRu: 'Починка' },
  { spellSlug: 'message', nameRu: 'Сообщение' },
  { spellSlug: 'mind_sliver', nameRu: 'Расщепление разума' },
  { spellSlug: 'minor_illusion', nameRu: 'Малая иллюзия' },
  { spellSlug: 'mold_earth', nameRu: 'Лепка земли' },
  { spellSlug: 'poison_spray', nameRu: 'Ядовитые брызги' },
  { spellSlug: 'prestidigitation', nameRu: 'Фокусы' },
  { spellSlug: 'ray_of_frost', nameRu: 'Луч холода' },
  { spellSlug: 'shape_water', nameRu: 'Формование воды' },
  { spellSlug: 'shocking_grasp', nameRu: 'Электрошок' },
  { spellSlug: 'sword_burst', nameRu: 'Вспышка мечей' },
  { spellSlug: 'thunderclap', nameRu: 'Раскат грома' },
  { spellSlug: 'true_strike', nameRu: 'Меткий удар' },
]

function expandSorcererCantripOptions(): RaceSpellChoiceOption[] {
  return SORCERER_CANTRIPS.map((row) => ({ ...row })).sort((a, b) =>
    a.nameRu.localeCompare(b.nameRu, 'ru'),
  )
}

function expandWizardCantripOptions(): RaceSpellChoiceOption[] {
  const out: RaceSpellChoiceOption[] = []
  const seen = new Set<string>()
  for (const nameEn of WIZARD_CANTRIP_NAMES) {
    const spellSlug = englishCantripToSlug(nameEn)
    if (!spellSlug || seen.has(spellSlug)) continue
    seen.add(spellSlug)
    out.push({
      spellSlug,
      nameRu: bonusCantripLabelRu(nameEn) ?? nameEn,
    })
  }
  out.sort((a, b) => a.nameRu.localeCompare(b.nameRu, 'ru'))
  return out
}

function readSpellChoiceOptions(raw: unknown): RaceSpellChoiceOption[] {
  if (!Array.isArray(raw)) return []
  const out: RaceSpellChoiceOption[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const slugRaw = row.spell_slug ?? row.spellSlug ?? row.slug
    const spellSlug =
      typeof slugRaw === 'string' && slugRaw.trim() ? slugRaw.trim() : ''
    const nameRu =
      typeof row.name_ru === 'string'
        ? row.name_ru.trim()
        : typeof row.nameRu === 'string'
          ? row.nameRu.trim()
          : ''
    if (!spellSlug || !nameRu || seen.has(spellSlug)) continue
    seen.add(spellSlug)
    out.push({ spellSlug, nameRu })
  }
  return out
}

function readSpellChoices(raw: unknown): RaceSpellChoiceDef[] {
  if (!Array.isArray(raw)) return []
  const out: RaceSpellChoiceDef[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    if (!id || seen.has(id)) continue
    const labelRu =
      typeof row.label_ru === 'string'
        ? row.label_ru.trim()
        : typeof row.labelRu === 'string'
          ? row.labelRu.trim()
          : id
    const pick = Math.max(1, Math.floor(readNumber(row.pick, 1)))
    const abilityFixedRaw = row.casting_ability ?? row.castingAbility
    const castingAbilityFixed = isAbilityKey(abilityFixedRaw) ? abilityFixedRaw : null
    const abilityChoicesRaw = row.casting_ability_choices ?? row.castingAbilityChoices
    let castingAbilityChoices: AbilityKey[] = []
    if (Array.isArray(abilityChoicesRaw)) {
      castingAbilityChoices = abilityChoicesRaw.filter(isAbilityKey)
    }
    const optionsFromRaw = row.options_from ?? row.optionsFrom
    const optionsFrom =
      typeof optionsFromRaw === 'string' && optionsFromRaw.trim()
        ? optionsFromRaw.trim()
        : null
    let options = readSpellChoiceOptions(row.options)
    if (options.length === 0 && optionsFrom === 'wizard_cantrips') {
      options = expandWizardCantripOptions()
    }
    if (options.length === 0 && optionsFrom === 'sorcerer_cantrips') {
      options = expandSorcererCantripOptions()
    }
    if (options.length === 0) continue
    seen.add(id)
    out.push({
      id,
      labelRu,
      pick,
      castingAbilityChoices,
      castingAbilityFixed,
      options,
      optionsFrom,
    })
  }
  return out
}

function readRacialResources(raw: unknown): RaceRacialResourceDef[] {
  if (!Array.isArray(raw)) return []
  const out: RaceRacialResourceDef[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    if (!id || seen.has(id)) continue
    const nameRu =
      typeof row.name_ru === 'string'
        ? row.name_ru.trim()
        : typeof row.nameRu === 'string'
          ? row.nameRu.trim()
          : id
    const maxFromRaw = row.max_from ?? row.maxFrom
    const maxFrom =
      maxFromRaw === 'proficiency_bonus' || maxFromRaw === 'proficiencyBonus'
        ? 'proficiency_bonus'
        : maxFromRaw === 'constitution_modifier' || maxFromRaw === 'constitutionModifier'
          ? 'constitution_modifier'
          : 'fixed'
    const maxFixed = Math.max(0, Math.floor(readNumber(row.max ?? row.max_fixed, 0)))
    const resetRaw = row.reset
    const reset = resetRaw === 'short' || resetRaw === 'short_rest' ? 'short' : 'long'
    seen.add(id)
    out.push({ id, nameRu, maxFrom, maxFixed, reset })
  }
  return out
}

function readRacialSpells(raw: unknown): RaceRacialSpell[] {
  if (!Array.isArray(raw)) return []
  const out: RaceRacialSpell[] = []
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
    const abilityChoicesRaw = row.casting_ability_choices ?? row.castingAbilityChoices
    const castingAbilityChoices = Array.isArray(abilityChoicesRaw)
      ? abilityChoicesRaw.filter(isAbilityKey)
      : []
    const usesRaw = row.uses ?? row.uses_max ?? row.cast_limit ?? row.free_casts
    let uses: RaceRacialSpell['uses'] = null
    if (usesRaw === 'unlimited' || usesRaw === 'at_will' || usesRaw === 'неограниченно') {
      uses = 'unlimited'
    } else if (usesRaw === 'proficiency_bonus' || usesRaw === 'pb' || usesRaw === 'ПБ') {
      uses = 'proficiency_bonus'
    } else if (typeof usesRaw === 'number' && Number.isFinite(usesRaw)) {
      uses = Math.max(0, Math.floor(usesRaw))
    }
    const resetRaw = row.uses_reset ?? row.usesReset ?? row.reset
    const usesReset = resetRaw === 'short' || resetRaw === 'short_rest' ? 'short' : 'long'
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
      castingAbilityChoices,
      notesRu: notesRu || null,
      unlockLevel,
      uses,
      usesReset,
      grant: readRaceSpellGrant(row.grant ?? row.grant_mode ?? row.grantMode),
    })
  }
  return out
}

/** True when character level is high enough for this racial spell entry. */
export function racialSpellUnlocked(
  spell: RaceRacialSpell,
  characterLevel: number,
): boolean {
  return Math.max(1, Math.floor(characterLevel)) >= spell.unlockLevel
}

/** Filter catalog racial spells for the current sheet state. */
export function selectActiveRacialSpells(input: {
  racialSpells: RaceRacialSpell[]
  characterLevel: number
  hasCasterClass: boolean
}): RaceRacialSpell[] {
  return input.racialSpells.filter((spell) => {
    if (!racialSpellUnlocked(spell, input.characterLevel)) return false
    return true
  })
}

function readNaturalArmor(raw: unknown): NaturalArmor | null {
  const obj = asRecord(raw)
  const base = Math.floor(readNumber(obj.base, NaN))
  if (!Number.isFinite(base)) return null
  const modRaw = obj.mod ?? obj.ability
  const mod =
    typeof modRaw === 'string' && ABILITY_KEYS.includes(modRaw as AbilityKey)
      ? (modRaw as AbilityKey)
      : null
  const modCapRaw = obj.mod_cap ?? obj.modCap
  const modCap =
    typeof modCapRaw === 'number' && Number.isFinite(modCapRaw)
      ? Math.floor(modCapRaw)
      : null
  const armoredBonusRaw = obj.armored_bonus ?? obj.armoredBonus
  const armoredBonus =
    typeof armoredBonusRaw === 'number' && Number.isFinite(armoredBonusRaw)
      ? Math.floor(armoredBonusRaw)
      : undefined
  const labelRu =
    typeof obj.label_ru === 'string'
      ? obj.label_ru
      : typeof obj.labelRu === 'string'
        ? obj.labelRu
        : 'Природная броня'
  const allowsShield =
    obj.allows_shield === false || obj.allowsShield === false ? false : true
  return {
    base,
    mod,
    modCap,
    allowsShield,
    armoredBonus,
    labelRu,
  }
}

export function catalogHasRaceGrantData(data: Record<string, unknown>): boolean {
  return (
    data.speed != null ||
    data.ability_bonuses != null ||
    data.traits_text != null ||
    data.languages != null
  )
}

export function isRaceSelectable(data: Record<string, unknown> | null | undefined): boolean {
  if (!data) return true
  if (data.selectable === false) return false
  return true
}

/** Combobox shows only root races; subraces are picked inside RaceSetupDialog. */
export function isRaceComboboxRoot(entry: {
  parent_id?: string | null
}): boolean {
  return entry.parent_id == null
}

export function raceSubraceRequired(
  data: Record<string, unknown> | null | undefined,
): boolean {
  if (!data) return false
  return data.subrace_required === true
}

export function raceGrantDefFromCatalog(input: {
  slug: string
  nameRu: string
  parentSlug?: string | null
  data: Record<string, unknown>
}): RaceGrantDef | null {
  if (!catalogHasRaceGrantData(input.data)) return null
  const data = input.data
  const parentFromData =
    typeof data.parent_slug === 'string'
      ? data.parent_slug
      : typeof data.parentSlug === 'string'
        ? data.parentSlug
        : null
  return {
    slug: input.slug,
    labelRu: input.nameRu,
    parentSlug: input.parentSlug ?? parentFromData,
    versionFamily:
      typeof data.version_family === 'string'
        ? data.version_family.trim() || null
        : typeof data.versionFamily === 'string'
          ? data.versionFamily.trim() || null
          : null,
    rulesVersion:
      typeof data.rules_version === 'string'
        ? data.rules_version.trim() || null
        : typeof data.rulesVersion === 'string'
          ? data.rulesVersion.trim() || null
          : null,
    selectable: isRaceSelectable(data),
    speed: Math.max(0, Math.floor(readNumber(data.speed, 30))),
    size: readSize(data.size),
    sizeChoices: readSizeChoices(
      data.size_choices ?? data.sizeChoices,
      readSize(data.size),
    ),
    darkvision: Math.max(0, Math.floor(readNumber(data.darkvision, 0))),
    abilityBonuses: readAbilityBonuses(data.ability_bonuses ?? data.abilityBonuses),
    abilityBonusChoices: readAbilityBonusChoices(
      data.ability_bonus_choices ?? data.abilityBonusChoices,
    ),
    languages: canonicalLanguageList(readStringList(data.languages)),
    languagesChoose: Math.max(0, Math.floor(readNumber(data.languages_choose, 0))),
    skillProficiencies: readStringList(
      data.skill_proficiencies ?? data.skillProficiencies,
    ),
    skillChoices: readSkillChoice(data.skill_choices ?? data.skillChoices),
    toolProficiencies: readStringList(
      data.tool_proficiencies ?? data.toolProficiencies,
    ),
    toolChoices: readToolChoice(data.tool_choices ?? data.toolChoices),
    weaponProficiencies: readStringList(
      data.weapon_proficiencies ?? data.weaponProficiencies,
    ),
    armorProficiencies: readArmor(data.armor_proficiencies ?? data.armorProficiencies),
    ancestryChoices: readAncestries(data.ancestry_choices ?? data.ancestryChoices),
    featNoteRu:
      typeof data.feat_note_ru === 'string'
        ? data.feat_note_ru
        : typeof data.featNoteRu === 'string'
          ? data.featNoteRu
          : null,
    featPick: Boolean(data.feat_pick ?? data.featPick),
    traitsText:
      typeof data.traits_text === 'string'
        ? data.traits_text.trim()
        : typeof data.traitsText === 'string'
          ? data.traitsText.trim()
          : '',
    traitCards: readRaceTraitCards(data.trait_cards ?? data.traitCards),
    naturalArmor: readNaturalArmor(data.natural_armor ?? data.naturalArmor),
    naturalWeapons: readNaturalWeapons(data.natural_weapons ?? data.naturalWeapons),
    movement: readMovementSpec(data.movement),
    activatedMovement: readActivatedMovement(
      data.activated_movement ?? data.activatedMovement,
    ),
    damageResistances: readStringList(
      data.damage_resistances ?? data.damageResistances,
    ),
    damageImmunities: readStringList(
      data.damage_immunities ?? data.damageImmunities,
    ),
    conditionImmunities: readStringList(
      data.condition_immunities ?? data.conditionImmunities,
    ),
    combatBonuses: readCombatBonuses(
      data.combat_bonuses ?? data.combatBonuses,
    ),
    rollBonuses: readRaceRollBonuses(data.roll_bonuses ?? data.rollBonuses),
    racialSpells: readRacialSpells(data.racial_spells ?? data.racialSpells),
    spellChoices: readSpellChoices(data.spell_choices ?? data.spellChoices),
    racialResources: readRacialResources(
      data.racial_resources ?? data.racialResources,
    ),
    variableTraitChoices: readVariableTraitChoices(
      data.variable_trait_choices ?? data.variableTraitChoices,
    ),
    variableTraitChoicesLevel5: readVariableTraitChoices(
      data.variable_trait_choices_level5 ?? data.variableTraitChoicesLevel5,
    ),
    legacyTraitChoices: readLegacyTraitChoices(
      data.legacy_trait_choices ?? data.legacyTraitChoices,
    ),
    legacyTraitLabelRu: readOptionalRu(data, 'legacy_trait_label_ru', 'legacyTraitLabelRu'),
    legacyTraitHintRu: readOptionalRu(data, 'legacy_trait_hint_ru', 'legacyTraitHintRu'),
    legacyTraitRequiredRu: readOptionalRu(
      data,
      'legacy_trait_required_ru',
      'legacyTraitRequiredRu',
    ),
    revelationChoices: readNamedChoices(
      data.revelation_choices ?? data.revelationChoices,
    ),
    seasonChoices: readNamedChoices(data.season_choices ?? data.seasonChoices),
  }
}

export function resolveRaceGrantDef(input: {
  raceName: string
  catalogSlug?: string | null
  catalogData?: Record<string, unknown> | null
  parentSlug?: string | null
  nameRu?: string | null
}): RaceGrantDef | null {
  const slug = (input.catalogSlug && input.catalogSlug.trim()) || ''
  const label =
    (input.nameRu && input.nameRu.trim()) ||
    input.raceName.trim() ||
    slug ||
    ''
  if (!slug || !input.catalogData) return null
  return raceGrantDefFromCatalog({
    slug,
    nameRu: label || slug,
    parentSlug: input.parentSlug,
    data: input.catalogData,
  })
}

export function emptyRacePicks(): RaceGrantPicks {
  return {
    abilityBonusModeId: null,
    abilityBonusKeys: [],
    size: null,
    variableTraitId: null,
    variableTraitLevel5Id: null,
    appendageKind: null,
    languages: [],
    skills: [],
    tools: [],
    ancestryId: null,
    featCatalogId: null,
    spellChoiceIds: {},
    spellChoiceAbility: {},
    castingAbility: null,
    legacyTraitId: null,
    revelationId: null,
    seasonId: null,
  }
}

export function readRaceGrantPicks(raw: unknown): RaceGrantPicks {
  if (!raw || typeof raw !== 'object') return emptyRacePicks()
  const row = raw as Partial<RaceGrantPicks>
  const base = emptyRacePicks()
  const spellChoiceIds: Record<string, string> = {}
  if (row.spellChoiceIds && typeof row.spellChoiceIds === 'object') {
    for (const [key, value] of Object.entries(row.spellChoiceIds)) {
      if (typeof value === 'string' && value.trim()) {
        spellChoiceIds[key] = value.trim()
      }
    }
  }
  const spellChoiceAbility: Partial<Record<string, AbilityKey>> = {}
  if (row.spellChoiceAbility && typeof row.spellChoiceAbility === 'object') {
    for (const [key, value] of Object.entries(row.spellChoiceAbility)) {
      if (isAbilityKey(value)) spellChoiceAbility[key] = value
    }
  }
  return {
    abilityBonusModeId:
      typeof row.abilityBonusModeId === 'string'
        ? row.abilityBonusModeId
        : base.abilityBonusModeId,
    abilityBonusKeys: Array.isArray(row.abilityBonusKeys)
      ? row.abilityBonusKeys.filter(isAbilityKey)
      : base.abilityBonusKeys,
    size:
      row.size === 'tiny' ||
      row.size === 'small' ||
      row.size === 'medium' ||
      row.size === 'large' ||
      row.size === 'huge' ||
      row.size === 'gargantuan'
        ? row.size
        : base.size,
    variableTraitId:
      typeof row.variableTraitId === 'string' ? row.variableTraitId : base.variableTraitId,
    variableTraitLevel5Id:
      typeof row.variableTraitLevel5Id === 'string'
        ? row.variableTraitLevel5Id
        : base.variableTraitLevel5Id,
    appendageKind:
      row.appendageKind === 'claws' || row.appendageKind === 'tentacles'
        ? row.appendageKind
        : base.appendageKind,
    languages: Array.isArray(row.languages)
      ? row.languages.filter((v): v is string => typeof v === 'string')
      : base.languages,
    skills: Array.isArray(row.skills)
      ? row.skills.filter((v): v is string => typeof v === 'string')
      : base.skills,
    tools: Array.isArray(row.tools)
      ? row.tools.filter((v): v is string => typeof v === 'string')
      : base.tools,
    ancestryId: typeof row.ancestryId === 'string' ? row.ancestryId : base.ancestryId,
    featCatalogId:
      typeof row.featCatalogId === 'string' ? row.featCatalogId : base.featCatalogId,
    spellChoiceIds,
    spellChoiceAbility: spellChoiceAbility as Record<string, AbilityKey>,
    castingAbility: isAbilityKey(row.castingAbility) ? row.castingAbility : null,
    legacyTraitId:
      typeof row.legacyTraitId === 'string' ? row.legacyTraitId : base.legacyTraitId,
    revelationId:
      typeof row.revelationId === 'string' ? row.revelationId : base.revelationId,
    seasonId: typeof row.seasonId === 'string' ? row.seasonId : base.seasonId,
  }
}

export function resolveVariableTraitChoice(input: {
  def: Pick<RaceGrantDef, 'variableTraitChoices'>
  picks: Pick<RaceGrantPicks, 'variableTraitId'>
}): VariableTraitChoice | null {
  if (input.def.variableTraitChoices.length === 0) return null
  const id = input.picks.variableTraitId
  if (!id) return null
  return input.def.variableTraitChoices.find((row) => row.id === id) ?? null
}

/** Effective skill choice after variable-trait fork (Custom Lineage). */
export function effectiveRaceSkillChoices(
  def: RaceGrantDef,
  picks: Pick<RaceGrantPicks, 'variableTraitId'>,
): SkillChoice | null {
  const fork = resolveVariableTraitChoice({ def, picks })
  if (fork) return fork.skillChoices
  return def.skillChoices
}

export function resolveRaceDarkvision(input: {
  def: RaceGrantDef
  picks: Pick<RaceGrantPicks, 'variableTraitId'>
}): number {
  const fork = resolveVariableTraitChoice(input)
  if (fork?.darkvision != null) return fork.darkvision
  return input.def.darkvision
}

export function resolveLegacyTraitChoice(input: {
  def: Pick<RaceGrantDef, 'legacyTraitChoices'>
  picks: Pick<RaceGrantPicks, 'legacyTraitId'>
}): LegacyTraitChoice | null {
  if (input.def.legacyTraitChoices.length === 0) return null
  const id = input.picks.legacyTraitId
  if (!id) return null
  return input.def.legacyTraitChoices.find((row) => row.id === id) ?? null
}

export function resolveRaceSpeed(input: {
  def: Pick<RaceGrantDef, 'speed' | 'legacyTraitChoices'>
  picks: Pick<RaceGrantPicks, 'legacyTraitId'>
}): number {
  const trait = resolveLegacyTraitChoice(input)
  if (trait?.speed != null) return trait.speed
  return input.def.speed
}

export function raceWeaponProficiencies(input: {
  def: Pick<RaceGrantDef, 'weaponProficiencies' | 'legacyTraitChoices'>
  picks: Pick<RaceGrantPicks, 'legacyTraitId'>
}): string[] {
  const trait = resolveLegacyTraitChoice(input)
  const extra = trait?.weaponProficiencies ?? []
  return [...input.def.weaponProficiencies, ...extra]
}

export function raceSpellChoicesForPicks(
  def: Pick<RaceGrantDef, 'spellChoices' | 'legacyTraitChoices'>,
  picks: Pick<RaceGrantPicks, 'legacyTraitId'>,
): RaceSpellChoiceDef[] {
  if (def.legacyTraitChoices.length === 0) return def.spellChoices
  const trait = resolveLegacyTraitChoice({ def, picks })
  if (!trait?.requiresSpellChoice) return []
  return def.spellChoices
}

export function innateCastingAbilityChoices(
  def: Pick<RaceGrantDef, 'racialSpells' | 'spellChoices'>,
): AbilityKey[] {
  const keys: AbilityKey[] = []
  const add = (key: AbilityKey) => {
    if (!keys.includes(key)) keys.push(key)
  }
  for (const spell of def.racialSpells) {
    if (spell.castingAbility) continue
    for (const key of spell.castingAbilityChoices) add(key)
  }
  return keys
}

export function chosenRaceCastingAbility(
  picks: Pick<RaceGrantPicks, 'castingAbility' | 'spellChoiceAbility'>,
): AbilityKey | null {
  if (picks.castingAbility) return picks.castingAbility
  for (const key of Object.values(picks.spellChoiceAbility ?? {})) {
    if (isAbilityKey(key)) return key
  }
  return null
}

export function applyChosenCastingAbility(
  spells: RaceRacialSpell[],
  ability: AbilityKey | null,
): RaceRacialSpell[] {
  return spells.map((spell) => {
    if (spell.castingAbility) return spell
    const choices = spell.castingAbilityChoices ?? []
    if (ability && choices.includes(ability)) {
      return { ...spell, castingAbility: ability }
    }
    if (choices.length === 1) {
      return { ...spell, castingAbility: choices[0] ?? null }
    }
    return spell
  })
}

export function revelationChoiceRequired(
  def: Pick<RaceGrantDef, 'revelationChoices'>,
  characterLevel: number,
): boolean {
  if (def.revelationChoices.length === 0) return false
  const minLevel = Math.min(...def.revelationChoices.map((row) => row.fromLevel))
  return characterLevel >= minLevel
}

export function castingAbilityForSpellChoice(
  choice: RaceSpellChoiceDef,
  picks: Pick<RaceGrantPicks, 'spellChoiceAbility'>,
): AbilityKey | null {
  if (choice.castingAbilityFixed) return choice.castingAbilityFixed
  const picked = picks.spellChoiceAbility[choice.id]
  if (picked && choice.castingAbilityChoices.includes(picked)) return picked
  if (choice.castingAbilityChoices.length === 1) {
    return choice.castingAbilityChoices[0] ?? null
  }
  return null
}

/** Merge fixed racial_spells with spell_choices picks (innate cantrips). */
export function resolveRaceSpellChoicesToRacialSpells(input: {
  def: Pick<RaceGrantDef, 'spellChoices'>
  picks: Pick<RaceGrantPicks, 'spellChoiceIds' | 'spellChoiceAbility'>
}): RaceRacialSpell[] {
  const out: RaceRacialSpell[] = []
  for (const choice of input.def.spellChoices) {
    const spellSlug = input.picks.spellChoiceIds[choice.id]?.trim()
    if (!spellSlug) continue
    const option = choice.options.find((row) => row.spellSlug === spellSlug)
    const nameRu = option?.nameRu ?? spellSlug
    const castingAbility = castingAbilityForSpellChoice(choice, input.picks)
    out.push({
      id: choice.id,
      spellSlug,
      nameRu,
      level: 0,
      castingAbility,
      castingAbilityChoices: choice.castingAbilityChoices,
      notesRu: choice.labelRu,
      unlockLevel: 1,
      uses: null,
      usesReset: 'long',
      grant: 'innate',
    })
  }
  return out
}

/** Fixed ability, a single allowed choice, or the one ability already picked. */
export function racialSpellCastingAbility(
  spell: Pick<RaceRacialSpell, 'castingAbility' | 'castingAbilityChoices'>,
  picks?: Pick<RaceGrantPicks, 'spellChoiceAbility' | 'castingAbility'> | null,
): AbilityKey | null {
  if (spell.castingAbility) return spell.castingAbility
  const choices = spell.castingAbilityChoices ?? []
  if (choices.length === 1) return choices[0] ?? null
  if (!picks || choices.length === 0) return null
  if (picks.castingAbility && choices.includes(picks.castingAbility)) {
    return picks.castingAbility
  }
  const picked = Object.values(picks.spellChoiceAbility ?? {}).filter((key) =>
    choices.includes(key),
  )
  const unique = [...new Set(picked)]
  return unique.length === 1 ? unique[0]! : null
}

export function resolveRacialSpellsForGrant(input: {
  def: RaceGrantDef
  picks: RaceGrantPicks
}): RaceRacialSpell[] {
  const ability = chosenRaceCastingAbility(input.picks)
  const legacy = resolveLegacyTraitChoice(input)
  const baseSpells =
    legacy?.replacesRacialSpells ? legacy.racialSpells : input.def.racialSpells
  const innate = applyChosenCastingAbility(baseSpells, ability)
  const choiceDef = {
    ...input.def,
    spellChoices: raceSpellChoicesForPicks(input.def, input.picks),
  }
  const chosen = resolveRaceSpellChoicesToRacialSpells({
    def: choiceDef,
    picks: input.picks,
  })
  return [...innate, ...chosen].map((spell) => ({
    ...spell,
    castingAbility: racialSpellCastingAbility(spell, input.picks),
  }))
}

export function listMissingRaceSpellChoiceLabels(input: {
  def: RaceGrantDef
  picks: Pick<RaceGrantPicks, 'spellChoiceIds' | 'spellChoiceAbility'>
}): string[] {
  const missing: string[] = []
  for (const choice of input.def.spellChoices) {
    const slug = input.picks.spellChoiceIds[choice.id]?.trim()
    if (!slug) {
      missing.push(choice.labelRu)
      continue
    }
    if (
      !choice.options.some((row) => row.spellSlug === slug)
    ) {
      missing.push(choice.labelRu)
      continue
    }
    if (choice.castingAbilityChoices.length > 1 && !castingAbilityForSpellChoice(choice, input.picks)) {
      missing.push(choice.labelRu)
    }
  }
  return missing
}

export function raceGrantNeedsSetupDialog(def: RaceGrantDef): boolean {
  if (def.sizeChoices.length > 1) return true
  if (def.variableTraitChoices.length > 0) return true
  if (resolveAbilityBonusModes(def.abilityBonusChoices).length > 0) return true
  if (def.languagesChoose > 0) return true
  if ((def.skillChoices?.count ?? 0) > 0) return true
  if ((def.toolChoices?.count ?? 0) > 0) return true
  if (def.ancestryChoices.length > 0) return true
  if (def.spellChoices.length > 0) return true
  if (innateCastingAbilityChoices(def).length > 1) return true
  if (def.legacyTraitChoices.length > 0) return true
  if (def.revelationChoices.length > 0) return true
  if (def.seasonChoices.length > 0) return true
  if (def.featPick || def.slug === 'custom_lineage' || def.slug === 'human_variant') {
    return true
  }
  // Still open once so user confirms traits/ASI even without picks.
  return true
}

export function abilityKeysForBonusChoice(choice: AbilityBonusChoice): AbilityKey[] {
  const exclude = new Set(choice.exclude ?? [])
  const pool =
    choice.from === 'any'
      ? ABILITY_KEYS
      : choice.from
  return pool.filter((key) => !exclude.has(key))
}

export function validateRaceGrantPicks(input: {
  def: RaceGrantDef
  picks: RaceGrantPicks
  /**
   * When false, feat_pick races may omit featCatalogId (create-pipeline defers
   * the pick to the dedicated «Черта» step).
   */
  requireFeat?: boolean
  /** Total character level. Revelation is required from its from_level. */
  characterLevel?: number
}): string | null {
  const { def, picks } = input
  const requireFeat = input.requireFeat !== false
  const characterLevel = Math.max(1, Math.floor(input.characterLevel ?? 1))
  const asi = def.abilityBonusChoices
  const modes = resolveAbilityBonusModes(asi)
  if (modes.length > 0) {
    const mode = resolveSelectedAbilityBonusMode({
      choice: asi,
      modeId: picks.abilityBonusModeId,
    })
    if (!mode) {
      return modes.length > 1 ? 'Выбери вариант увеличения характеристик' : 'Нет режима увеличения характеристик'
    }
    const need = abilityBonusModeSlotCount(mode)
    if (picks.abilityBonusKeys.length !== need) {
      return `Выбери характеристики: ${need}`
    }
    const allowed = new Set(abilityKeysForBonusChoice(asi!))
    if (picks.abilityBonusKeys.some((key) => !allowed.has(key))) {
      return 'Характеристика вне списка расы'
    }
    if (new Set(picks.abilityBonusKeys).size !== picks.abilityBonusKeys.length) {
      return 'Нельзя выбрать одну характеристику дважды'
    }
  } else if (picks.abilityBonusKeys.length > 0 || picks.abilityBonusModeId) {
    return 'Лишние бонусы характеристик'
  }

  if (picks.languages.length !== def.languagesChoose) {
    return `Выбери языки: ${def.languagesChoose}`
  }

  if (def.variableTraitChoices.length > 0) {
    if (!picks.variableTraitId) return 'Выбери переменную черту'
    const level1Ok = def.variableTraitChoices.some((row) => row.id === picks.variableTraitId)
    const legacySimic =
      def.variableTraitChoicesLevel5.length > 0 &&
      def.variableTraitChoicesLevel5.some((row) => row.id === picks.variableTraitId)
    if (!level1Ok && !legacySimic) {
      return 'Неизвестная переменная черта'
    }
  } else if (picks.variableTraitId) {
    return 'Лишний выбор переменной черты'
  }

  if (def.variableTraitChoicesLevel5.length > 0) {
    const level5Id = picks.variableTraitLevel5Id
    if (simicLevel5Required(def, characterLevel) && !level5Id) {
      return 'Выбери животное усиление 5 уровня'
    }
    if (level5Id) {
      if (!def.variableTraitChoicesLevel5.some((row) => row.id === level5Id)) {
        return 'Неизвестное животное усиление 5 уровня'
      }
      if (level5Id === picks.variableTraitId) {
        return 'Второе усиление должно отличаться от первого'
      }
    }
    const grappling =
      picks.variableTraitId === GRAPPLING_APPENDAGES_ID ||
      (characterLevel >= 5 && level5Id === GRAPPLING_APPENDAGES_ID)
    if (grappling && picks.appendageKind !== 'claws' && picks.appendageKind !== 'tentacles') {
      return 'Выбери клешни или щупальца'
    }
  } else if (picks.variableTraitLevel5Id || picks.appendageKind) {
    return 'Лишний выбор животного усиления'
  }

  const skillChoice = effectiveRaceSkillChoices(def, picks)
  const skillNeed = skillChoice?.count ?? 0
  if (picks.skills.length !== skillNeed) {
    return `Выбери навыки: ${skillNeed}`
  }
  if (skillChoice && skillChoice.from !== 'any') {
    const allowed = new Set(skillChoice.from)
    if (picks.skills.some((key) => !allowed.has(key))) {
      return 'Навык вне списка расы'
    }
  }

  const toolNeed = def.toolChoices?.count ?? 0
  if (picks.tools.length !== toolNeed) {
    return `Выбери инструменты: ${toolNeed}`
  }
  if (def.toolChoices) {
    const allowed = new Set(def.toolChoices.from.map((item) => item.toLowerCase()))
    if (picks.tools.some((name) => !allowed.has(name.trim().toLowerCase()))) {
      return 'Инструмент вне списка расы'
    }
  }

  if (def.sizeChoices.length > 1) {
    if (!picks.size) return 'Выбери размер'
    if (!def.sizeChoices.includes(picks.size)) {
      return 'Размер вне списка расы'
    }
  } else if (picks.size && picks.size !== def.size) {
    return 'Лишний выбор размера'
  }

  if (def.ancestryChoices.length > 0) {
    if (!picks.ancestryId) return 'Выбери драконье происхождение'
    if (!def.ancestryChoices.some((row) => row.id === picks.ancestryId)) {
      return 'Неизвестное происхождение'
    }
  }

  const needsFeat =
    def.featPick || def.slug === 'custom_lineage' || def.slug === 'human_variant'
  if (requireFeat && needsFeat && !picks.featCatalogId) {
    return 'Выбери черту'
  }
  if (!needsFeat && picks.featCatalogId) {
    return 'Лишний выбор черты'
  }

  if (def.legacyTraitChoices.length > 0) {
    if (!picks.legacyTraitId) {
      return def.legacyTraitRequiredRu || 'Выбери одну черту происхождения'
    }
    if (!def.legacyTraitChoices.some((row) => row.id === picks.legacyTraitId)) {
      return 'Неизвестная черта происхождения'
    }
  } else if (picks.legacyTraitId) {
    return 'Лишний выбор черты происхождения'
  }

  const spellChoices = raceSpellChoicesForPicks(def, picks)
  for (const choice of spellChoices) {
    const slug = picks.spellChoiceIds[choice.id]?.trim()
    if (!slug) {
      return `Выбери: ${choice.labelRu}`
    }
    if (!choice.options.some((row) => row.spellSlug === slug)) {
      return `Заклинание вне списка: ${choice.labelRu}`
    }
    if (choice.castingAbilityChoices.length > 1) {
      const ability = castingAbilityForSpellChoice(choice, picks)
      if (!ability) {
        return `Выбери базовую характеристику: ${choice.labelRu}`
      }
    }
  }
  const spellChoiceKeys = Object.keys(picks.spellChoiceIds).filter(
    (key) => picks.spellChoiceIds[key]?.trim(),
  )
  if (spellChoiceKeys.length > 0 && spellChoices.length === 0) {
    return 'Лишний выбор расового заклинания'
  }
  for (const key of spellChoiceKeys) {
    if (!spellChoices.some((row) => row.id === key)) {
      return 'Лишний выбор расового заклинания'
    }
  }

  const innateChoices = innateCastingAbilityChoices(def)
  if (innateChoices.length > 1) {
    const ability = chosenRaceCastingAbility(picks)
    if (!ability || !innateChoices.includes(ability)) {
      return 'Выбери характеристику заклинаний: Интеллект, Мудрость или Харизма'
    }
  } else if (picks.castingAbility && innateChoices.length === 0) {
    const spellChoiceNeedsAbility = spellChoices.some(
      (choice) => choice.castingAbilityChoices.length > 1,
    )
    if (!spellChoiceNeedsAbility) return 'Лишний выбор характеристики заклинаний'
  }

  if (def.seasonChoices.length > 0) {
    if (!picks.seasonId) return 'Выбери сезон'
    if (!def.seasonChoices.some((row) => row.id === picks.seasonId)) {
      return 'Неизвестный сезон'
    }
  } else if (picks.seasonId) {
    return 'Лишний выбор сезона'
  }

  if (revelationChoiceRequired(def, characterLevel)) {
    if (!picks.revelationId) return 'Выбери небесное откровение'
    if (!def.revelationChoices.some((row) => row.id === picks.revelationId)) {
      return 'Неизвестное небесное откровение'
    }
  } else if (
    picks.revelationId &&
    !def.revelationChoices.some((row) => row.id === picks.revelationId)
  ) {
    return 'Неизвестное небесное откровение'
  }

  return null
}

export function mergeAbilityBonuses(
  fixed: Partial<Record<AbilityKey, number>>,
  choice: AbilityBonusChoice | null,
  picks: AbilityKey[],
  modeId?: string | null,
): Partial<Record<AbilityKey, number>> {
  const result: Partial<Record<AbilityKey, number>> = { ...fixed }
  const mode = resolveSelectedAbilityBonusMode({ choice, modeId: modeId ?? null })
  if (!mode) return result
  const amounts = expandAbilityBonusAmounts(mode)
  for (let i = 0; i < picks.length; i += 1) {
    const key = picks[i]
    const amount = amounts[i]
    if (!key || !amount) continue
    result[key] = (result[key] ?? 0) + amount
  }
  return result
}

export function buildTraitsWithPicks(input: {
  def: RaceGrantDef
  picks: RaceGrantPicks
  characterLevel?: number
}): string {
  const legacy = resolveLegacyTraitChoice(input)
  const baseText = legacy
    ? input.def.traitsText
        .replace(/Вместо универсальности навыков выбери одну черту:[^.]*\./, '')
        .replace(/\s+/g, ' ')
        .trim()
    : input.def.traitsText
  const parts = [baseText]
  if (input.def.sizeChoices.length > 1) {
    const size = resolveRaceSize(input)
    parts.push(`Размер: ${RACE_SIZE_LABELS[size]}.`)
  }
  if (input.picks.ancestryId) {
    const ancestry = input.def.ancestryChoices.find(
      (row) => row.id === input.picks.ancestryId,
    )
    if (ancestry) {
      parts.push(
        `Происхождение: ${ancestry.labelRu} — сопротивление (${ancestry.damage}), дыхание ${ancestry.breath}.`,
      )
    }
  }
  if (legacy) {
    parts.push(
      legacy.summaryRu
        ? `${legacy.labelRu}: ${legacy.summaryRu}`
        : `Черта происхождения: ${legacy.labelRu}.`,
    )
  }
  const ability = chosenRaceCastingAbility(input.picks)
  if (ability && innateCastingAbilityChoices(input.def).length > 1) {
    const label =
      ability === 'int' ? 'Интеллект' : ability === 'wis' ? 'Мудрость' : 'Харизма'
    parts.push(`Характеристика заклинаний: ${label}.`)
  }
  if (input.picks.seasonId) {
    const season = input.def.seasonChoices.find((row) => row.id === input.picks.seasonId)
    if (season) parts.push(`Сезон: ${season.labelRu}.`)
  }
  if (input.picks.revelationId) {
    const revelation = input.def.revelationChoices.find(
      (row) => row.id === input.picks.revelationId,
    )
    if (revelation) {
      parts.push(
        revelation.summaryRu
          ? `Небесное откровение: ${revelation.labelRu}. ${revelation.summaryRu}`
          : `Небесное откровение: ${revelation.labelRu}.`,
      )
    }
  }
  parts.push(
    ...simicTraitLines({
      def: input.def,
      picks: input.picks,
      characterLevel: Math.max(1, Math.floor(input.characterLevel ?? 1)),
    }),
  )
  if (input.def.featNoteRu) {
    parts.push(input.def.featNoteRu)
  }
  const weapons = raceWeaponProficiencies(input)
  if (weapons.length > 0) {
    parts.push(`Оружие: ${weapons.join(', ')}.`)
  }
  return parts.filter(Boolean).join(' ')
}

export function formatRaceGrantSummary(input: {
  def: RaceGrantDef
  picks: RaceGrantPicks
  bonuses: Partial<Record<AbilityKey, number>>
}): string {
  const langs = [...input.def.languages, ...input.picks.languages].join(', ') || '—'
  const asi = Object.entries(input.bonuses)
    .map(([key, value]) => `${key.toUpperCase()} ${value! > 0 ? '+' : ''}${value}`)
    .join(', ')
  const naturalWeapons =
    input.def.naturalWeapons.length > 0
      ? `атаки: ${input.def.naturalWeapons.map((row) => row.nameRu).join(', ')}`
      : null
  const resolvedSpells = resolveRacialSpellsForGrant(input)
  const racialSpells =
    resolvedSpells.length > 0
      ? `закл.: ${resolvedSpells.map((row) => row.nameRu).join(', ')}`
      : null
  const size = resolveRaceSize(input)
  const movementHint = formatRaceMovementHint(
    resolveRaceMovement({
      walk: input.def.speed,
      movement: raceMovementSpecForPicks({
        def: input.def,
        picks: input.picks,
      }),
    }),
  )
  const bits = [
    `скорость ${input.def.speed}`,
    movementHint,
    `размер ${RACE_SIZE_LABELS[size]}`,
    `ТЗ ${input.def.darkvision || 'нет'}`,
    `языки: ${langs}`,
    asi ? `Увеличение характеристик: ${asi}` : null,
    naturalWeapons,
    racialSpells,
  ]
  return bits.filter(Boolean).join(' · ')
}

export function readAppliedRaceGrant(raw: unknown): AppliedRaceGrant | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  if (typeof row.raceCatalogId !== 'string' || typeof row.slug !== 'string') return null
  const abilityBonuses = readAbilityBonuses(row.abilityBonuses)
  return {
    raceCatalogId: row.raceCatalogId,
    slug: row.slug,
    parentSlug: typeof row.parentSlug === 'string' ? row.parentSlug : null,
    speed: Math.max(0, Math.floor(readNumber(row.speed, 30))),
    size: typeof row.size === 'string' ? row.size : 'medium',
    darkvision: Math.max(0, Math.floor(readNumber(row.darkvision, 0))),
    abilityBonuses,
    languages: canonicalLanguageList(readStringList(row.languages)),
    skills: readStringList(row.skills),
    tools: readStringList(row.tools),
    armorKeys: readArmor(row.armorKeys),
    weaponNames: readStringList(row.weaponNames),
    traitsText: typeof row.traitsText === 'string' ? row.traitsText : '',
    traitCards: readRaceTraitCards(row.traitCards ?? row.trait_cards),
    ancestryId: typeof row.ancestryId === 'string' ? row.ancestryId : null,
    featNoteRu: typeof row.featNoteRu === 'string' ? row.featNoteRu : null,
    naturalArmor: readNaturalArmor(row.naturalArmor ?? row.natural_armor),
    naturalWeapons: readNaturalWeapons(row.naturalWeapons ?? row.natural_weapons),
    movement: readMovementResolved(row.movement),
    activatedMovement: readActivatedMovement(
      row.activatedMovement ?? row.activated_movement,
    ),
    damageResistances: readStringList(
      row.damageResistances ?? row.damage_resistances,
    ),
    damageImmunities: readStringList(
      row.damageImmunities ?? row.damage_immunities,
    ),
    conditionImmunities: readStringList(
      row.conditionImmunities ?? row.condition_immunities,
    ),
    combatBonuses: readCombatBonuses(row.combatBonuses ?? row.combat_bonuses),
    rollBonuses: readRaceRollBonuses(row.rollBonuses ?? row.roll_bonuses),
    racialSpells: readRacialSpells(row.racialSpells ?? row.racial_spells),
    racialResources: readRacialResources(
      row.racialResources ?? row.racial_resources,
    ),
    revelationId:
      typeof row.revelationId === 'string'
        ? row.revelationId
        : typeof row.revelation_id === 'string'
          ? row.revelation_id
          : null,
    revelationDeferred: Boolean(row.revelationDeferred ?? row.revelation_deferred),
    seasonId:
      typeof row.seasonId === 'string'
        ? row.seasonId
        : typeof row.season_id === 'string'
          ? row.season_id
          : null,
    castingAbility: isAbilityKey(row.castingAbility)
      ? row.castingAbility
      : isAbilityKey(row.casting_ability)
        ? row.casting_ability
        : null,
    legacyTraitId:
      typeof row.legacyTraitId === 'string'
        ? row.legacyTraitId
        : typeof row.legacy_trait_id === 'string'
          ? row.legacy_trait_id
          : null,
  }
}
