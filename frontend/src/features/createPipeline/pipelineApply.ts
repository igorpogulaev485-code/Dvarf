/** Re-apply create-pipeline grants into a full usable character sheet. */

import {
  listCatalogEntries,
  type CatalogEntry,
  type CatalogKind,
} from '../../shared/api/catalog'
import type { AbilityScores } from '../../shared/dnd/multiclassRules'
import { hitDieForClass, isDraconicSorcererClass } from '../../shared/dnd/multiclassRules'
import {
  formatClassSummary,
  totalCharacterLevel,
  type ClassLevelEntry,
} from '../../shared/dnd/classLevels'
import { hitDieSides, type HitDie } from '../../shared/dnd/hitDice'
import {
  expectedPassiveHpBonuses,
  hasDwarvenToughness,
} from '../../shared/dnd/hpPassiveBonuses'
import { syncHitDicePools } from '../../shared/dnd/classHitDice'
import { xpToReachLevel } from '../../shared/dnd/experience'
import { mergeRacialBonuses } from '../../shared/dnd/pointBuy'
import {
  emptyBackgroundPicks,
  type BackgroundGrantPicks,
} from '../../shared/dnd/backgroundGrants'
import {
  emptyRacePicks,
  resolveRaceGrantDef,
  type RaceGrantPicks,
} from '../../shared/dnd/raceGrants'
import type { ClassGrantPicks } from '../../shared/dnd/classGrants'
import { emptyPicks as emptyClassGrantPicks } from '../characters/classEffects'
import {
  applySpellcastingSuggestion,
  characterHasCasterClass,
  highestSpellSlotLevel,
  highestSpellSlotLevelForClasses,
  suggestSpellcastingFromClasses,
} from '../../shared/dnd/casterProgression'
import {
  dropDuplicateFightingStyles,
  emptyFeaturePicks,
  featurePicksToSheet,
  readFeaturePicks,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import {
  bridgeManeuversIntoFeaturePicks,
  extractManeuverIdsFromSubclassGrant,
  extractManeuverIdsFromSubclassPicks,
} from '../../shared/dnd/battleMasterManeuverBridge'
import {
  bridgeSwordsFightingStyle,
  swordsFightingStyleFromGrant,
  swordsFightingStyleFromSubclassPicks,
} from '../../shared/dnd/swordsFightingStyleBridge'
import {
  applyClassAsiBonuses,
  readClassAsiLedger,
  type AppliedClassAsi,
} from '../../shared/dnd/classAsi'
import {
  emptySubclassPicks,
  type AppliedSubclassGrant,
  type SubclassGrantPicks,
  type SubclassTransition,
} from '../../shared/dnd/subclassGrants'
import {
  proficiencyBonusForTotalLevel,
  resolveClassFeatureSlug,
  unlockFeaturesForClasses,
} from '../../shared/dnd/classFeatures'
import {
  desiredResourcesFromFeatures,
  syncFeatureResources,
} from '../../shared/dnd/featureResources'
import { appendDragonbornBreathResources } from '../../shared/dnd/o06StylesBreathInvocations'
import {
  classWalkSpeedBonusFt,
  resolveWalkSpeedFt,
} from '../../shared/dnd/classMovement'
import {
  knowledgeBlessingSkillIds,
  syncSkillsExpertiseFromPicks,
} from '../../shared/dnd/expertise'
import {
  bridgeTotemSpiritPick,
  featureLockedExpertiseSkillIds,
  fighterSkillAndLanguageGrants,
} from '../../shared/dnd/fighterArchetypeGrants'
import { bridgeOriginPicks } from '../../shared/dnd/pack04SorcererWarlock'
import { bridgeSubclassCatalogPicksToFeaturePicks } from '../../shared/dnd/bridgeSubclassCatalogPicks'
import { listUnlockedExpertiseKeys } from '../../shared/dnd/pendingFeatureChoices'
import {
  applyBackgroundGrantToDraft,
  type BackgroundGrantDraftSlice,
  type SkillState,
} from '../characters/backgroundEffects'
import {
  applyRaceGrantToDraft,
  ensureRaceNaturalWeaponAttacks,
  type RaceGrantDraftSlice,
} from '../characters/raceEffects'
import {
  applyFeatGrantToDraft,
  type FeatGrantDraftSlice,
} from '../characters/featEffects'
import type { SheetResource } from '../../shared/dnd/rest'
import {
  buildAppliedFeatPackage,
  emptyFeatPicks,
  featGrantDefFromCatalog,
  newFeatGrantId,
  readFeatGrantLedger,
  sumFeatHpPerLevel,
  sumFeatSpeedBonus,
  type AppliedFeatGrant,
} from '../../shared/dnd/featGrants'
import {
  buildChoicelessBackgroundFeatSetup,
  featGrantNeedsPlayerChoices,
  findFeatCatalogEntry,
  grantedFeatSlugsFromCatalog,
} from '../../shared/dnd/backgroundFeatGrant'
import { buildAsiFeatGrantFromCatalog } from '../characters/asiFeatHydrate'
import {
  applyClassGrantToDraft,
  reconcileClericStartingGearAfterSubclass,
  reconcileDruidStartWeapons,
  type ClassGrantDraftSlice,
  type SaveState,
} from '../characters/classEffects'
import { withDruidicLanguage } from '../characters/languagesTools'
import { canonicalLanguageName } from '../../shared/dnd/languages'
import {
  applySubclassGrantToDraft,
  resolveSubclassDefFromCatalog,
  syncSubclassAlwaysPreparedSpells,
  type SubclassGrantDraftSlice,
} from '../characters/subclassEffects'
import { syncDruidCircleSpells } from '../characters/druidCircleSpells'
import {
  EMPTY_ARMOR,
  EMPTY_PHYSIQUE,
  EMPTY_WEAPONS,
  identityExtrasToSheet,
  type IdentityExtras,
} from '../characters/identity'
import { classLevelsToSheet } from '../characters/classLevels'
import { EMPTY_COINS } from '../../shared/dnd/weight'
import {
  inventoryToSheet,
  type InventoryState,
} from '../characters/inventory'
import {
  DEFAULT_TEXT_BLOCKS,
  textBlocksToSheet,
  type TextBlock,
} from '../characters/textBlocks'
import { readSpells, spellsToSheet, type SpellsState } from '../characters/spells'
import { syncSorcererOriginSpells } from '../characters/sorcererOriginSpells'
import { mergeCreatePipelineSpells } from './mergeCreatePipelineSpells'
import {
  ensureBlankSpellbookInInventory,
  forgetStaleSpellbookBinding,
  isSpellbookInventoryItem,
  syncWizardSpellbookWithInventory,
} from '../characters/wizardSpellbookInventory'
import { isWizardClassName } from '../../shared/dnd/pendingFeatureChoices'
import {
  playToSheet,
  withSyncedHitDiceSummary,
  type PlayState,
} from '../characters/play'
import { emptyTurnEconomy } from '../../shared/dnd/turnEconomy'
import {
  ABILITY_KEYS,
  SKILL_DEFS,
  abilityModifier,
  asRecord,
  type AbilityKey,
} from '../characters/sheetTypes'
import type { WeaponAttack } from '../characters/AttacksPanel'
import {
  CREATE_PIPELINE_VERSION,
  type CreatePipelineState,
  type HpLevelChoice,
  type PipelineCatalogSnapshot,
} from './createPipelineTypes'
import { ensureHpChoices } from './LevelingStep'
import { resolvePipelinePrimaryClassEntryId } from './resolveClassEntryIdForSubclass'

export type PipelineApplyResult = {
  sheet: Record<string, unknown>
  name: string
  level: number
  class_name: string | null
  race_name: string | null
  hp: number | null
}

export type PipelineApplyCatalogCache = {
  backgrounds?: CatalogEntry[]
  races?: CatalogEntry[]
  classes?: CatalogEntry[]
  feats?: CatalogEntry[]
}

type WorkingDraft = {
  identity: IdentityExtras
  abilities: Record<AbilityKey, number>
  saves: SaveState
  skills: SkillState
  inventory: InventoryState
  textBlocks: TextBlock[]
  weapons: WeaponAttack[]
  spells: SpellsState
  classGrants: ClassGrantDraftSlice['classGrants']
  subclassGrants: AppliedSubclassGrant[]
  subclassTransitions: SubclassTransition[]
  companions: SubclassGrantDraftSlice['companions']
  backgroundGrant: BackgroundGrantDraftSlice['backgroundGrant']
  raceGrant: RaceGrantDraftSlice['raceGrant']
  raceGrantPicks: RaceGrantDraftSlice['raceGrantPicks']
  featGrants: AppliedFeatGrant[]
  resources: SheetResource[]
  playHitDie: HitDie | null
  hpMax: number | null
  hpCurrent: number | null
  passiveHpBonuses: { draconic: number; dwarven: number } | null
  speed: number | null
  climbSpeed: number | null
  swimSpeed: number | null
  flySpeed: number | null
}

function emptySkills(): SkillState {
  return Object.fromEntries(
    SKILL_DEFS.map((skill) => [
      skill.key,
      { is_proficient: false, is_expertise: false },
    ]),
  )
}

function emptySaves(): SaveState {
  return Object.fromEntries(ABILITY_KEYS.map((key) => [key, false])) as SaveState
}

function emptyTextBlocks(): TextBlock[] {
  return DEFAULT_TEXT_BLOCKS.map((item) => ({
    key: item.key,
    defaultLabel: item.defaultLabel,
    customLabel: null,
    isHidden: false,
    value: '',
    isCustom: false,
    resourceId: null,
    parts: [{ id: `part-${item.key}`, kind: 'text' as const, value: '' }],
  }))
}

function emptyIdentity(): IdentityExtras {
  return {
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
    languages: [],
    tools: [],
    raceAppliedLanguages: [],
    physique: { ...EMPTY_PHYSIQUE },
  }
}

function emptyInventory(): InventoryState {
  return { coins: { ...EMPTY_COINS }, items: [], notes: '' }
}

function createWorkingDraft(baseAbilities: AbilityScores): WorkingDraft {
  return {
    identity: emptyIdentity(),
    abilities: { ...baseAbilities } as Record<AbilityKey, number>,
    saves: emptySaves(),
    skills: emptySkills(),
    inventory: emptyInventory(),
    textBlocks: emptyTextBlocks(),
    weapons: [],
    spells: readSpells({}),
    classGrants: [],
    subclassGrants: [],
    subclassTransitions: [],
    companions: [],
    backgroundGrant: null,
    raceGrant: null,
    raceGrantPicks: null,
    featGrants: [],
    resources: [],
    playHitDie: null,
    hpMax: null,
    hpCurrent: null,
    passiveHpBonuses: null,
    speed: null,
    climbSpeed: null,
    swimSpeed: null,
    flySpeed: null,
  }
}

function snapshotToEntry(
  snap: PipelineCatalogSnapshot,
  kind: CatalogKind,
): CatalogEntry {
  return {
    id: snap.id,
    kind,
    slug: snap.slug,
    name_ru: snap.name_ru,
    name_en: snap.name_en,
    rules_edition: '2014',
    parent_id: snap.parent_id,
    source: snap.source ?? null,
    external_ref: null,
    data: snap.data ?? {},
    sort_order: 0,
    is_active: true,
    created_at: '',
    updated_at: '',
  }
}

function isSnapshot(value: unknown): value is PipelineCatalogSnapshot {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    typeof row.id === 'string' &&
    typeof row.slug === 'string' &&
    typeof row.name_ru === 'string' &&
    row.data != null &&
    typeof row.data === 'object'
  )
}

async function resolveCatalogEntry(input: {
  kind: CatalogKind
  id?: string | null
  slug?: string | null
  snapshot?: PipelineCatalogSnapshot | null
  cache?: CatalogEntry[]
}): Promise<CatalogEntry | null> {
  if (input.snapshot && isSnapshot(input.snapshot)) {
    return snapshotToEntry(input.snapshot, input.kind)
  }
  const id = input.id?.trim() || null
  const slug = input.slug?.trim().toLowerCase() || null
  if (!id && !slug) return null

  const fromCache = (rows: CatalogEntry[]) =>
    rows.find(
      (row) =>
        (id && row.id === id) ||
        (slug && row.slug.trim().toLowerCase() === slug),
    ) ?? null

  if (input.cache?.length) {
    const hit = fromCache(input.cache)
    if (hit) return hit
  }

  try {
    const rows = await listCatalogEntries({ kind: input.kind, edition: '2014' })
    return fromCache(rows)
  } catch {
    return null
  }
}

function averageFace(die: HitDie): number {
  return Math.floor(hitDieSides(die) / 2) + 1
}

function computeHpFromChoices(input: {
  classes: ClassLevelEntry[]
  primaryClassEntryId: string
  hpChoices: HpLevelChoice[]
  constitutionScore: number
  /** Draconic Bloodline / Resilience unlocked for this create. */
  draconicResilience?: boolean
  /** Hill/Gold Dwarf toughness. */
  dwarvenToughness?: boolean
}): number {
  const conMod = abilityModifier(input.constitutionScore)
  const choices = ensureHpChoices(input.classes, input.hpChoices)
  let total = 0
  for (const choice of choices) {
    const classIndex = input.classes.findIndex((row) => row.id === choice.classEntryId)
    const classRow = classIndex >= 0 ? input.classes[classIndex] : null
    if (!classRow) continue
    const die = hitDieForClass({ className: classRow.name }) ?? 'd8'
    const isOriginFirst =
      choice.classLevel === 1 && choice.classEntryId === input.primaryClassEntryId
    const dragon =
      Boolean(input.draconicResilience) && isDraconicSorcererClass(classRow.name) ? 1 : 0
    const dwarf = input.dwarvenToughness ? 1 : 0
    let gain: number
    if (isOriginFirst) {
      gain = hitDieSides(die) + conMod + dragon + dwarf
    } else if (choice.mode === 'roll' && typeof choice.rolled === 'number') {
      gain = choice.rolled + conMod + dragon + dwarf
    } else {
      gain = averageFace(die) + conMod + dragon + dwarf
    }
    total += Math.max(1, gain)
  }
  return Math.max(1, total)
}

function subclassIsDraconicBloodline(setup: {
  entry?: { slug?: string; name_ru?: string; data?: Record<string, unknown> }
} | null | undefined): boolean {
  if (!setup?.entry) return false
  const slug = (setup.entry.slug || '').trim().toLowerCase()
  if (slug === 'draconic_bloodline' || slug.includes('draconic')) return true
  const name = (setup.entry.name_ru || '').trim().toLowerCase()
  return name.includes('дракон')
}

function normalizeBackgroundPicks(raw: unknown): BackgroundGrantPicks {
  if (!raw || typeof raw !== 'object') return emptyBackgroundPicks()
  const row = raw as Partial<BackgroundGrantPicks>
  const empty = emptyBackgroundPicks()
  return {
    skills: Array.isArray(row.skills) ? row.skills.filter((v) => typeof v === 'string') : empty.skills,
    tools: Array.isArray(row.tools) ? row.tools.filter((v) => typeof v === 'string') : empty.tools,
    languages: Array.isArray(row.languages)
      ? row.languages.filter((v) => typeof v === 'string')
      : empty.languages,
    equipmentPackageId:
      typeof row.equipmentPackageId === 'string' ? row.equipmentPackageId : empty.equipmentPackageId,
    equipmentOrPicks:
      row.equipmentOrPicks && typeof row.equipmentOrPicks === 'object'
        ? (row.equipmentOrPicks as Record<string, string>)
        : empty.equipmentOrPicks,
    choiceTablePicks:
      row.choiceTablePicks && typeof row.choiceTablePicks === 'object'
        ? (row.choiceTablePicks as Record<string, string[]>)
        : empty.choiceTablePicks,
    personalityTraits: Array.isArray(row.personalityTraits)
      ? row.personalityTraits.filter((v) => typeof v === 'string')
      : empty.personalityTraits,
    ideal: typeof row.ideal === 'string' ? row.ideal : empty.ideal,
    bond: typeof row.bond === 'string' ? row.bond : empty.bond,
    flaw: typeof row.flaw === 'string' ? row.flaw : empty.flaw,
  }
}

function normalizeRacePicks(raw: unknown): RaceGrantPicks {
  if (!raw || typeof raw !== 'object') return emptyRacePicks()
  const row = raw as Partial<RaceGrantPicks>
  const empty = emptyRacePicks()
  return {
    abilityBonusModeId:
      typeof row.abilityBonusModeId === 'string' ? row.abilityBonusModeId : empty.abilityBonusModeId,
    abilityBonusKeys: Array.isArray(row.abilityBonusKeys)
      ? row.abilityBonusKeys.filter((v): v is AbilityKey =>
          ABILITY_KEYS.includes(v as AbilityKey),
        )
      : empty.abilityBonusKeys,
    size:
      row.size === 'tiny' ||
      row.size === 'small' ||
      row.size === 'medium' ||
      row.size === 'large' ||
      row.size === 'huge' ||
      row.size === 'gargantuan'
        ? row.size
        : empty.size,
    variableTraitId:
      typeof row.variableTraitId === 'string' ? row.variableTraitId : empty.variableTraitId,
    variableTraitLevel5Id:
      typeof row.variableTraitLevel5Id === 'string'
        ? row.variableTraitLevel5Id
        : empty.variableTraitLevel5Id,
    appendageKind:
      row.appendageKind === 'claws' || row.appendageKind === 'tentacles'
        ? row.appendageKind
        : empty.appendageKind,
    languages: Array.isArray(row.languages)
      ? row.languages.filter((v) => typeof v === 'string')
      : empty.languages,
    skills: Array.isArray(row.skills) ? row.skills.filter((v) => typeof v === 'string') : empty.skills,
    tools: Array.isArray(row.tools) ? row.tools.filter((v) => typeof v === 'string') : empty.tools,
    ancestryId: typeof row.ancestryId === 'string' ? row.ancestryId : empty.ancestryId,
    featCatalogId: typeof row.featCatalogId === 'string' ? row.featCatalogId : empty.featCatalogId,
    spellChoiceIds:
      row.spellChoiceIds && typeof row.spellChoiceIds === 'object'
        ? Object.fromEntries(
            Object.entries(row.spellChoiceIds).filter(
              (entry): entry is [string, string] =>
                typeof entry[0] === 'string' &&
                typeof entry[1] === 'string' &&
                entry[1].trim().length > 0,
            ),
          )
        : empty.spellChoiceIds,
    spellChoiceAbility:
      row.spellChoiceAbility && typeof row.spellChoiceAbility === 'object'
        ? Object.fromEntries(
            Object.entries(row.spellChoiceAbility).filter(
              (entry): entry is [string, AbilityKey] =>
                typeof entry[0] === 'string' && ABILITY_KEYS.includes(entry[1] as AbilityKey),
            ),
          )
        : empty.spellChoiceAbility,
    castingAbility:
      row.castingAbility === 'int' ||
      row.castingAbility === 'wis' ||
      row.castingAbility === 'cha' ||
      row.castingAbility === 'str' ||
      row.castingAbility === 'dex' ||
      row.castingAbility === 'con'
        ? row.castingAbility
        : empty.castingAbility,
    legacyTraitId:
      typeof row.legacyTraitId === 'string' ? row.legacyTraitId : empty.legacyTraitId,
    revelationId:
      typeof row.revelationId === 'string' ? row.revelationId : empty.revelationId,
    seasonId: typeof row.seasonId === 'string' ? row.seasonId : empty.seasonId,
  }
}

function normalizeFocusPick(
  raw: unknown,
): ClassGrantPicks['equipmentFocusPick'] {
  if (raw == null) return null
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const name = typeof row.name === 'string' ? row.name.trim() : ''
  if (!name) return null
  const focusKind = row.focus_kind
  return {
    name,
    catalog_id: typeof row.catalog_id === 'string' ? row.catalog_id : null,
    cost_gp: typeof row.cost_gp === 'number' ? row.cost_gp : null,
    weight_lb: typeof row.weight_lb === 'number' ? row.weight_lb : null,
    focus_kind:
      focusKind === 'arcane' ||
      focusKind === 'druidic' ||
      focusKind === 'holy' ||
      focusKind === 'any'
        ? focusKind
        : 'any',
    custom: Boolean(row.custom),
  }
}

function normalizeLinePicks(
  raw: unknown,
): NonNullable<ClassGrantPicks['equipmentLinePicks']> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: NonNullable<ClassGrantPicks['equipmentLinePicks']> = {}
  for (const [lineId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const row = value as Record<string, unknown>
    const optionId = typeof row.optionId === 'string' ? row.optionId.trim() : ''
    if (!optionId) continue
    const weaponRaw = row.weaponName
    const weaponName =
      typeof weaponRaw === 'string' && weaponRaw.trim()
        ? weaponRaw.trim()
        : weaponRaw === null
          ? null
          : undefined
    let weaponNames: Array<string | null> | undefined
    if (Array.isArray(row.weaponNames)) {
      weaponNames = row.weaponNames.map((value) =>
        typeof value === 'string' && value.trim() ? value.trim() : null,
      )
    }
    out[lineId] = { optionId, weaponName, weaponNames }
  }
  return out
}

function normalizeClassPicks(raw: unknown): ClassGrantPicks {
  if (!raw || typeof raw !== 'object') return emptyClassGrantPicks()
  const row = raw as Partial<ClassGrantPicks>
  return {
    skills: Array.isArray(row.skills) ? row.skills.filter((v) => typeof v === 'string') : [],
    tools: Array.isArray(row.tools) ? row.tools.filter((v) => typeof v === 'string') : [],
    equipmentPackageId:
      typeof row.equipmentPackageId === 'string' ? row.equipmentPackageId : null,
    equipmentFocusPick: normalizeFocusPick(row.equipmentFocusPick),
    equipmentLinePicks: normalizeLinePicks(row.equipmentLinePicks),
  }
}

function normalizeSubclassPicks(raw: unknown): SubclassGrantPicks {
  if (!raw || typeof raw !== 'object') return emptySubclassPicks()
  const row = raw as { values?: unknown }
  if (!row.values || typeof row.values !== 'object' || Array.isArray(row.values)) {
    return emptySubclassPicks()
  }
  const values: Record<string, string | string[]> = {}
  for (const [key, value] of Object.entries(row.values as Record<string, unknown>)) {
    if (typeof value === 'string') values[key] = value
    else if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      values[key] = value as string[]
    }
  }
  return { values }
}

function readStoredClassPicks(state: CreatePipelineState): Record<string, ClassGrantPicks> {
  const fromState = state.classGrantPicks ?? {}
  const fromDraft = asRecord(state.sheetDraft.class_grant_picks)
  const merged: Record<string, ClassGrantPicks> = {}
  for (const [key, value] of Object.entries(fromDraft)) {
    merged[key] = normalizeClassPicks(value)
  }
  for (const [key, value] of Object.entries(fromState)) {
    merged[key] = normalizeClassPicks(value)
  }
  return merged
}

function subclassSlice(draft: WorkingDraft): SubclassGrantDraftSlice {
  return {
    identity: draft.identity,
    skills: draft.skills,
    classGrants: draft.classGrants,
    subclassGrants: draft.subclassGrants,
    subclassTransitions: draft.subclassTransitions,
    raceGrant: draft.raceGrant,
    companions: draft.companions,
    textBlocks: draft.textBlocks,
    spells: draft.spells,
  }
}

function mergeSubclass(draft: WorkingDraft, slice: SubclassGrantDraftSlice): WorkingDraft {
  return {
    ...draft,
    identity: slice.identity,
    skills: slice.skills,
    subclassGrants: slice.subclassGrants,
    subclassTransitions: slice.subclassTransitions,
    companions: slice.companions,
    textBlocks: slice.textBlocks,
    spells: slice.spells,
  }
}

function backgroundSlice(draft: WorkingDraft): BackgroundGrantDraftSlice {
  const protectedSkills = new Set([
    ...draft.classGrants.flatMap((row) => row.skills),
    ...(draft.raceGrant?.skills ?? []),
  ])
  const protectedTools = new Set([
    ...draft.classGrants.flatMap((row) =>
      row.tools.map((item) => item.trim().toLowerCase()).filter(Boolean),
    ),
    ...(draft.raceGrant?.tools ?? []).map((item) => item.trim().toLowerCase()),
  ])
  const protectedLanguages = new Set(
    (draft.raceGrant?.languages ?? []).map((item) =>
      canonicalLanguageName(item).toLowerCase(),
    ),
  )
  const protectedWeaponExtras = new Set([
    ...draft.classGrants.flatMap((row) =>
      (row.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
    ),
    ...(draft.raceGrant?.weaponNames ?? []).map((item) => item.toLowerCase()),
  ])
  return {
    identity: draft.identity,
    skills: draft.skills,
    inventory: draft.inventory,
    textBlocks: draft.textBlocks,
    weapons: draft.weapons,
    backgroundGrant: draft.backgroundGrant,
    protectedSkills,
    protectedTools,
    protectedLanguages,
    protectedWeaponExtras,
  }
}

function raceSlice(draft: WorkingDraft): RaceGrantDraftSlice {
  const classSkills = new Set([
    ...draft.classGrants.flatMap((row) => row.skills),
    ...(draft.backgroundGrant?.skills ?? []),
  ])
  const classTools = new Set([
    ...draft.classGrants.flatMap((row) =>
      row.tools.map((item) => item.trim().toLowerCase()).filter(Boolean),
    ),
    ...(draft.backgroundGrant?.tools ?? []).map((item) => item.trim().toLowerCase()),
  ])
  const classArmor = new Set(draft.classGrants.flatMap((row) => row.armorKeys)) as Set<
    keyof IdentityExtras['armor']
  >
  const classGrantedWeaponExtras = new Set([
    ...draft.classGrants.flatMap((row) =>
      (row.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
    ),
    ...(draft.backgroundGrant?.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
  ])
  return {
    identity: draft.identity,
    skills: draft.skills,
    abilities: draft.abilities,
    speed: draft.speed,
    climbSpeed: draft.climbSpeed,
    swimSpeed: draft.swimSpeed,
    flySpeed: draft.flySpeed,
    textBlocks: draft.textBlocks,
    weapons: draft.weapons,
    spells: draft.spells,
    raceGrant: draft.raceGrant,
    raceGrantPicks: draft.raceGrantPicks,
    classGrantedSkills: classSkills,
    classGrantedTools: classTools,
    classGrantedArmor: classArmor,
    classGrantedWeaponExtras,
  }
}

function classSlice(draft: WorkingDraft, classes: ClassLevelEntry[]): ClassGrantDraftSlice {
  return {
    identity: draft.identity,
    saves: draft.saves,
    skills: draft.skills,
    classGrants: draft.classGrants,
    playHitDie: draft.playHitDie,
    hpMax: draft.hpMax,
    hpCurrent: draft.hpCurrent,
    constitutionScore: draft.abilities.con,
    characterLevel: totalCharacterLevel(classes),
    inventory: draft.inventory,
    weapons: draft.weapons,
  }
}

function mergeBackground(draft: WorkingDraft, slice: BackgroundGrantDraftSlice): WorkingDraft {
  return {
    ...draft,
    identity: slice.identity,
    skills: slice.skills,
    inventory: slice.inventory,
    textBlocks: slice.textBlocks,
    weapons: slice.weapons,
    backgroundGrant: slice.backgroundGrant,
  }
}

function mergeRace(draft: WorkingDraft, slice: RaceGrantDraftSlice): WorkingDraft {
  return {
    ...draft,
    identity: slice.identity,
    skills: slice.skills,
    abilities: slice.abilities,
    speed: slice.speed,
    climbSpeed: slice.climbSpeed,
    swimSpeed: slice.swimSpeed,
    flySpeed: slice.flySpeed,
    textBlocks: slice.textBlocks,
    weapons: slice.weapons,
    spells: slice.spells,
    raceGrant: slice.raceGrant,
    raceGrantPicks: slice.raceGrant ? slice.raceGrantPicks : null,
  }
}

function featSlice(draft: WorkingDraft, totalLevel: number): FeatGrantDraftSlice {
  return {
    abilities: draft.abilities,
    saves: draft.saves,
    skills: draft.skills,
    speed: draft.speed,
    hpMax: draft.hpMax,
    hpCurrent: draft.hpCurrent,
    featGrants: draft.featGrants,
    identity: {
      languages: draft.identity.languages,
      tools: draft.identity.tools,
      armor: draft.identity.armor,
      weapons: draft.identity.weapons,
    },
    textBlocks: draft.textBlocks,
    resources: draft.resources,
    spells: draft.spells,
    totalLevel,
  }
}

function mergeFeat(draft: WorkingDraft, slice: FeatGrantDraftSlice): WorkingDraft {
  return {
    ...draft,
    abilities: slice.abilities,
    saves: slice.saves,
    skills: slice.skills,
    speed: slice.speed,
    hpMax: slice.hpMax,
    hpCurrent: slice.hpCurrent,
    featGrants: slice.featGrants,
    resources: slice.resources,
    textBlocks: slice.textBlocks,
    spells: slice.spells,
    identity: {
      ...draft.identity,
      languages: slice.identity.languages,
      tools: slice.identity.tools,
      armor: slice.identity.armor,
      weapons: slice.identity.weapons,
    },
  }
}

function mergeClass(draft: WorkingDraft, slice: ClassGrantDraftSlice): WorkingDraft {
  return {
    ...draft,
    identity: slice.identity,
    saves: slice.saves,
    skills: slice.skills,
    classGrants: slice.classGrants,
    playHitDie: slice.playHitDie,
    hpMax: slice.hpMax,
    hpCurrent: slice.hpCurrent,
    inventory: slice.inventory,
    weapons: slice.weapons,
  }
}

function serializeSheet(input: {
  draft: WorkingDraft
  classes: ClassLevelEntry[]
  featurePicks: FeaturePicksState
  classAsi: AppliedClassAsi[]
  spells: SpellsState
  state: CreatePipelineState
  raceCatalogId: string | null
  backgroundCatalogId: string | null
  raceName: string | null
}): Record<string, unknown> {
  const { draft, classes, state } = input
  const sheet: Record<string, unknown> = {}
  const primary = classes[0]
  const totalLevel = totalCharacterLevel(classes)
  const identityForSave: IdentityExtras = {
    ...draft.identity,
    subclassName: primary?.subclass_name ?? draft.identity.subclassName,
    background: state.background?.nameRu ?? draft.identity.background,
    gender: state.gender ?? draft.identity.gender,
    experience: xpToReachLevel(totalLevel),
  }
  const identityExtras = identityExtrasToSheet(identityForSave)
  const identity: Record<string, unknown> = {
    ...identityExtras.identityPatch,
    race_catalog_id: input.raceCatalogId,
    background_catalog_id: input.backgroundCatalogId,
    class_catalog_id: primary?.catalog_id ?? state.classRef?.id ?? null,
  }
  sheet.identity = identity
  Object.assign(sheet, classLevelsToSheet(classes))
  sheet.class_grants = draft.classGrants
  sheet.subclass_grants = draft.subclassGrants
  sheet.subclass_transitions = draft.subclassTransitions
  sheet.race_grant = draft.raceGrant
    ? {
        ...draft.raceGrant,
        ...(draft.raceGrantPicks ? { picks: draft.raceGrantPicks } : {}),
      }
    : null
  sheet.background_grant = draft.backgroundGrant
  sheet.feat_grants = draft.featGrants
  if (draft.passiveHpBonuses) {
    sheet.passive_hp_bonuses = draft.passiveHpBonuses
  }
  sheet.companions = draft.companions
  sheet.feature_picks = featurePicksToSheet(input.featurePicks)
  sheet.class_asi = input.classAsi

  const abilities: Record<string, unknown> = {}
  const saves: Record<string, unknown> = {}
  for (const key of ABILITY_KEYS) {
    abilities[key] = { score: draft.abilities[key] }
    saves[key] = { is_proficient: draft.saves[key] }
  }
  sheet.abilities = abilities
  sheet.saves = saves

  const skills: Record<string, unknown> = {}
  for (const skill of SKILL_DEFS) {
    const current = draft.skills[skill.key] ?? {
      is_proficient: false,
      is_expertise: false,
    }
    skills[skill.key] = {
      base_stat: skill.base,
      is_proficient: current.is_proficient,
      is_expertise: current.is_expertise,
    }
  }
  sheet.skills = skills

  const hitDiceByClass = syncHitDicePools({ classes })
  // Seed class + race pools at create (ki, breath weapon, …). Leaving
  // resources [] made FTD breath look «spent» and delayed Shadow Arts until open.
  const createSubclassSlugByEntryId: Record<string, string> = {}
  for (const grant of draft.subclassGrants) {
    if (grant.classEntryId && grant.slug) {
      createSubclassSlugByEntryId[grant.classEntryId] = grant.slug
    }
  }
  const createUnlocked = unlockFeaturesForClasses({
    classes,
    characterLevel: totalLevel,
    abilities: draft.abilities,
    subclassSlugByEntryId: createSubclassSlugByEntryId,
  })
  const createClassSlugByEntryId: Record<string, string | null> = {}
  for (const row of classes) {
    createClassSlugByEntryId[row.id] = resolveClassFeatureSlug(row.name)
  }
  let createDesired = desiredResourcesFromFeatures({
    features: createUnlocked,
    characterLevel: totalLevel,
    abilities: draft.abilities,
    classSlugByEntryId: createClassSlugByEntryId,
    featurePicks: input.featurePicks,
  })
  createDesired = appendDragonbornBreathResources({
    desired: createDesired,
    raceSlug: draft.raceGrant?.slug ?? null,
    ancestryId: draft.raceGrant?.ancestryId ?? null,
    characterLevel: totalLevel,
    proficiencyBonus: proficiencyBonusForTotalLevel(totalLevel),
    ftdAllowed: null,
  })
  const createResources = syncFeatureResources([], createDesired)
  for (const row of draft.resources) {
    if (createResources.some((item) => item.id === row.id)) continue
    createResources.push(row)
  }
  const play: PlayState = withSyncedHitDiceSummary({
    conditions: [],
    exhaustion: 0,
    resources: createResources,
    hpTemp: 0,
    hitDie: draft.playHitDie,
    hitDiceCurrent: totalLevel,
    hitDiceByClass,
    isDying: false,
    deathSuccesses: 0,
    deathFails: 0,
    concentration: null,
    effects: [],
    turnEconomy: emptyTurnEconomy(),
  })
  const playSheet = playToSheet(play)

  const raceSpeed = draft.raceGrant?.speed ?? draft.speed
  const classSpeedBonus = classWalkSpeedBonusFt({
    classes,
    wearingHeavyArmor: false,
    wearingArmorOrShield: false,
    // 2014 create pipeline — never bake 2024 Roving into stored speed.
    rulesEdition: '2014',
  })
  const classSpeedBonusMax = classSpeedBonus
  const featSpeedBonus = sumFeatSpeedBonus(draft.featGrants)
  const resolvedSpeed = resolveWalkSpeedFt({
    storedSpeed: draft.speed,
    raceSpeed,
    classBonusFt: classSpeedBonus,
    classBonusFtMax: classSpeedBonusMax,
    featBonusFt: featSpeedBonus,
  })

  const combat: Record<string, unknown> = {
    hp_current: draft.hpCurrent,
    hp_max: draft.hpMax,
    ac: null,
    speed: resolvedSpeed,
    climb_speed: draft.climbSpeed,
    swim_speed: draft.swimSpeed,
    fly_speed: draft.flySpeed,
    initiative: null,
    inspiration: false,
    darkvision: identityExtras.combatPatch.darkvision,
    ...playSheet.combatPatch,
  }
  sheet.combat = combat
  sheet.resources = playSheet.resources

  sheet.proficiency = {
    bonus: proficiencyBonusForTotalLevel(totalLevel),
    armor: identityExtras.proficiencyPatch.armor,
    weapons: identityExtras.proficiencyPatch.weapons,
    languages: identityExtras.proficiencyPatch.languages,
    tools: identityExtras.proficiencyPatch.tools,
  }
  sheet.weapons = draft.weapons
  Object.assign(sheet, inventoryToSheet(draft.inventory))
  Object.assign(sheet, spellsToSheet(input.spells))
  Object.assign(sheet, textBlocksToSheet(draft.textBlocks))

  sheet.create_pipeline = {
    version: CREATE_PIPELINE_VERSION,
    step: state.step,
    abilityMethod: state.abilityMethod,
    baseAbilities: state.baseAbilities,
    hpChoices: state.hpChoices,
    characterName: state.characterName,
    gender: state.gender,
    classEntryId: state.classEntryId,
    background: state.background,
    classRef: state.classRef,
    race: state.race,
    subrace: state.subrace,
    feat: state.feat,
    featSetup: state.featSetup,
    featAcknowledged: state.featAcknowledged,
    backgroundSetup: state.backgroundSetup,
    raceSetup: state.raceSetup,
    classGrantPicks: state.classGrantPicks,
    subclassSetups: state.subclassSetups,
    featurePicks: state.featurePicks,
    classAsi: state.classAsi,
  }

  return sheet
}

/**
 * Build a full sheet from create-pipeline state by re-applying grants
 * onto empty draft slices (background → race → class), then HP / levels / picks.
 */
export async function applyPipelineToSheet(input: {
  state: CreatePipelineState
  featurePicks?: FeaturePicksState
  classAsi?: AppliedClassAsi[]
  spells?: SpellsState
  catalog?: PipelineApplyCatalogCache
  /** Campaign «черты разрешены». Default true when create is outside a lobby. */
  featsAllowed?: boolean
}): Promise<PipelineApplyResult> {
  const state = input.state
  const primaryClassEntryId = resolvePipelinePrimaryClassEntryId({
    classEntryId: state.classEntryId,
    classes: state.classes,
  })
  const classes = state.classes.map((row) =>
    row.id === primaryClassEntryId && state.classRef
      ? {
          ...row,
          name: state.classRef.nameRu || row.name,
          catalog_id: state.classRef.id || row.catalog_id,
        }
      : row,
  )
  const draft = createWorkingDraft(state.baseAbilities)

  // 1) Background
  const bgSetup = state.backgroundSetup
  const bgEntry = await resolveCatalogEntry({
    kind: 'background',
    id: bgSetup?.entry.id ?? state.background?.id,
    slug: bgSetup?.entry.slug ?? state.background?.slug,
    snapshot: bgSetup?.entry ?? null,
    cache: input.catalog?.backgrounds,
  })
  if (bgEntry) {
    const picks = normalizeBackgroundPicks(
      bgSetup?.picks ?? asRecord(state.sheetDraft.background_grant).picks,
    )
    const applied = applyBackgroundGrantToDraft({
      draft: backgroundSlice(draft),
      selected: bgEntry,
      picks,
    })
    if (applied) Object.assign(draft, mergeBackground(draft, applied.draft))
    draft.identity = {
      ...draft.identity,
      background: state.background?.nameRu || bgEntry.name_ru,
      backgroundSlug: bgEntry.slug,
    }
  }

  // 2) Race
  const raceSetup = state.raceSetup
  const raceId = raceSetup?.entry.id ?? state.subrace?.id ?? state.race?.id
  const raceSlug = raceSetup?.entry.slug ?? state.subrace?.slug ?? state.race?.slug
  const raceEntry = await resolveCatalogEntry({
    kind: 'race',
    id: raceId,
    slug: raceSlug,
    snapshot: raceSetup?.entry ?? null,
    cache: input.catalog?.races,
  })
  // Live catalog may have corrected natural_weapons after the create snapshot froze.
  const liveRaceEntry = await resolveCatalogEntry({
    kind: 'race',
    id: raceId,
    slug: raceSlug,
    snapshot: null,
    cache: input.catalog?.races,
  })
  if (raceEntry) {
    const basePicks = normalizeRacePicks(
      raceSetup?.picks ?? asRecord(state.sheetDraft.race_grant).picks,
    )
    const featCatalogId =
      state.featSetup?.entry.id ?? state.feat?.id ?? basePicks.featCatalogId
    const picks: RaceGrantPicks = {
      ...basePicks,
      featCatalogId,
    }
    const applied = applyRaceGrantToDraft({
      draft: raceSlice(draft),
      selected: raceEntry,
      picks,
      characterLevel: totalCharacterLevel(classes),
      hasCasterClass: characterHasCasterClass(classes),
      // Feat package is applied below from the dedicated pipeline step.
      requireFeat: false,
      featNameRu: state.featSetup?.entry.name_ru ?? state.feat?.nameRu ?? null,
    })
    if (applied) Object.assign(draft, mergeRace(draft, applied.draft))
    const liveDef = liveRaceEntry
      ? resolveRaceGrantDef({
          raceName: liveRaceEntry.name_ru,
          catalogSlug: liveRaceEntry.slug,
          catalogData: liveRaceEntry.data,
          nameRu: liveRaceEntry.name_ru,
        })
      : null
    if (liveDef?.naturalWeapons.length && draft.raceGrant) {
      draft.weapons = ensureRaceNaturalWeaponAttacks({
        weapons: draft.weapons,
        grant: draft.raceGrant,
        catalogWeapons: liveDef.naturalWeapons,
      })
      draft.raceGrant = {
        ...draft.raceGrant,
        naturalWeapons: liveDef.naturalWeapons,
      }
    }
  }

  // Ensure abilities = base + racial (race apply already added bonuses onto base).
  if (draft.raceGrant?.abilityBonuses) {
    draft.abilities = mergeRacialBonuses(
      state.baseAbilities,
      draft.raceGrant.abilityBonuses,
    ) as Record<AbilityKey, number>
  } else {
    draft.abilities = { ...state.baseAbilities } as Record<AbilityKey, number>
  }

  // Race feat package after ability reset so feat ASI is not wiped.
  if (state.featSetup && raceEntry) {
    const grant: AppliedFeatGrant = {
      id: newFeatGrantId(),
      featCatalogId: state.featSetup.entry.id,
      slug: state.featSetup.entry.slug,
      nameRu: state.featSetup.entry.name_ru,
      source: {
        kind: 'race',
        raceCatalogId: raceEntry.id,
        raceSlug: raceEntry.slug,
      },
      applied: state.featSetup.applied,
      picks: state.featSetup.picks,
    }
    Object.assign(
      draft,
      mergeFeat(
        draft,
        applyFeatGrantToDraft({
          draft: featSlice(draft, totalCharacterLevel(classes)),
          grant,
        }),
      ),
    )
    const featName = state.featSetup.entry.name_ru.trim()
    if (featName && draft.raceGrant) {
      const note = draft.raceGrant.featNoteRu?.trim() ?? ''
      let traits = draft.raceGrant.traitsText
      if (note && traits.includes(note)) {
        traits = traits.replace(note, `Черта: ${featName}.`)
      } else if (!traits.includes(`Черта: ${featName}`)) {
        traits = `${traits} Черта: ${featName}.`.trim()
      }
      const cards = draft.raceGrant.traitCards.some((card) => card.id === 'race_feat')
        ? draft.raceGrant.traitCards
        : [
            ...draft.raceGrant.traitCards,
            {
              id: 'race_feat',
              nameRu: featName,
              summaryRu: 'Черта, выбранная при создании расы.',
            },
          ]
      draft.raceGrant = { ...draft.raceGrant, traitsText: traits, traitCards: cards }
    }
  }

  // 3) Class grants (primary start, others multiclass)
  const classPicksByEntry = readStoredClassPicks(state)
  for (let index = 0; index < classes.length; index += 1) {
    const row = classes[index]!
    if (!row.name.trim() || row.level <= 0) continue
    const mode: 'start' | 'multiclass' =
      row.id === primaryClassEntryId ? 'start' : 'multiclass'
    const catalog = await resolveCatalogEntry({
      kind: 'class',
      id: row.catalog_id,
      slug:
        state.classRef && row.id === primaryClassEntryId ? state.classRef.slug : null,
      cache: input.catalog?.classes,
    })
    const picks = classPicksByEntry[row.id] ?? emptyClassGrantPicks()
    const applied = applyClassGrantToDraft({
      draft: classSlice(draft, classes),
      classEntryId: row.id,
      className: row.name,
      mode,
      picks,
      catalogSlug:
        catalog?.slug ?? (row.id === primaryClassEntryId ? state.classRef?.slug : null),
      catalogData: catalog?.data ?? null,
    })
    if (applied) Object.assign(draft, mergeClass(draft, applied.draft))
  }

  // 4) Subclass grants (after class grants)
  const maxSpellLevelForCreate = highestSpellSlotLevelForClasses(classes)
  const classEntryIds = new Set(classes.map((row) => row.id))
  for (const row of classes) {
    const setup = state.subclassSetups?.[row.id]
    if (!setup) continue
    if (!classEntryIds.has(row.id)) continue
    const entry = snapshotToEntry(setup.entry, 'subclass')
    const def = resolveSubclassDefFromCatalog({
      nameRu: entry.name_ru,
      slug: entry.slug,
      catalogData: entry.data,
    })
    if (!def) {
      draft.identity = {
        ...draft.identity,
        subclassName:
          row.id === primaryClassEntryId
            ? entry.name_ru
            : draft.identity.subclassName,
      }
      continue
    }

    if (setup.changeMode === 'future_only' && setup.previousEntry) {
      const previousEntry = snapshotToEntry(setup.previousEntry, 'subclass')
      const previousDef = resolveSubclassDefFromCatalog({
        nameRu: previousEntry.name_ru,
        slug: previousEntry.slug,
        catalogData: previousEntry.data,
      })
      if (previousDef) {
        const retained = applySubclassGrantToDraft({
          draft: subclassSlice(draft),
          classEntryId: row.id,
          catalogId: previousEntry.id,
          def: previousDef,
          picks: normalizeSubclassPicks(setup.previousPicks ?? { values: {} }),
          changeMode: 'initial',
          classLevel: row.level,
          maxSpellLevel: maxSpellLevelForCreate,
        })
        if (retained) Object.assign(draft, mergeSubclass(draft, retained.draft))
      }
      const swapped = applySubclassGrantToDraft({
        draft: subclassSlice(draft),
        classEntryId: row.id,
        catalogId: entry.id,
        def,
        picks: normalizeSubclassPicks(setup.picks),
        changeMode: 'future_only',
        classLevel: row.level,
        changedAtClassLevel: setup.changedAtClassLevel ?? row.level,
        previousNameRu: previousEntry.name_ru,
        previousCatalogId: previousEntry.id,
        previousSlug: previousEntry.slug,
        previousDef: previousDef ?? null,
        maxSpellLevel: maxSpellLevelForCreate,
      })
      if (swapped) Object.assign(draft, mergeSubclass(draft, swapped.draft))
    } else {
      const applied = applySubclassGrantToDraft({
        draft: subclassSlice(draft),
        classEntryId: row.id,
        catalogId: entry.id,
        def,
        picks: normalizeSubclassPicks(setup.picks),
        changeMode: setup.changeMode === 'replace_all' ? 'replace_all' : 'initial',
        classLevel: row.level,
        maxSpellLevel: maxSpellLevelForCreate,
      })
      if (applied) Object.assign(draft, mergeSubclass(draft, applied.draft))
    }
  }

  {
    const reconciled = reconcileClericStartingGearAfterSubclass({
      draft: classSlice(draft, classes),
      classPicksByEntry,
      primaryClassEntryId,
    })
    draft.inventory = reconciled.inventory
    draft.weapons = reconciled.weapons
  }

  // 5) Feature picks / class ASI / expertise
  let featurePicks =
    input.featurePicks ??
    state.featurePicks ??
    readFeaturePicks(state.sheetDraft.feature_picks) ??
    emptyFeaturePicks()

  // Battle Master: subclass setup maneuvers_3 → combat_superiority feature_picks
  for (const row of classes) {
    const setup = state.subclassSetups?.[row.id]
    const fromSetup = setup
      ? extractManeuverIdsFromSubclassPicks(normalizeSubclassPicks(setup.picks))
      : []
    const grant = draft.subclassGrants.find((item) => item.classEntryId === row.id)
    const fromGrant = grant ? extractManeuverIdsFromSubclassGrant(grant) : []
    const maneuverIds = fromSetup.length ? fromSetup : fromGrant
    featurePicks = bridgeManeuversIntoFeaturePicks({
      featurePicks,
      classEntryId: row.id,
      maneuverIds,
      mode: 'merge_missing',
    })
    const styleFromSetup = setup
      ? swordsFightingStyleFromSubclassPicks(normalizeSubclassPicks(setup.picks))
      : null
    featurePicks = bridgeSwordsFightingStyle({
      featurePicks,
      classEntryId: row.id,
      styleId: styleFromSetup ?? (grant ? swordsFightingStyleFromGrant(grant) : null),
    })
    const totemValues = setup
      ? normalizeSubclassPicks(setup.picks).values
      : grant?.picks
    featurePicks = bridgeTotemSpiritPick({
      featurePicks,
      classEntryId: row.id,
      values: totemValues,
    })
    const setupEntry = setup?.entry
    const originSlug =
      (typeof setupEntry?.slug === 'string' && setupEntry.slug) ||
      row.subclass_name ||
      null
    if (originSlug && setup?.picks) {
      featurePicks = bridgeOriginPicks({
        featurePicks,
        classEntryId: row.id,
        subclassSlug: originSlug,
        grantPicks: normalizeSubclassPicks(setup.picks),
      })
    }
  }
  featurePicks = dropDuplicateFightingStyles(featurePicks)

  const classAsi =
    input.classAsi ??
    (Array.isArray(state.classAsi) && state.classAsi.length
      ? state.classAsi
      : readClassAsiLedger(state.sheetDraft.class_asi))

  // ASI score bumps + ASI→feat packages chosen in GuidedWizard (stored on sheetDraft).
  // If the grant was dropped (older create bug), rebuild a no-pick package from catalog.
  const asiFeatGrants = readFeatGrantLedger(state.sheetDraft.feat_grants).filter(
    (row) => row.source.kind === 'asi',
  )
  const totalLevelForFeats = totalCharacterLevel(classes)
  for (const entry of classAsi) {
    draft.abilities = applyClassAsiBonuses(draft.abilities, entry.bonuses)
    const resolution = entry.resolution
    if (resolution.kind !== 'feat') continue
    let grant =
      asiFeatGrants.find((row) => row.id === resolution.featGrantId) ??
      asiFeatGrants.find(
        (row) =>
          row.featCatalogId === resolution.featCatalogId &&
          row.source.kind === 'asi' &&
          row.source.classEntryId === entry.classEntryId &&
          row.source.featureId === entry.featureId,
      ) ??
      null
    if (!grant) {
      const featEntry = await resolveCatalogEntry({
        kind: 'feat',
        id: resolution.featCatalogId,
        slug: resolution.featSlug,
        cache: input.catalog?.feats,
      })
      if (featEntry) {
        grant = buildAsiFeatGrantFromCatalog({
          entry,
          catalogEntry: featEntry,
          characterLevel: totalLevelForFeats,
        })
      }
    }
    if (!grant) continue
    if (draft.featGrants.some((row) => row.id === grant.id)) continue
    Object.assign(
      draft,
      mergeFeat(
        draft,
        applyFeatGrantToDraft({
          draft: featSlice(draft, totalLevelForFeats),
          grant,
        }),
      ),
    )
  }

  const subclassSlugByEntryId: Record<string, string> = {}
  for (const grant of draft.subclassGrants) {
    if (grant.classEntryId && grant.slug) {
      subclassSlugByEntryId[grant.classEntryId] = grant.slug
    }
  }
  for (const [entryId, setup] of Object.entries(state.subclassSetups ?? {})) {
    // Active slug is the selected setup entry (may differ from retained grant on future_only).
    if (setup.entry.slug) subclassSlugByEntryId[entryId] = setup.entry.slug
  }
  const subclassTransitionByEntryId: Record<
    string,
    { mode: 'future_only'; changedAtClassLevel: number; previousSlug: string; previousNameRu?: string }
  > = {}
  for (const transition of draft.subclassTransitions) {
    if (transition.mode !== 'future_only') continue
    subclassTransitionByEntryId[transition.classEntryId] = {
      mode: 'future_only',
      changedAtClassLevel: transition.changedAtClassLevel,
      previousSlug: transition.previousSlug,
      previousNameRu: transition.previousNameRu,
    }
    if (transition.activeSlug) {
      subclassSlugByEntryId[transition.classEntryId] = transition.activeSlug
    }
  }
  const unlocked = unlockFeaturesForClasses({
    classes,
    characterLevel: totalCharacterLevel(classes),
    abilities: draft.abilities,
    subclassSlugByEntryId,
    subclassTransitionByEntryId,
  })
  for (const row of classes) {
    const setup = state.subclassSetups?.[row.id]
    const grant = draft.subclassGrants.find((item) => item.classEntryId === row.id)
    if (!setup && !grant) continue
    const grantPicks = setup
      ? normalizeSubclassPicks(setup.picks)
      : { values: grant?.picks ?? {} }
    featurePicks = bridgeSubclassCatalogPicksToFeaturePicks({
      featurePicks,
      classEntryId: row.id,
      grantPicks,
      unlocked,
    })
  }
  const persuasionFromOtherSources = [
    ...draft.classGrants.map((row) => row.skills),
    draft.backgroundGrant?.skills,
    draft.raceGrant?.skills,
    ...draft.featGrants.map((row) => row.applied.skills),
    ...draft.subclassGrants.map((row) => row.skills),
  ].some((list) => list?.includes('persuasion'))
  const fighterPlan = fighterSkillAndLanguageGrants({
    features: unlocked,
    featurePicks,
    persuasionFromOtherSources,
  })
  for (const key of fighterPlan.skills) {
    const current = draft.skills[key] ?? { is_proficient: false, is_expertise: false }
    draft.skills[key] = { ...current, is_proficient: true }
  }
  for (const name of fighterPlan.languages) {
    if (
      draft.identity.languages.some(
        (item) => item.trim().toLowerCase() === name.toLowerCase(),
      )
    ) {
      continue
    }
    draft.identity.languages = [...draft.identity.languages, name]
  }
  draft.skills = syncSkillsExpertiseFromPicks({
    skills: draft.skills,
    featurePicks,
    expertiseKeys: listUnlockedExpertiseKeys(unlocked),
    alsoExpertiseSkillIds: [
      ...knowledgeBlessingSkillIds(draft.subclassGrants),
      ...featureLockedExpertiseSkillIds(unlocked),
      ...fighterPlan.expertise,
      ...draft.featGrants.flatMap((row) => row.applied.expertiseSkills ?? []),
    ],
  })

  // 6) HP from pipeline choices (override class L1 max; after ASI so CON is final)
  const draconicResilience = Object.values(state.subclassSetups ?? {}).some((setup) =>
    subclassIsDraconicBloodline(setup),
  )
  const dwarvenToughness = hasDwarvenToughness(draft.raceGrant?.slug)
  const hp = computeHpFromChoices({
    classes,
    primaryClassEntryId,
    hpChoices: state.hpChoices,
    constitutionScore: draft.abilities.con,
    draconicResilience,
    dwarvenToughness,
  })
  draft.hpMax = hp
  draft.hpCurrent = hp
  const featHp = sumFeatHpPerLevel(draft.featGrants) * totalCharacterLevel(classes)
  if (featHp > 0) {
    draft.hpMax += featHp
    draft.hpCurrent += featHp
  }
  draft.passiveHpBonuses = expectedPassiveHpBonuses({
    classes,
    draconicResilience,
    raceSlug: draft.raceGrant?.slug ?? null,
  })

  // Background origin feat after HP so Tough can raise the stored maximum.
  if (input.featsAllowed !== false && bgEntry) {
    const slugs = grantedFeatSlugsFromCatalog(bgEntry)
    const stored = state.backgroundFeatSetup
    const storedSlug = stored?.entry.slug?.trim() ?? ''
    let grant: AppliedFeatGrant | null = null
    if (stored && slugs.includes(storedSlug)) {
      grant = {
        id: newFeatGrantId(),
        featCatalogId: stored.entry.id,
        slug: stored.entry.slug,
        nameRu: stored.entry.name_ru,
        source: { kind: 'background', backgroundSlug: bgEntry.slug },
        applied: stored.applied,
        picks: stored.picks,
      }
    } else if (slugs.length === 1) {
      const featRows =
        input.catalog?.feats ??
        (await listCatalogEntries({ kind: 'feat', edition: '2014' }).catch(
          () => [] as CatalogEntry[],
        ))
      const featEntry = findFeatCatalogEntry(featRows, slugs[0]!)
      if (featEntry) {
        const auto = buildChoicelessBackgroundFeatSetup({
          entry: featEntry,
          characterLevel: totalCharacterLevel(classes),
        })
        if (auto) {
          grant = {
            id: newFeatGrantId(),
            featCatalogId: featEntry.id,
            slug: featEntry.slug,
            nameRu: featEntry.name_ru,
            source: { kind: 'background', backgroundSlug: bgEntry.slug },
            applied: auto.applied,
            picks: auto.picks,
          }
        } else {
          const def = featGrantDefFromCatalog({
            slug: featEntry.slug,
            nameRu: featEntry.name_ru,
            data: featEntry.data,
          })
          if (def && !featGrantNeedsPlayerChoices(def)) {
            const picks = emptyFeatPicks()
            grant = {
              id: newFeatGrantId(),
              featCatalogId: featEntry.id,
              slug: featEntry.slug,
              nameRu: featEntry.name_ru,
              source: { kind: 'background', backgroundSlug: bgEntry.slug },
              applied: buildAppliedFeatPackage({
                def,
                picks,
                characterLevel: totalCharacterLevel(classes),
              }),
              picks,
            }
          }
        }
      }
    }
    if (grant && !draft.featGrants.some((row) => row.slug === grant!.slug)) {
      Object.assign(
        draft,
        mergeFeat(
          draft,
          applyFeatGrantToDraft({
            draft: featSlice(draft, totalCharacterLevel(classes)),
            grant,
          }),
        ),
      )
    }
  }

  // 7) Spells merge — re-inject race + feat + subclass rows from draft
  // (player/sheetDraft known must not drop Magic Initiate etc.).
  const spells =
    input.spells ??
    (state.sheetDraft.spells ? readSpells({ spells: state.sheetDraft.spells }) : draft.spells)
  const subclassGrantedIds = new Set(
    draft.subclassGrants.flatMap((row) => row.grantedSpellIds ?? []),
  )
  const mergedSpells: SpellsState = mergeCreatePipelineSpells({
    playerSpells: spells,
    draftSpells: draft.spells,
    subclassGrantedIds,
  })

  // Keep slots / max_prepared aligned with class levels (create has no SpellsPanel effect).
  const subclassCasters = draft.subclassGrants
    .filter((row) => row.caster?.progression === 'third')
    .map((row) => ({
      classEntryId: row.classEntryId,
      progression: 'third' as const,
      ability: row.caster?.ability ?? null,
    }))
  const castingSuggestion = suggestSpellcastingFromClasses({
    classes,
    abilityModFor: (ability) => abilityModifier(draft.abilities[ability] ?? 10),
    subclassCasters,
  })
  let finalSpells: SpellsState =
    castingSuggestion && castingSuggestion.progression !== 'none'
      ? {
          ...mergedSpells,
          ...applySpellcastingSuggestion(mergedSpells, castingSuggestion),
        }
      : mergedSpells

  // Domain/oath spells must match final slot table (create applies subclass before slots).
  {
    const slotCap = highestSpellSlotLevel(finalSpells.slots, finalSpells.pact_slots)
    const classLevelByEntryId: Record<string, number> = {}
    for (const row of classes) {
      classLevelByEntryId[row.id] = row.level
    }
    const synced = syncSubclassAlwaysPreparedSpells({
      draft: {
        ...subclassSlice(draft),
        spells: finalSpells,
      },
      maxSpellLevel: slotCap,
      classLevelByEntryId,
    })
    Object.assign(draft, mergeSubclass(draft, synced))
    finalSpells = synced.spells
  }

  {
    const subclassSlugByEntryId: Record<string, string | null> = {}
    for (const grant of draft.subclassGrants ?? []) {
      subclassSlugByEntryId[grant.classEntryId] = grant.slug
    }
    const originSync = syncSorcererOriginSpells({
      spells: finalSpells,
      classes: classes.map((row) => ({
        id: row.id,
        name: row.name,
        level: row.level,
        subclass_name: row.subclass_name ?? '',
      })),
      subclassSlugByEntryId,
      featurePicks,
      subclassGrants: draft.subclassGrants ?? [],
    })
    if (originSync.changed) {
      finalSpells = originSync.spells
      featurePicks = originSync.featurePicks
      draft.spells = originSync.spells
      draft.subclassGrants = originSync.subclassGrants
    }
  }

  // Wildfire circle spells (TCoE): always-prepared as druid even if grant snapshot was empty.
  {
    const subclassSlugByEntryId: Record<string, string | null> = {}
    for (const grant of draft.subclassGrants ?? []) {
      subclassSlugByEntryId[grant.classEntryId] = grant.slug
    }
    const synced = syncDruidCircleSpells({
      spells: finalSpells,
      classes,
      subclassSlugByEntryId,
      featurePicks,
      subclassGrants: draft.subclassGrants,
    })
    if (synced.changed) {
      finalSpells = synced.spells
      draft.spells = synced.spells
    }
  }

  // Slice C: bind / ensure physical spellbook on final persist (same contract as mid-create).
  {
    const hasWizard = classes.some(
      (row) =>
        isWizardClassName(row.name) ||
        (input.catalog?.classes ?? []).some(
          (cat) =>
            cat.id === row.catalog_id && cat.slug.toLowerCase() === 'wizard',
        ),
    )
    if (hasWizard && !draft.inventory.items.some(isSpellbookInventoryItem)) {
      draft.inventory = ensureBlankSpellbookInInventory(draft.inventory).inventory
    }
    const spellsForBook = hasWizard
      ? forgetStaleSpellbookBinding(finalSpells, draft.inventory.items)
      : finalSpells
    const syncedBook = syncWizardSpellbookWithInventory({
      isWizard: hasWizard,
      spells: spellsForBook,
      items: draft.inventory.items,
    })
    finalSpells = syncedBook.spells
  }

  {
    const hasDruid = classes.some((row) => row.level > 0 && /друид|druid/i.test(row.name))
    const languages = withDruidicLanguage(draft.identity.languages ?? [], hasDruid)
    const weapons = reconcileDruidStartWeapons({
      classGrants: draft.classGrants,
      subclassWeaponKeys: (draft.subclassGrants ?? []).flatMap((grant) => grant.weaponKeys),
      weapons: draft.identity.weapons,
    })
    if (languages.changed || weapons.changed) {
      draft.identity = {
        ...draft.identity,
        languages: languages.languages,
        weapons: weapons.changed ? weapons.weapons : draft.identity.weapons,
      }
      if (weapons.changed) draft.classGrants = weapons.classGrants
    }
  }

  const raceName = state.subrace?.nameRu || state.race?.nameRu || null
  const className = formatClassSummary(classes) || null
  const name =
    state.characterName.trim() || state.classRef?.nameRu || 'Новый персонаж'
  const level = totalCharacterLevel(classes)

  const sheet = serializeSheet({
    draft,
    classes,
    featurePicks,
    classAsi,
    spells: finalSpells,
    state,
    raceCatalogId: raceEntry?.id ?? state.subrace?.id ?? state.race?.id ?? null,
    backgroundCatalogId: bgEntry?.id ?? state.background?.id ?? null,
    raceName,
  })

  return {
    sheet,
    name,
    level,
    class_name: className,
    race_name: raceName,
    hp: draft.hpMax ?? hp,
  }
}
