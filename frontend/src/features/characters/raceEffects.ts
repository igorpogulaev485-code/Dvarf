/** Apply / revoke race grants on the digital sheet draft (mirrors classEffects). */

import type { CatalogEntry } from '../../shared/api/catalog'
import {
  buildTraitsWithPicks,
  emptyRacePicks,
  formatRaceGrantSummary,
  mergeAbilityBonuses,
  readAppliedRaceGrant,
  resolveRaceDarkvision,
  resolveRaceGrantDef,
  raceMovementSpecForPicks,
  resolveAbilityBonusModes,
  raceTraitCardsForPicks,
  resolveRaceMovement,
  raceMovementFlyEqualsWalk,
  resolveRaceSize,
  racialSpellCastingAbility,
  resolveRaceSpeed,
  raceWeaponProficiencies,
  applyChosenCastingAbility,
  chosenRaceCastingAbility,
  revelationChoiceRequired,
  selectActiveRacialSpells,
  resolveRacialSpellsForGrant,
  validateRaceGrantPicks,
  type AbilityKey,
  type AppliedRaceGrant,
  type RaceGrantDef,
  type RaceGrantPicks,
  type RaceNaturalWeapon,
  type RaceRacialSpell,
} from '../../shared/dnd/raceGrants'
import {
  simicNaturalWeapons,
  simicRacialResources,
} from '../../shared/dnd/simicEnhancement'
import {
  proficiencyBonusForLevel,
  raceSpellId,
  stripRaceSheetSpells,
  withInnateGrantCast,
  type SheetSpell,
  type SpellsState,
} from './spells'
import { isRacialSpellAbility } from '../../shared/dnd/spells'
import { canonicalLanguageName } from '../../shared/dnd/languages'
import { vedalkenChoicesForSheet, vedalkenRollBonuses } from '../../shared/dnd/raceRollBonuses'
import {
  mergeRaceLanguages,
  upsertRaceTraitsBlock,
} from '../../shared/dnd/race'
import type { ArmorProficiency, IdentityExtras } from './identity'
import { blockPlainText, withBlockPlainText, type TextBlock } from './textBlocks'
import {
  isRaceNaturalWeaponAttack,
  raceNaturalWeaponAttackId,
  type WeaponAttack,
} from './AttacksPanel'

export type SkillState = Record<string, { is_proficient: boolean; is_expertise: boolean }>

export type RaceGrantDraftSlice = {
  identity: IdentityExtras
  skills: SkillState
  abilities: Record<AbilityKey, number>
  speed: number | null
  climbSpeed: number | null
  swimSpeed: number | null
  flySpeed: number | null
  textBlocks: TextBlock[]
  weapons: WeaponAttack[]
  spells: SpellsState
  raceGrant: AppliedRaceGrant | null
  raceGrantPicks: RaceGrantPicks | null
  /** Still covered by class grants — do not strip on race revoke. */
  classGrantedSkills: Set<string>
  classGrantedTools: Set<string>
  classGrantedArmor: Set<keyof ArmorProficiency>
  classGrantedWeaponExtras: Set<string>
}

/** Short chip label from race nameRu («Эльф (метка тени)» → «метка тени»). */
function raceSpellSourceLabel(
  raceLabelRu: string | undefined,
  grant: 'innate' | 'spell_list',
): string {
  const raw = (raceLabelRu || '').trim()
  if (!raw) return grant === 'spell_list' ? 'Метка' : 'Раса'
  const paren = raw.match(/\(([^)]+)\)/)
  if (paren?.[1]?.trim()) return paren[1].trim()
  return raw
}

const MARK_LIST_NONCASTER_NOTE = 'доступно только заклинателям'

function racialSpellToSheetSpell(
  raceSlug: string,
  spell: RaceRacialSpell,
  raceLabelRu: string | undefined,
  hasCasterClass: boolean,
  picks?: RaceGrantPicks | null,
): SheetSpell {
  const ability = racialSpellCastingAbility(spell, picks)
  const abilityNote = ability ? `хар-ка: ${ability.toUpperCase()}` : null
  const unlockNote =
    spell.unlockLevel > 1 ? `с ${spell.unlockLevel} ур.` : null
  const grantNote =
    spell.grant === 'spell_list'
      ? hasCasterClass
        ? 'список метки/расы — готовь как классовое'
        : MARK_LIST_NONCASTER_NOTE
      : 'врождённое'
  const notes = [spell.notesRu, unlockNote, grantNote, abilityNote]
    .filter(Boolean)
    .join(' · ')
  const innate = spell.grant === 'innate'
  const sourceLabel = raceSpellSourceLabel(raceLabelRu, spell.grant)
  const base = {
    id: raceSpellId(raceSlug, spell.id),
    name: spell.nameRu,
    catalog_id: spell.spellSlug,
    level: spell.level,
    // Innate: always ready. Mark list: player prepares (cantrips stay ready).
    // Non-casters still see the mark list, but it stays unprepared.
    prepared: innate || spell.level <= 0,
    notes,
    casting_time: '',
    range: '',
    attack_or_save: '',
    damage: '',
    concentration: false,
    source_kind: 'race' as const,
    race_grant: spell.grant,
    prepare_source_label: sourceLabel,
    ...(innate ? { prepared_locked: true as const } : {}),
    ...(ability && isRacialSpellAbility(ability) ? { casting_ability: ability } : {}),
    ...(spell.uses === 'unlimited' || spell.uses === 'proficiency_bonus' || typeof spell.uses === 'number'
      ? { innate_cast_limit: spell.uses, innate_cast_reset: spell.usesReset }
      : {}),
  }
  // Free-cast charges attached later via withInnateGrantCast (needs PB / preserve used).
  return base
}

function syncRaceRacialSpells(input: {
  spells: SpellsState
  raceSlug: string
  racialSpells: RaceRacialSpell[]
  characterLevel: number
  hasCasterClass: boolean
  /** Race display name for prepare_source_label chips. */
  raceLabelRu?: string
  picks?: RaceGrantPicks | null
}): SpellsState {
  const active = selectActiveRacialSpells({
    racialSpells: input.racialSpells,
    characterLevel: input.characterLevel,
    hasCasterClass: input.hasCasterClass,
  })
  const previousById = new Map(
    input.spells.known
      .filter((row) => row.source_kind === 'race' || row.id.startsWith('race-spell:'))
      .map((row) => [row.id, row]),
  )
  const withoutRace = stripRaceSheetSpells(input.spells.known)
  const pb = proficiencyBonusForLevel(input.characterLevel)
  const castLabel = raceSpellSourceLabel(input.raceLabelRu, 'innate')
  const nextRaceRows = active.map((spell) => {
    let next = racialSpellToSheetSpell(
      input.raceSlug,
      spell,
      input.raceLabelRu,
      input.hasCasterClass,
      input.picks,
    )
    const prev = previousById.get(next.id)
    // Preserve player's prepare toggle for mark-list leveled spells.
    if (prev && next.race_grant === 'spell_list' && next.level > 0) {
      next = { ...next, prepared: prev.prepared }
    }
    if (prev?.grant_cast) {
      next = { ...next, grant_cast: prev.grant_cast }
    }
    next = withInnateGrantCast(next, { proficiencyBonus: pb, label: castLabel })
    return next
  })
  return { ...input.spells, known: [...withoutRace, ...nextRaceRows] }
}

function uniqueStrings(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const normalized = item.trim()
    if (!normalized) continue
    const key = normalized.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(normalized)
  }
  return out
}

function clampScore(value: number): number {
  return Math.min(30, Math.max(1, Math.trunc(value)))
}

function stripRaceNaturalWeaponAttacks(weapons: WeaponAttack[]): WeaponAttack[] {
  return weapons.filter((item) => !isRaceNaturalWeaponAttack(item))
}

function naturalWeaponToAttack(
  raceSlug: string,
  weapon: RaceNaturalWeapon,
): WeaponAttack {
  return {
    id: raceNaturalWeaponAttackId(raceSlug, weapon.id),
    name: weapon.nameRu,
    catalog_id: null,
    source_kind: 'race',
    ability: weapon.ability,
    // Always proficient — natural weapons are a racial bonus, not inventory gear.
    is_proficient: true,
    damage: weapon.damage,
    damage_type: weapon.damageType,
    inventory_item_id: null,
    held: true,
  }
}

function syncRaceNaturalWeaponAttacks(input: {
  weapons: WeaponAttack[]
  raceSlug: string
  naturalWeapons: RaceNaturalWeapon[]
}): WeaponAttack[] {
  const withoutRace = stripRaceNaturalWeaponAttacks(input.weapons)
  const next = input.naturalWeapons.map((weapon) =>
    naturalWeaponToAttack(input.raceSlug, weapon),
  )
  return [...withoutRace, ...next]
}

export function revokeRaceGrant(draft: RaceGrantDraftSlice): RaceGrantDraftSlice {
  const previous = draft.raceGrant
  if (!previous) return draft

  const abilities = { ...draft.abilities }
  for (const [key, amount] of Object.entries(previous.abilityBonuses) as Array<
    [AbilityKey, number]
  >) {
    if (!amount) continue
    abilities[key] = clampScore((abilities[key] ?? 10) - amount)
  }

  const skills = { ...draft.skills }
  for (const key of previous.skills) {
    if (draft.classGrantedSkills.has(key)) continue
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: false }
  }

  const tools = draft.identity.tools.filter((name) => {
    const key = name.trim().toLowerCase()
    const wasFromRace = previous.tools.some((item) => item.toLowerCase() === key)
    if (!wasFromRace) return true
    return draft.classGrantedTools.has(key)
  })

  const languages = mergeRaceLanguages({
    current: draft.identity.languages,
    previousApplied: previous.languages,
    next: [],
  })

  const armor: ArmorProficiency = { ...draft.identity.armor }
  for (const key of previous.armorKeys) {
    armor[key] = draft.classGrantedArmor.has(key)
  }

  const weaponExtras = (draft.identity.weapons.extras ?? []).filter((name) => {
    const key = name.trim().toLowerCase()
    const wasFromRace = previous.weaponNames.some((item) => item.toLowerCase() === key)
    if (!wasFromRace) return true
    return draft.classGrantedWeaponExtras.has(key)
  })

  const textBlocks = draft.textBlocks.map((block) => {
    if (block.key !== 'traits') return block
    return { ...block, value: upsertRaceTraitsBlock(block.value, '') }
  })

  return {
    ...draft,
    raceGrant: null,
    raceGrantPicks: null,
    abilities,
    skills,
    speed: null,
    climbSpeed: null,
    swimSpeed: null,
    flySpeed: null,
    weapons: stripRaceNaturalWeaponAttacks(draft.weapons),
    spells: {
      ...draft.spells,
      known: stripRaceSheetSpells(draft.spells.known),
    },
    identity: {
      ...draft.identity,
      darkvision: 0,
      size: 'medium',
      languages,
      tools,
      armor,
      weapons: {
        ...draft.identity.weapons,
        extras: weaponExtras,
      },
      raceAppliedLanguages: [],
    },
    textBlocks,
  }
}

export function applyRaceGrantToDraft(input: {
  draft: RaceGrantDraftSlice
  selected: CatalogEntry
  picks?: RaceGrantPicks
  def?: RaceGrantDef | null
  /** Total character level (all classes). Defaults to 1. */
  characterLevel?: number
  /** Spellcasting or Pact Magic present on any class. */
  hasCasterClass?: boolean
  /** Forwarded to validateRaceGrantPicks (default true). */
  requireFeat?: boolean
  /** When the chosen feat is already known, race text names it instead of «выбери вручную». */
  featNameRu?: string | null
}): { draft: RaceGrantDraftSlice; summary: string } | null {
  const def =
    input.def ??
    resolveRaceGrantDef({
      raceName: input.selected.name_ru,
      catalogSlug: input.selected.slug,
      catalogData: input.selected.data,
      parentSlug: null,
      nameRu: input.selected.name_ru,
    })
  if (!def || !def.selectable) return null

  const picks = input.picks ?? emptyRacePicks()
  const pickError = validateRaceGrantPicks({
    def,
    picks,
    requireFeat: input.requireFeat,
    characterLevel: input.characterLevel,
  })
  if (pickError) return null

  const cleared = revokeRaceGrant(input.draft)
  const bonuses = mergeAbilityBonuses(
    def.abilityBonuses,
    def.abilityBonusChoices,
    picks.abilityBonusKeys,
    picks.abilityBonusModeId,
  )
  const featName = input.featNameRu?.trim() || ''
  const traitsText = [
    buildTraitsWithPicks({
      def,
      picks,
      characterLevel: Math.max(1, Math.floor(input.characterLevel ?? 1)),
    }),
    featName ? `Черта: ${featName}.` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const raceSpeed = resolveRaceSpeed({ def, picks })
  const weaponNames = raceWeaponProficiencies({ def, picks })
  const languagesApplied = uniqueStrings([...def.languages, ...picks.languages])
  const skillsApplied = uniqueStrings([...def.skillProficiencies, ...picks.skills])
  const toolsApplied = uniqueStrings([...def.toolProficiencies, ...picks.tools])

  const abilities = { ...cleared.abilities }
  for (const [key, amount] of Object.entries(bonuses) as Array<[AbilityKey, number]>) {
    if (!amount) continue
    abilities[key] = clampScore((abilities[key] ?? 10) + amount)
  }

  const skills = { ...cleared.skills }
  for (const key of skillsApplied) {
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: true }
  }

  const languages = mergeRaceLanguages({
    current: cleared.identity.languages,
    previousApplied: [],
    next: languagesApplied,
  })

  const armor: ArmorProficiency = { ...cleared.identity.armor }
  for (const key of def.armorProficiencies) {
    armor[key] = true
  }

  const textBlocks = cleared.textBlocks.map((block) => {
    if (block.key !== 'traits') return block
    return { ...block, value: upsertRaceTraitsBlock(block.value, traitsText) }
  })

  const applyLevel = Math.max(1, Math.floor(input.characterLevel ?? 1))
  const naturalWeapons = simicNaturalWeapons({
    def,
    picks,
    characterLevel: applyLevel,
  })
  const weapons = syncRaceNaturalWeaponAttacks({
    weapons: cleared.weapons,
    raceSlug: def.slug,
    naturalWeapons,
  })
  const racialSpells = resolveRacialSpellsForGrant({ def, picks })
  const characterLevel = Math.max(1, Math.floor(input.characterLevel ?? 1))
  const hasCasterClass = Boolean(input.hasCasterClass)
  const spells = syncRaceRacialSpells({
    spells: cleared.spells,
    raceSlug: def.slug,
    racialSpells,
    characterLevel,
    hasCasterClass,
    raceLabelRu: def.labelRu,
    picks,
  })

  const size = resolveRaceSize({ def, picks })
  const darkvision = resolveRaceDarkvision({ def, picks })
  const movementSpec = raceMovementSpecForPicks({
    def,
    picks,
    characterLevel: applyLevel,
  })
  const movement = resolveRaceMovement({
    walk: raceSpeed,
    movement: movementSpec,
  })
  const flyEqualsWalk = raceMovementFlyEqualsWalk(movementSpec)

  const nextGrant: AppliedRaceGrant = {
    raceCatalogId: input.selected.id,
    slug: def.slug,
    parentSlug: def.parentSlug,
    speed: raceSpeed,
    size,
    darkvision,
    abilityBonuses: bonuses,
    languages: languagesApplied,
    skills: skillsApplied,
    tools: toolsApplied,
    armorKeys: [...def.armorProficiencies],
    weaponNames: [...weaponNames],
    traitsText,
    traitCards: raceTraitCardsForPicks({ def, picks }),
    ancestryId: picks.ancestryId,
    featNoteRu: def.featNoteRu,
    naturalArmor: def.naturalArmor,
    naturalWeapons,
    movement,
    flyEqualsWalk,
    activatedMovement: def.activatedMovement,
    damageResistances: (() => {
      const base = [...def.damageResistances]
      if (base.length) return base
      if (picks.ancestryId) {
        const ancestry = def.ancestryChoices.find((row) => row.id === picks.ancestryId)
        if (ancestry?.damage && ancestry.grantsResistance) return [ancestry.damage]
      }
      return base
    })(),
    damageImmunities: [...(def.damageImmunities ?? [])],
    conditionImmunities: [...(def.conditionImmunities ?? [])],
    combatBonuses: { ...def.combatBonuses },
    rollBonuses:
      def.slug === 'vedalken'
        ? vedalkenRollBonuses({ skills: skillsApplied, tools: toolsApplied })
        : [...(def.rollBonuses ?? [])],
    racialSpells,
    racialResources: simicRacialResources({
      def,
      picks,
      characterLevel: applyLevel,
    }),
    revelationId: picks.revelationId,
    revelationDeferred: Boolean(
      picks.revelationId &&
        !revelationChoiceRequired(def, Math.max(1, Math.floor(input.characterLevel ?? 1))),
    ),
    seasonId: picks.seasonId,
    castingAbility: chosenRaceCastingAbility(picks),
    legacyTraitId: picks.legacyTraitId,
  }

  const draft: RaceGrantDraftSlice = {
    ...cleared,
    raceGrant: nextGrant,
    raceGrantPicks: picks,
    abilities,
    skills,
    speed: raceSpeed,
    // Permanent movement only — activated fly (Radiant Soul, …) stays off the vitals row.
    climbSpeed: movement.climb,
    swimSpeed: movement.swim,
    flySpeed: flyEqualsWalk ? null : movement.fly,
    weapons,
    spells,
    identity: {
      ...cleared.identity,
      darkvision,
      size,
      languages,
      tools: uniqueStrings([...cleared.identity.tools, ...toolsApplied]),
      armor,
      weapons: {
        ...cleared.identity.weapons,
        extras: uniqueStrings([
          ...(cleared.identity.weapons.extras ?? []),
          ...weaponNames,
        ]),
      },
      raceAppliedLanguages: [...languagesApplied],
    },
    textBlocks,
  }

  return {
    draft,
    summary: formatRaceGrantSummary({ def, picks, bonuses }),
  }
}

/** Re-apply race ledger overlays after class/level mutations (skills/tools/armor/spells). */
export function reapplyRaceOverlays(
  draft: RaceGrantDraftSlice,
  options?: {
    characterLevel?: number
    hasCasterClass?: boolean
    raceLabelRu?: string
  },
): RaceGrantDraftSlice {
  const grant = draft.raceGrant
  if (!grant) return draft

  const skills = { ...draft.skills }
  for (const key of grant.skills) {
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: true }
  }

  const armor: ArmorProficiency = { ...draft.identity.armor }
  for (const key of grant.armorKeys) {
    armor[key] = true
  }

  const weapons = syncRaceNaturalWeaponAttacks({
    weapons: draft.weapons,
    raceSlug: grant.slug,
    naturalWeapons: grant.naturalWeapons ?? [],
  })
  const spells = syncRaceRacialSpells({
    spells: draft.spells,
    raceSlug: grant.slug,
    racialSpells: grant.racialSpells ?? [],
    characterLevel: Math.max(1, Math.floor(options?.characterLevel ?? 1)),
    hasCasterClass: Boolean(options?.hasCasterClass),
    raceLabelRu: options?.raceLabelRu,
    picks: draft.raceGrantPicks,
  })

  return {
    ...draft,
    skills,
    weapons,
    spells,
    identity: {
      ...draft.identity,
      armor,
      tools: uniqueStrings([...draft.identity.tools, ...grant.tools]),
      darkvision: grant.darkvision || draft.identity.darkvision,
      size: grant.size || draft.identity.size,
    },
    speed: grant.speed,
    climbSpeed: grant.movement?.climb ?? null,
    swimSpeed: grant.movement?.swim ?? null,
    flySpeed: grant.movement?.fly ?? null,
  }
}

/** Refresh race spell rows after level-up / class change (unlock + mark list). */
export function syncRaceSpellsForSheetState(input: {
  spells: SpellsState
  grant: AppliedRaceGrant | null
  characterLevel: number
  hasCasterClass: boolean
  /** Prefer fresher catalog spells when available. */
  catalogSpells?: RaceRacialSpell[] | null
  /** Race display name for prepare_source_label chips. */
  raceLabelRu?: string
  picks?: RaceGrantPicks | null
}): SpellsState {
  const grant = input.grant
  if (!grant) return input.spells
  const catalogOrGrant =
    input.catalogSpells && input.catalogSpells.length > 0
      ? input.catalogSpells
      : grant.racialSpells ?? []
  const racialSpells = applyChosenCastingAbility(
    catalogOrGrant,
    grant.castingAbility ?? null,
  )
  return syncRaceRacialSpells({
    spells: input.spells,
    raceSlug: grant.slug,
    racialSpells,
    characterLevel: input.characterLevel,
    hasCasterClass: input.hasCasterClass,
    raceLabelRu: input.raceLabelRu,
    picks: input.picks,
  })
}

/**
 * Ensure race natural-weapon attack cards exist for an already-applied grant
 * (backfill when catalog gained natural_weapons after the race was chosen,
 * and refresh dice/ability when the catalog corrects them).
 */
export function ensureRaceNaturalWeaponAttacks(input: {
  weapons: WeaponAttack[]
  grant: AppliedRaceGrant | null
  catalogWeapons?: RaceNaturalWeapon[] | null
}): WeaponAttack[] {
  const grant = input.grant
  if (!grant) return input.weapons
  const catalog = input.catalogWeapons
  const naturalWeapons =
    (catalog && catalog.length > 0
      ? catalog
      : grant.naturalWeapons && grant.naturalWeapons.length > 0
        ? grant.naturalWeapons
        : null) ?? []
  if (naturalWeapons.length === 0) return input.weapons
  return syncRaceNaturalWeaponAttacks({
    weapons: input.weapons,
    raceSlug: grant.slug,
    naturalWeapons,
  })
}

/** True when race attack cards already match the catalog natural weapons. */
export function raceNaturalWeaponAttacksMatch(input: {
  weapons: WeaponAttack[]
  raceSlug: string
  naturalWeapons: RaceNaturalWeapon[]
}): boolean {
  const expected = input.naturalWeapons.map((weapon) =>
    naturalWeaponToAttack(input.raceSlug, weapon),
  )
  if (expected.length === 0) return true
  const byId = new Map(
    input.weapons
      .filter((row) => row.source_kind === 'race')
      .map((row) => [row.id, row]),
  )
  if (byId.size !== expected.length) return false
  return expected.every((want) => {
    const got = byId.get(want.id)
    if (!got) return false
    return (
      got.name === want.name &&
      got.ability === want.ability &&
      got.damage === want.damage &&
      got.damage_type === want.damage_type &&
      got.is_proficient === want.is_proficient
    )
  })
}

function sameNameList(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const left = a.map((item) => item.trim().toLowerCase()).sort()
  const right = b.map((item) => item.trim().toLowerCase()).sort()
  return left.every((item, index) => item === right[index])
}

function nameKey(value: string): string {
  return value.trim().toLowerCase()
}

function languageKey(value: string): string {
  return canonicalLanguageName(value).toLowerCase()
}

/**
 * Recover the player's race choices from the saved picks, or from the grant
 * snapshot when an older sheet has no picks blob. Fixed catalog grants are
 * stripped so a later catalog fix is not mistaken for a player choice.
 */
export function racePicksForCatalogHeal(
  grant: AppliedRaceGrant,
  stored: RaceGrantPicks | null,
  def: RaceGrantDef,
): RaceGrantPicks {
  const picks: RaceGrantPicks = stored
    ? {
        ...emptyRacePicks(),
        ...stored,
        abilityBonusKeys: [...(stored.abilityBonusKeys ?? [])],
        languages: [...(stored.languages ?? [])],
        skills: [...(stored.skills ?? [])],
        tools: [...(stored.tools ?? [])],
        spellChoiceIds: { ...(stored.spellChoiceIds ?? {}) },
        spellChoiceAbility: { ...(stored.spellChoiceAbility ?? {}) },
      }
    : emptyRacePicks()

  if (!picks.ancestryId && grant.ancestryId) picks.ancestryId = grant.ancestryId
  if (!picks.castingAbility && grant.castingAbility) picks.castingAbility = grant.castingAbility
  if (!picks.legacyTraitId && grant.legacyTraitId) picks.legacyTraitId = grant.legacyTraitId
  if (!picks.revelationId && grant.revelationId) picks.revelationId = grant.revelationId
  if (!picks.seasonId && grant.seasonId) picks.seasonId = grant.seasonId

  const fixedSkills = new Set(def.skillProficiencies)
  const fixedTools = new Set(def.toolProficiencies.map(nameKey))
  const fixedLangs = new Set(def.languages.map(languageKey))
  if (picks.skills.length === 0) {
    picks.skills = grant.skills.filter((key) => !fixedSkills.has(key))
  }
  if (picks.tools.length === 0) {
    picks.tools = grant.tools.filter((name) => !fixedTools.has(nameKey(name)))
  }
  if (picks.languages.length === 0) {
    picks.languages = grant.languages.filter((name) => !fixedLangs.has(languageKey(name)))
  }

  if (picks.abilityBonusKeys.length === 0 && def.abilityBonusChoices) {
    const modes = resolveAbilityBonusModes(def.abilityBonusChoices)
    if (!picks.abilityBonusModeId && modes.length === 1) {
      picks.abilityBonusModeId = modes[0]?.id ?? null
    }
    for (const [key, amount] of Object.entries(grant.abilityBonuses) as Array<
      [AbilityKey, number]
    >) {
      const fixed = def.abilityBonuses[key] ?? 0
      if ((amount ?? 0) > fixed) picks.abilityBonusKeys.push(key)
    }
  }

  return picks
}

function raceResistsFromCatalog(
  def: RaceGrantDef,
  ancestryId: string | null,
): string[] {
  const base = [...(def.damageResistances ?? [])]
  if (base.length > 0) return base
  if (!ancestryId) return base
  const ancestry = def.ancestryChoices.find((row) => row.id === ancestryId)
  if (ancestry?.damage && ancestry.grantsResistance) return [ancestry.damage]
  return base
}

/**
 * Bring an already applied race in line with the current catalog.
 * Player choices stay. Skills, languages and tools the player removed stay removed.
 * Extra lines the player added stay. Ability scores move only by the race-bonus delta.
 */
export function recalcRaceGrantOnOpen(input: {
  draft: RaceGrantDraftSlice
  selected: CatalogEntry | null
  catalogDef: RaceGrantDef | null
  characterLevel?: number
  hasCasterClass?: boolean
}): RaceGrantDraftSlice {
  const grant = input.draft.raceGrant
  const def = input.catalogDef
  if (!grant || !def || !input.selected) return input.draft

  const picks = racePicksForCatalogHeal(grant, input.draft.raceGrantPicks, def)
  const bonuses = mergeAbilityBonuses(
    def.abilityBonuses,
    def.abilityBonusChoices,
    picks.abilityBonusKeys,
    picks.abilityBonusModeId,
  )
  const featBit = grant.traitsText.match(/Черта:\s*[^.]+\./)?.[0] ?? ''
  const traitsText = [
    buildTraitsWithPicks({
      def,
      picks,
      characterLevel: Math.max(1, Math.floor(input.characterLevel ?? 1)),
    }),
    featBit,
  ]
    .filter(Boolean)
    .join(' ')
  const skillsApplied = uniqueStrings([...def.skillProficiencies, ...picks.skills])
  const toolsApplied = uniqueStrings([...def.toolProficiencies, ...picks.tools])
  const languagesApplied = uniqueStrings([...def.languages, ...picks.languages])
  const weaponNames = raceWeaponProficiencies({ def, picks })
  const raceSpeed = resolveRaceSpeed({ def, picks })
  const size = resolveRaceSize({ def, picks })
  const darkvision = resolveRaceDarkvision({ def, picks })
  const movementSpec = raceMovementSpecForPicks({
    def,
    picks,
    characterLevel: Math.max(1, Math.floor(input.characterLevel ?? 1)),
  })
  const movement = resolveRaceMovement({
    walk: raceSpeed,
    movement: movementSpec,
  })
  const flyEqualsWalk = raceMovementFlyEqualsWalk(movementSpec)
  const resists = raceResistsFromCatalog(def, picks.ancestryId ?? grant.ancestryId)
  const racialSpells = resolveRacialSpellsForGrant({ def, picks })
  const healLevel = Math.max(1, Math.floor(input.characterLevel ?? 1))
  const naturalWeapons = simicNaturalWeapons({
    def,
    picks,
    characterLevel: healLevel,
  })

  const oldSkills = new Set(grant.skills)
  const skills = { ...input.draft.skills }
  for (const key of grant.skills) {
    if (skillsApplied.includes(key)) continue
    if (input.draft.classGrantedSkills.has(key)) continue
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    if (current.is_proficient) skills[key] = { ...current, is_proficient: false }
  }
  for (const key of skillsApplied) {
    const wasOnGrant = oldSkills.has(key)
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    // A skill the player unchecked after the old grant stays unchecked.
    if (wasOnGrant && !current.is_proficient && !input.draft.classGrantedSkills.has(key)) {
      continue
    }
    if (!current.is_proficient) skills[key] = { ...current, is_proficient: true }
  }

  const oldLangs = new Set(grant.languages.map(languageKey))
  const liveLangs = new Set(input.draft.identity.languages.map(languageKey))
  const languagesToApply = languagesApplied.filter((name) => {
    if (!oldLangs.has(languageKey(name))) return true
    return liveLangs.has(languageKey(name))
  })
  const languages = mergeRaceLanguages({
    current: input.draft.identity.languages,
    previousApplied: grant.languages,
    next: languagesToApply,
  })

  const oldTools = new Set(grant.tools.map(nameKey))
  const liveTools = new Set(input.draft.identity.tools.map(nameKey))
  const keptTools = input.draft.identity.tools.filter((name) => {
    const key = nameKey(name)
    if (!oldTools.has(key)) return true
    return toolsApplied.some((item) => nameKey(item) === key)
  })
  const toolsToAdd = toolsApplied.filter((name) => {
    if (!oldTools.has(nameKey(name))) return true
    return liveTools.has(nameKey(name))
  })
  const tools = uniqueStrings([...keptTools, ...toolsToAdd])

  const armor: ArmorProficiency = { ...input.draft.identity.armor }
  for (const key of grant.armorKeys) {
    if (def.armorProficiencies.includes(key)) continue
    if (input.draft.classGrantedArmor.has(key)) continue
    armor[key] = false
  }
  for (const key of def.armorProficiencies) {
    armor[key] = true
  }

  const oldWeapons = new Set(grant.weaponNames.map(nameKey))
  const liveExtras = new Set((input.draft.identity.weapons.extras ?? []).map(nameKey))
  const keptExtras = (input.draft.identity.weapons.extras ?? []).filter((name) => {
    const key = nameKey(name)
    if (!oldWeapons.has(key)) return true
    return weaponNames.some((item) => nameKey(item) === key)
  })
  const extrasToAdd = weaponNames.filter((name) => {
    if (!oldWeapons.has(nameKey(name))) return true
    return liveExtras.has(nameKey(name))
  })

  const abilities = { ...input.draft.abilities }
  const abilityKeys: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
  for (const key of abilityKeys) {
    const before = grant.abilityBonuses[key] ?? 0
    const after = bonuses[key] ?? 0
    if (before === after) continue
    abilities[key] = clampScore((abilities[key] ?? 10) - before + after)
  }

  let speed = input.draft.speed
  if (speed == null || speed === grant.speed) speed = raceSpeed
  // EEPC: walk 25 / fly 50 — heal sheets that swapped or stored fly in combat.speed.
  if (
    def.slug === 'aarakocra_eepc' &&
    movement.fly != null &&
    raceSpeed > 0 &&
    speed === movement.fly &&
    speed !== raceSpeed
  ) {
    speed = raceSpeed
  }
  let climbSpeed = input.draft.climbSpeed
  let swimSpeed = input.draft.swimSpeed
  let flySpeed = input.draft.flySpeed
  if (climbSpeed == null || climbSpeed === (grant.movement?.climb ?? null)) {
    climbSpeed = movement.climb
  }
  if (swimSpeed == null || swimSpeed === (grant.movement?.swim ?? null)) {
    swimSpeed = movement.swim
  }
  if (flyEqualsWalk) {
    if (
      flySpeed == null ||
      flySpeed === grant.movement?.fly ||
      flySpeed === movement.fly
    ) {
      flySpeed = null
    }
  } else if (flySpeed == null || flySpeed === (grant.movement?.fly ?? null)) {
    flySpeed = movement.fly
  }
  if (
    def.slug === 'aarakocra_eepc' &&
    movement.fly != null &&
    (flySpeed == null || flySpeed === grant.speed || flySpeed === raceSpeed)
  ) {
    flySpeed = movement.fly
  }

  const identitySize =
    !input.draft.identity.size || input.draft.identity.size === grant.size
      ? size
      : input.draft.identity.size
  const identityDarkvision =
    input.draft.identity.darkvision === grant.darkvision ||
    input.draft.identity.darkvision === 0
      ? darkvision
      : input.draft.identity.darkvision

  const nextGrant: AppliedRaceGrant = {
    ...grant,
    raceCatalogId: input.selected.id,
    slug: def.slug,
    parentSlug: def.parentSlug,
    speed: raceSpeed,
    size,
    darkvision,
    abilityBonuses: bonuses,
    languages: languagesApplied,
    skills: skillsApplied,
    tools: toolsApplied,
    armorKeys: [...def.armorProficiencies],
    weaponNames: [...weaponNames],
    traitsText,
    traitCards: raceTraitCardsForPicks({ def, picks }),
    ancestryId: picks.ancestryId ?? grant.ancestryId,
    featNoteRu: def.featNoteRu,
    naturalArmor: def.naturalArmor,
    naturalWeapons,
    movement,
    flyEqualsWalk,
    activatedMovement: def.activatedMovement,
    damageResistances: resists,
    damageImmunities: [...(def.damageImmunities ?? [])],
    conditionImmunities: [...(def.conditionImmunities ?? [])],
    combatBonuses: { ...def.combatBonuses },
    rollBonuses:
      def.slug === 'vedalken'
        ? vedalkenRollBonuses(
            vedalkenChoicesForSheet({
              pickSkills: picks.skills,
              pickTools: picks.tools,
              grantSkills: grant.skills,
              grantTools: grant.tools,
              skills,
              tools,
              skillFrom:
                def.skillChoices && def.skillChoices.from !== 'any'
                  ? def.skillChoices.from
                  : undefined,
              toolFrom: def.toolChoices?.from,
            }),
          )
        : [...(def.rollBonuses ?? [])],
    racialSpells,
    racialResources: simicRacialResources({
      def,
      picks,
      characterLevel: healLevel,
    }),
    revelationId: picks.revelationId,
    seasonId: picks.seasonId,
    castingAbility: chosenRaceCastingAbility(picks) ?? grant.castingAbility ?? null,
    legacyTraitId: picks.legacyTraitId,
  }

  const weaponsMatch = raceNaturalWeaponAttacksMatch({
    weapons: input.draft.weapons,
    raceSlug: def.slug,
    naturalWeapons,
  })
  const weapons = weaponsMatch
    ? input.draft.weapons
    : syncRaceNaturalWeaponAttacks({
        weapons: input.draft.weapons,
        raceSlug: def.slug,
        naturalWeapons,
      })
  const spells = syncRaceSpellsForSheetState({
    spells: input.draft.spells,
    grant: nextGrant,
    characterLevel: Math.max(1, Math.floor(input.characterLevel ?? 1)),
    hasCasterClass: Boolean(input.hasCasterClass),
    catalogSpells: racialSpells,
    raceLabelRu: def.labelRu,
    picks,
  })

  let traitsChanged = false
  const textBlocks = input.draft.textBlocks.map((block) => {
    if (block.key !== 'traits') return block
    const current = blockPlainText(block)
    const nextPlain = upsertRaceTraitsBlock(current, traitsText)
    if (nextPlain === current) return block
    traitsChanged = true
    return withBlockPlainText(block, nextPlain)
  })

  const nextDraft: RaceGrantDraftSlice = {
    ...input.draft,
    raceGrant: nextGrant,
    raceGrantPicks: picks,
    abilities,
    skills,
    speed,
    climbSpeed,
    swimSpeed,
    flySpeed,
    weapons,
    spells,
    textBlocks: traitsChanged ? textBlocks : input.draft.textBlocks,
    identity: {
      ...input.draft.identity,
      darkvision: identityDarkvision,
      size: identitySize,
      languages,
      tools,
      armor,
      weapons: {
        ...input.draft.identity.weapons,
        extras: uniqueStrings([...keptExtras, ...extrasToAdd]),
      },
      raceAppliedLanguages: [...languagesApplied],
    },
  }

  const unchanged =
    JSON.stringify(nextGrant) === JSON.stringify(grant) &&
    JSON.stringify(nextDraft.abilities) === JSON.stringify(input.draft.abilities) &&
    JSON.stringify(nextDraft.skills) === JSON.stringify(input.draft.skills) &&
    sameNameList(nextDraft.identity.languages, input.draft.identity.languages) &&
    sameNameList(nextDraft.identity.tools, input.draft.identity.tools) &&
    JSON.stringify(nextDraft.identity.armor) === JSON.stringify(input.draft.identity.armor) &&
    sameNameList(
      nextDraft.identity.weapons.extras ?? [],
      input.draft.identity.weapons.extras ?? [],
    ) &&
    nextDraft.identity.size === input.draft.identity.size &&
    nextDraft.identity.darkvision === input.draft.identity.darkvision &&
    nextDraft.speed === input.draft.speed &&
    nextDraft.climbSpeed === input.draft.climbSpeed &&
    nextDraft.swimSpeed === input.draft.swimSpeed &&
    nextDraft.flySpeed === input.draft.flySpeed &&
    nextDraft.weapons === input.draft.weapons &&
    JSON.stringify(nextDraft.spells.known) === JSON.stringify(input.draft.spells.known) &&
    !traitsChanged &&
    JSON.stringify(picks) === JSON.stringify(input.draft.raceGrantPicks ?? emptyRacePicks())

  if (unchanged) return input.draft
  return nextDraft
}

/**
 * Simic effects follow the saved picks and the current level.
 * A manual climb/swim the player changed away from the previous grant stays.
 */
export function refreshSimicGrantForLevel(input: {
  draft: RaceGrantDraftSlice
  catalogDef: RaceGrantDef | null
  characterLevel: number
}): RaceGrantDraftSlice {
  const grant = input.draft.raceGrant
  const def = input.catalogDef
  if (!grant || !def || def.slug !== 'simic_hybrid') return input.draft
  const picks = input.draft.raceGrantPicks ?? emptyRacePicks()
  const level = Math.max(1, Math.floor(input.characterLevel))
  const movement = resolveRaceMovement({
    walk: def.speed,
    movement: raceMovementSpecForPicks({ def, picks, characterLevel: level }),
  })
  const naturalWeapons = simicNaturalWeapons({ def, picks, characterLevel: level })
  const racialResources = simicRacialResources({ def, picks, characterLevel: level })
  const featBit = grant.traitsText.match(/Черта:\s*[^.]+\./)?.[0] ?? ''
  const traitsText = [buildTraitsWithPicks({ def, picks, characterLevel: level }), featBit]
    .filter(Boolean)
    .join(' ')

  let climbSpeed = input.draft.climbSpeed
  let swimSpeed = input.draft.swimSpeed
  let flySpeed = input.draft.flySpeed
  if (climbSpeed == null || climbSpeed === (grant.movement?.climb ?? null)) {
    climbSpeed = movement.climb
  }
  if (swimSpeed == null || swimSpeed === (grant.movement?.swim ?? null)) {
    swimSpeed = movement.swim
  }
  if (flySpeed == null || flySpeed === (grant.movement?.fly ?? null)) {
    flySpeed = movement.fly
  }

  const weaponsMatch = raceNaturalWeaponAttacksMatch({
    weapons: input.draft.weapons,
    raceSlug: def.slug,
    naturalWeapons,
  })
  const weapons = weaponsMatch
    ? input.draft.weapons
    : syncRaceNaturalWeaponAttacks({
        weapons: input.draft.weapons,
        raceSlug: def.slug,
        naturalWeapons,
      })

  const textBlocks = input.draft.textBlocks.map((block) => {
    if (block.key !== 'traits') return block
    const current = blockPlainText(block)
    const nextPlain = upsertRaceTraitsBlock(current, traitsText)
    if (nextPlain === current) return block
    return withBlockPlainText(block, nextPlain)
  })

  const nextGrant: AppliedRaceGrant = {
    ...grant,
    movement,
    naturalWeapons,
    racialResources,
    traitsText,
    traitCards: def.traitCards.length > 0 ? def.traitCards : grant.traitCards,
  }

  if (
    JSON.stringify(nextGrant) === JSON.stringify(grant) &&
    climbSpeed === input.draft.climbSpeed &&
    swimSpeed === input.draft.swimSpeed &&
    flySpeed === input.draft.flySpeed &&
    weapons === input.draft.weapons &&
    textBlocks.every((block, index) => block === input.draft.textBlocks[index])
  ) {
    return input.draft
  }

  return {
    ...input.draft,
    raceGrant: nextGrant,
    climbSpeed,
    swimSpeed,
    flySpeed,
    weapons,
    textBlocks,
  }
}

export { readAppliedRaceGrant, emptyRacePicks, resolveRaceGrantDef }
