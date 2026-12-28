import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CreateCharacter2024Page } from './CreateCharacter2024Page'
import { RULES_EDITION_2024_OPEN } from '../shared/dnd/rulesEdition2024'
import {
  BackgroundSetupDialog,
  HomebrewBackgroundDialog,
  type BackgroundSetupConfirm,
} from '../features/characters/BackgroundSetupDialog'
import {
  RaceSetupDialog,
  type RaceSetupConfirm,
} from '../features/characters/RaceSetupDialog'
import {
  FeatSetupDialog,
  type FeatSetupResult,
} from '../features/characters/FeatSetupDialog'
import { CHARACTER_GENDER_LABELS } from '../shared/dnd/characterGender'
import { ClassSetupDialog } from '../features/characters/ClassSetupDialog'
import {
  GuidedWizardDialog,
  type GuidedFeatContext,
  type GuidedWizardSession,
} from '../features/characters/GuidedWizardDialog'
import { SubclassSetupDialog } from '../features/characters/SubclassSetupDialog'
import { SubclassChangeConfirmDialog } from '../features/characters/SubclassChangeConfirmDialog'
import { GrimoireDialog } from '../features/characters/GrimoireDialog'
import { PrepareSpellsDialog } from '../features/characters/PrepareSpellsDialog'
import { ABILITY_LABELS, ABILITY_NAMES, SKILL_DEFS } from '../features/characters/sheetTypes'
import {
  emptySubclassPicks,
  resolveSubclassDefFromCatalog,
  subclassNeedsSetupDialog,
} from '../features/characters/subclassEffects'
import { AbilitiesStep } from '../features/createPipeline/AbilitiesStep'
import { CatalogCardList } from '../features/createPipeline/CatalogCardList'
import {
  backgroundCardMeta,
  raceCardMeta,
} from '../features/createPipeline/catalogCardMeta'
import { CatalogDetailPanel } from '../features/createPipeline/CatalogDetailPanel'
import { V2DruidTceOptions } from '../features/createPipeline/V2DruidTceOptions'
import { CreatePipelineShell } from '../features/createPipeline/CreatePipelineShell'
import { CREATE_V2_EDITION_LOCK, createV2EditionLabel } from '../features/createPipeline/createV2Copy'
import { isV2Enabled } from '../features/v2shell/v2Flag'
import { createPipelinePhoneQuery } from '../features/createPipeline2024/useIsPhone'
import { EDITION_HINT, StepHint, useOnboardingState } from '../features/onboarding'
import { getMe } from '../shared/api/auth'
import { hydratePipelineFromSheet } from '../features/createPipeline/createPipelineSheet'
import { applyPipelineToSheet } from '../features/createPipeline/pipelineApply'
import {
  createDraftHasUsableSpellbook,
  materializeCreatePipelineGear,
  resolveBackgroundEntryForGear,
} from '../features/createPipeline/createPipelineGear'
import {
  clearPipelineState,
  loadOrCreatePipelineState,
  savePipelineState,
} from '../features/createPipeline/createPipelineStorage'
import { LevelingStep, ensureHpChoices } from '../features/createPipeline/LevelingStep'
import { resolveClassEntryIdForSubclassCommit } from '../features/createPipeline/resolveClassEntryIdForSubclass'
import {
  catalogSnapshot,
  createEmptyPipelineState,
  raceFeatNoteRu,
  raceNeedsFeatStep,
  raceRequiresCatalogFeat,
  stepIndex,
  visiblePipelineSteps,
  type CreatePipelineState,
  type CreatePipelineStepId,
} from '../features/createPipeline/createPipelineTypes'
import { listCatalogEntries, type CatalogEntry } from '../shared/api/catalog'
import { sortByRu } from '../shared/localeSortRu'
import {
  createCharacter,
  getCharacter,
  updateCharacter,
  type CharacterDetail,
} from '../shared/api/characters'
import { ApiRequestError } from '../shared/api/client'
import {
  getLobby,
  getLobbyInviteMeta,
  joinLobby,
} from '../shared/api/lobbies'
import { featAllowedByLobby } from '../shared/dnd/featPickerFilter'
import { filterCatalogByStartRules } from '../features/lobby/catalogStartRulesFilter'
import {
  normalizeCampaignRules,
  normalizeStartRules,
  sourceMatchesAllowed,
  summarizeStartRules,
  type CampaignRules,
  type StartRules,
} from '../features/lobby/campaignRules'
import type { AbilityMethod } from '../shared/dnd/pointBuy'
import {
  applyClassAsiBonuses,
  type AbilityKey,
  type AppliedClassAsi,
} from '../shared/dnd/classAsi'
import {
  proficiencyBonusForTotalLevel,
  resolveSubclassFeatureSlug,
  unlockFeaturesForClasses,
} from '../shared/dnd/classFeatures'
import {
  backgroundVariantsForRoot,
  isBackgroundComboboxRoot,
  resolveBackgroundGrantDef,
} from '../shared/dnd/backgroundGrants'
import {
  grantNeedsSetupDialog,
  packageForMode,
  resolveClassGrantDef,
  type ClassGrantPicks,
} from '../shared/dnd/classGrants'
import { hitDieForClass, resolveClassSlug } from '../shared/dnd/multiclassRules'
import { hitDieSides, type HitDie } from '../shared/dnd/hitDice'
import { createClassLevel, totalCharacterLevel } from '../shared/dnd/classLevels'
import { fightingStyleById } from '../shared/dnd/fightingStyles'
import { emptyPicks as emptyClassGrantPicks } from '../features/characters/classEffects'
import {
  syncSkillsExpertiseFromPicks,
  type SkillExpertiseState,
} from '../shared/dnd/expertise'
import {
  bridgeTotemSpiritPick,
  featureLockedExpertiseSkillIds,
} from '../shared/dnd/fighterArchetypeGrants'
import { bridgeOriginPicks } from '../shared/dnd/pack04SorcererWarlock'
import { bridgeSubclassCatalogPicksToFeaturePicks } from '../shared/dnd/bridgeSubclassCatalogPicks'
import { oathbreakerAlignmentWarning } from '../shared/dnd/paladin2014Features'
import type { AbilityScores } from '../shared/dnd/multiclassRules'
import {
  buildPendingWizardSteps,
  isSubclassGateFeature,
  isWizardClassName,
  listUnlockedExpertiseKeys,
  withWizardSpellbookPicksStep,
  type GuidedWizardStep,
} from '../shared/dnd/pendingFeatureChoices'
import { withClericCantripGainStep } from '../features/characters/clericCantripLevelUp'
import { withBlessedWarriorCantripStep } from '../features/characters/blessedWarriorWizard'
import {
  sanitizeFeaturePicksForPactBoons,
  syncPactTomeCantrips,
  withPactTomeCantripsStep,
} from '../features/characters/pactTomeEffects'
import {
  ensurePactTomeSpellCatalog,
  resolvePactTomeCantripFromOptions,
} from '../features/characters/PactTomeCantripsPicker'
import { spellOptionsForPactTomeCantrips } from '../shared/dnd/featSpellListOptions'
import {
  isPointBuyValid,
  isStandardArrayComplete,
  isManualScoresValid,
  isRollScoresValid,
  mergeRacialBonuses,
} from '../shared/dnd/pointBuy'
import {
  isRaceComboboxRoot,
  mergeAbilityBonuses,
  raceSubraceRequired,
  resolveRaceGrantDef,
} from '../shared/dnd/raceGrants'
import { catalogSourceChipLabel, catalogSourceLabelRu } from '../shared/dnd/catalogSourceLabelRu'
import {
  raceRequiresFeatPick,
  readFeatGrantLedger,
  featGrantDefFromCatalog,
  featPrerequisitesUnmet,
  ownedFeatEnumsFromLedger,
  type AppliedFeatGrant,
} from '../shared/dnd/featGrants'
import {
  backgroundFeatNeedsSetupDialog,
  buildChoicelessBackgroundFeatSetup,
  featsAllowedByCampaignRules,
  findFeatCatalogEntry,
  backgroundFeatPresetEnumIds,
  grantedFeatSlugsFromCatalog,
} from '../shared/dnd/backgroundFeatGrant'
import type {
  SubclassChangeMode,
  SubclassGrantDef,
  SubclassGrantPicks,
} from '../shared/dnd/subclassGrants'
import {
  bridgeSwordsFightingStyle,
  swordsFightingStyleFromSubclassPicks,
} from '../shared/dnd/swordsFightingStyleBridge'
import {
  emptyFeaturePicks,
  featurePicksToSheet,
  getFeaturePick,
  getFeaturePickList,
  listFightingStyleIds,
  type FeaturePicksState,
} from '../shared/dnd/featurePicks'
import {
  bridgeManeuversIntoFeaturePicks,
  extractManeuverIdsFromSubclassPicks,
} from '../shared/dnd/battleMasterManeuverBridge'
import { EMPTY_ARMOR } from '../features/characters/identity'
import { abilityModifier } from '../features/characters/sheetTypes'
import {
  addCatalogSpellToKnown,
  countLearnedCantrips,
  countLearnedCantripsForSlug,
  countLearnedLeveled,
  countLearnedLeveledForSlug,
  countPreparedLeveled,
  ensureKnownSpellsReady,
  isKnownSpellcastingMode,
  readSpells,
  spellsToSheet,
  type SpellsState,
} from '../features/characters/spells'
import { syncSorcererOriginSpells } from '../features/characters/sorcererOriginSpells'
import { subclassCatalogSourceBadge } from '../shared/dnd/subclassCatalogLabel'
import {
  pruneSubclassSetupsForClasses,
  resetSpellsForClassChange,
} from '../features/createPipeline/createPipelineMagicReset'
import {
  formatNamedCantripBudgets,
  resolveSpellLearnBudgets,
  totalCantripsBudget,
} from '../shared/dnd/castProfiles'
import {
  applySpellcastingSuggestion,
  classLevelOffersSpellPicks,
  maxSpellLevelForClassAlone,
  resolveSpellLearnBudget,
  suggestSpellcastingFromClasses,
} from '../shared/dnd/casterProgression'
import type { RacialSpellAbility } from '../shared/dnd/spells'
import { remainingFreeSpellbookSlots } from '../shared/dnd/wizardSpellbook'
import { inventoryToSheet, readInventory } from '../features/characters/inventory'
import { Button, Stack, Text, Toast } from '../ui'

const CASTER_NAME_RE =
  /бард|жрец|друид|паладин|следопыт|чародей|колдун|волшебник|изобретатель|артефактор/i

const CUSTOM_BACKGROUND_CARD_ID = 'custom-background'

function catalogRef(entry: CatalogEntry) {
  return { id: entry.id, slug: entry.slug, nameRu: entry.name_ru }
}

function averageHitFace(die: HitDie): number {
  return Math.floor(hitDieSides(die) / 2) + 1
}

function formatCreateSlotBrief(slots: Record<string, { max?: number } | undefined>): string {
  const parts: string[] = []
  for (let level = 1; level <= 9; level += 1) {
    const max = slots[String(level)]?.max ?? 0
    if (max > 0) parts.push(`${level}×${max}`)
  }
  return parts.length ? parts.join(' · ') : 'нет ячеек'
}

function formatCreateHpBrief(input: {
  classes: CreatePipelineState['classes']
  primaryClassEntryId: string
  hpChoices: CreatePipelineState['hpChoices']
  constitutionScore: number
}): string {
  const conMod = abilityModifier(input.constitutionScore)
  const choices = ensureHpChoices(input.classes, input.hpChoices, input.primaryClassEntryId)
  let total = 0
  const faces: number[] = []
  for (const choice of choices) {
    const classRow = input.classes.find((row) => row.id === choice.classEntryId)
    if (!classRow) continue
    const die = hitDieForClass({ className: classRow.name }) ?? 'd8'
    const isOriginFirst =
      choice.classLevel === 1 && choice.classEntryId === input.primaryClassEntryId
    let face: number
    if (isOriginFirst) face = hitDieSides(die)
    else if (choice.mode === 'roll' && typeof choice.rolled === 'number') face = choice.rolled
    else face = averageHitFace(die)
    faces.push(face)
    total += Math.max(1, face + conMod)
  }
  const conLabel = `${conMod >= 0 ? '+' : ''}${conMod}`
  if (faces.length <= 1) {
    const die = hitDieForClass({ className: input.classes[0]?.name ?? '' }) ?? 'd8'
    return `${Math.max(1, total)} (кость ${hitDieSides(die)} ${conLabel})`
  }
  return `${Math.max(1, total)} (кости ${faces.join(' + ')} ${conLabel})`
}

function CreateDraftButtonLabel() {
  return (
    <>
      <span className="v2-create__draft-label v2-create__draft-label--full">Сохранить черновик</span>
      <span className="v2-create__draft-label v2-create__draft-label--short">Черновик</span>
    </>
  )
}

function emptyWizardSkills(): SkillExpertiseState {
  return Object.fromEntries(
    SKILL_DEFS.map((skill) => [
      skill.key,
      { is_proficient: false, is_expertise: false },
    ]),
  )
}

function markProficient(
  skills: SkillExpertiseState,
  keys: string[],
  expertise = false,
): SkillExpertiseState {
  const next = { ...skills }
  for (const key of keys) {
    const current = next[key] ?? { is_proficient: false, is_expertise: false }
    next[key] = {
      ...current,
      is_proficient: true,
      is_expertise: current.is_expertise || expertise,
    }
  }
  return next
}

/** Provisional skills/tools for GuidedWizard expertise (before full sheet apply). */
function buildWizardProficiencies(state: CreatePipelineState): {
  skills: SkillExpertiseState
  tools: string[]
} {
  let skills = emptyWizardSkills()
  const tools: string[] = []
  const pushTools = (items: string[]) => {
    for (const item of items) {
      const trimmed = item.trim()
      if (!trimmed) continue
      if (!tools.some((row) => row.toLowerCase() === trimmed.toLowerCase())) {
        tools.push(trimmed)
      }
    }
  }

  if (state.backgroundSetup) {
    const bgDef = resolveBackgroundGrantDef({
      backgroundName: state.backgroundSetup.entry.name_ru,
      catalogSlug: state.backgroundSetup.entry.slug,
      catalogData: state.backgroundSetup.entry.data,
      nameRu: state.backgroundSetup.entry.name_ru,
    })
    skills = markProficient(skills, [
      ...(bgDef?.skillProficiencies ?? []),
      ...(state.backgroundSetup.picks.skills ?? []),
    ])
    pushTools([
      ...(bgDef?.toolProficiencies ?? []),
      ...(state.backgroundSetup.picks.tools ?? []),
    ])
  }
  if (state.raceSetup) {
    const raceDef = resolveRaceGrantDef({
      raceName: state.raceSetup.entry.name_ru,
      catalogSlug: state.raceSetup.entry.slug,
      catalogData: state.raceSetup.entry.data,
      nameRu: state.raceSetup.entry.name_ru,
    })
    skills = markProficient(skills, [
      ...(raceDef?.skillProficiencies ?? []),
      ...(state.raceSetup.picks.skills ?? []),
    ])
    pushTools([
      ...(raceDef?.toolProficiencies ?? []),
      ...(state.raceSetup.picks.tools ?? []),
    ])
  }
  for (const picks of Object.values(state.classGrantPicks ?? {})) {
    skills = markProficient(skills, picks.skills)
    pushTools(picks.tools)
  }
  const knowledgeExpert: string[] = []
  for (const setup of Object.values(state.subclassSetups ?? {})) {
    const def = resolveSubclassDefFromCatalog({
      nameRu: setup.entry.name_ru,
      slug: setup.entry.slug,
      catalogData: setup.entry.data,
    })
    if (!def) continue
    skills = markProficient(skills, def.sheetGrants.skillsFixed)
    pushTools(def.sheetGrants.toolsFixed)
    for (const [choiceId, value] of Object.entries(setup.picks.values)) {
      const choice = def.choices.find((row) => row.id === choiceId)
      if (!choice || choice.appliesTo !== 'grant') continue
      const values = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
      const idLower = choice.id.toLowerCase()
      if (idLower.includes('tool')) {
        pushTools(values)
        continue
      }
      if (idLower.includes('lang')) continue
      const skillKeys = values.filter((key) => SKILL_DEFS.some((skill) => skill.key === key))
      const doubled =
        setup.entry.slug === 'knowledge_domain' &&
        choice.id === 'blessings_of_knowledge_skills'
      if (doubled) knowledgeExpert.push(...skillKeys)
      skills = markProficient(skills, skillKeys, doubled)
    }
  }

  const subclassSlugByEntryId: Record<string, string> = {}
  const subclassTransitionByEntryId: Record<
    string,
    {
      mode: 'future_only'
      changedAtClassLevel: number
      previousSlug: string
      previousNameRu?: string
    }
  > = {}
  for (const [entryId, setup] of Object.entries(state.subclassSetups ?? {})) {
    if (setup.entry.slug) subclassSlugByEntryId[entryId] = setup.entry.slug
    if (setup.changeMode === 'future_only' && setup.previousEntry) {
      subclassTransitionByEntryId[entryId] = {
        mode: 'future_only',
        changedAtClassLevel: setup.changedAtClassLevel ?? 1,
        previousSlug: setup.previousEntry.slug,
        previousNameRu: setup.previousEntry.name_ru,
      }
    }
  }
  const unlocked = unlockFeaturesForClasses({
    classes: state.classes,
    characterLevel: totalCharacterLevel(state.classes),
    abilities: state.baseAbilities,
    subclassSlugByEntryId,
    subclassTransitionByEntryId,
  })
  skills = syncSkillsExpertiseFromPicks({
    skills,
    featurePicks: state.featurePicks ?? emptyFeaturePicks(),
    expertiseKeys: listUnlockedExpertiseKeys(unlocked),
    alsoExpertiseSkillIds: [
      ...knowledgeExpert,
      ...featureLockedExpertiseSkillIds(unlocked),
      ...readFeatGrantLedger(state.sheetDraft.feat_grants).flatMap(
        (row) => row.applied.expertiseSkills ?? [],
      ),
    ],
  })
  return { skills, tools }
}

function hasSubclassSelected(row: {
  subclass_name: string
  subclass_catalog_id: string | null
}): boolean {
  return Boolean(row.subclass_catalog_id || row.subclass_name.trim())
}

function stepsForPipeline(
  raceSetup: CreatePipelineState['raceSetup'],
  forceFeat = false,
): CreatePipelineStepId[] {
  const base = visiblePipelineSteps(raceSetup)
  if (!forceFeat || base.includes('feat')) return base
  const withoutRace = base.filter((id) => id !== 'race')
  return ['race', 'feat', ...withoutRace]
}

function nextVisibleStep(
  current: CreatePipelineStepId,
  raceSetup: CreatePipelineState['raceSetup'],
  forceFeat = false,
): CreatePipelineStepId | null {
  const steps = stepsForPipeline(raceSetup, forceFeat)
  const index = steps.indexOf(current)
  if (index < 0) return steps[0] ?? null
  return steps[index + 1] ?? null
}

function prevVisibleStep(
  current: CreatePipelineStepId,
  raceSetup: CreatePipelineState['raceSetup'],
  forceFeat = false,
): CreatePipelineStepId | null {
  const steps = stepsForPipeline(raceSetup, forceFeat)
  const index = steps.indexOf(current)
  if (index <= 0) return null
  return steps[index - 1] ?? null
}

function CreateCharacterPage2014() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const lobbyIdParam = searchParams.get('lobbyId')
  const inviteCodeParam = searchParams.get('code')
  const { characterId: routeCharacterId } = useParams<{ characterId?: string }>()
  const [userId, setUserId] = useState<string | null>(null)
  const onboarding = useOnboardingState(userId)
  const [state, setState] = useState<CreatePipelineState>(() => loadOrCreatePipelineState())
  const stateRef = useRef(state)
  stateRef.current = state
  const [lobbyStart, setLobbyStart] = useState<StartRules | null>(null)
  const [lobbyCampaign, setLobbyCampaign] = useState<CampaignRules | null>(null)
  const [lobbyJoinCode, setLobbyJoinCode] = useState<string | null>(inviteCodeParam)
  const [lobbyContextId, setLobbyContextId] = useState<string | null>(lobbyIdParam)

  useEffect(() => {
    let active = true
    getMe()
      .then((me) => {
        if (active) setUserId(me.id)
      })
      .catch(() => {
        if (active) setUserId(null)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!lobbyIdParam && !inviteCodeParam) {
      setLobbyStart(null)
      setLobbyCampaign(null)
      return
    }
    let active = true
    async function loadLobbyRules() {
      try {
        if (inviteCodeParam) {
          const meta = await getLobbyInviteMeta(inviteCodeParam)
          if (!active) return
          const start = normalizeStartRules(meta.start ?? meta.campaign_rules_start)
          setLobbyStart(start)
          setLobbyJoinCode(meta.code || inviteCodeParam)
          if (meta.lobby_id) setLobbyContextId(meta.lobby_id)
          // full campaign (feat_at_level_1) — если есть доступ к лобби
          if (meta.lobby_id) {
            try {
              const detail = await getLobby(meta.lobby_id)
              if (!active) return
              const rules = normalizeCampaignRules(detail.campaign_rules)
              setLobbyCampaign(rules)
              setLobbyStart(rules.start)
            } catch {
              setLobbyCampaign(null)
            }
          }
          return
        }
        if (lobbyIdParam) {
          const detail = await getLobby(lobbyIdParam)
          if (!active) return
          const rules = normalizeCampaignRules(detail.campaign_rules)
          setLobbyCampaign(rules)
          setLobbyStart(rules.start)
          setLobbyContextId(detail.id)
          setLobbyJoinCode(detail.invite_code || inviteCodeParam)
        }
      } catch {
        if (!active) return
        /* без контекста — обычное создание */
      }
    }
    void loadLobbyRules()
    return () => {
      active = false
    }
  }, [lobbyIdParam, inviteCodeParam])

  useEffect(() => {
    if (!lobbyStart) return
    if (lobbyStart.ability_method === 'any') return
    if (state.abilityMethod !== lobbyStart.ability_method) {
      setState((prev) => ({
        ...prev,
        abilityMethod: lobbyStart.ability_method as AbilityMethod,
      }))
    }
  }, [lobbyStart, state.abilityMethod])

  const [backgrounds, setBackgrounds] = useState<CatalogEntry[]>([])
  const [classes, setClasses] = useState<CatalogEntry[]>([])
  const [races, setRaces] = useState<CatalogEntry[]>([])
  const [feats, setFeats] = useState<CatalogEntry[]>([])
  const [allBackgrounds, setAllBackgrounds] = useState<CatalogEntry[]>([])
  const [allClasses, setAllClasses] = useState<CatalogEntry[]>([])
  const [allRaces, setAllRaces] = useState<CatalogEntry[]>([])
  const [allFeats, setAllFeats] = useState<CatalogEntry[]>([])
  const [selectedBackground, setSelectedBackground] = useState<CatalogEntry | null>(null)
  const [selectedClass, setSelectedClass] = useState<CatalogEntry | null>(null)
  const [selectedRace, setSelectedRace] = useState<CatalogEntry | null>(null)
  const [selectedFeat, setSelectedFeat] = useState<CatalogEntry | null>(null)
  const [featSetupOpen, setFeatSetupOpen] = useState(false)
  const [backgroundFeatPrompt, setBackgroundFeatPrompt] = useState<{
    slugs: string[]
    forcedSlug: string | null
  } | null>(null)
  const [bgSetup, setBgSetup] = useState<{
    root: CatalogEntry
    variants: CatalogEntry[]
  } | null>(null)
  const [homebrewBackgroundOpen, setHomebrewBackgroundOpen] = useState(false)
  const [customBackgroundSelected, setCustomBackgroundSelected] = useState(false)
  const [raceSetup, setRaceSetup] = useState<{
    root: CatalogEntry
    subraces: CatalogEntry[]
    required: boolean
  } | null>(null)
  const [classSetup, setClassSetup] = useState<{
    def: NonNullable<ReturnType<typeof resolveClassGrantDef>>
    mode: 'start' | 'multiclass'
    classEntryId: string
    /** When true, open GuidedWizard after confirm (leveling / MC). */
    openWizardAfter: boolean
  } | null>(null)
  const [subclassPicker, setSubclassPicker] = useState<{
    classEntryId: string
    parentCatalogId: string
    className: string
    options: CatalogEntry[]
  } | null>(null)
  const [subclassSetup, setSubclassSetup] = useState<{
    classEntryId: string
    selected: CatalogEntry
    def: SubclassGrantDef
    changeMode?: SubclassChangeMode
    changedAtClassLevel?: number
    previousEntry?: ReturnType<typeof catalogSnapshot> | null
    previousPicks?: SubclassGrantPicks
    advanceWizardAfter?: boolean
  } | null>(null)
  const [subclassChange, setSubclassChange] = useState<{
    classEntryId: string
    selected: CatalogEntry
    fromName: string
    textSnippets: string[]
    previousEntry: ReturnType<typeof catalogSnapshot>
    previousPicks: SubclassGrantPicks
    classLevel: number
  } | null>(null)
  const [guidedWizard, setGuidedWizard] = useState<GuidedWizardSession | null>(null)
  /** Wizard paused while SubclassSetupDialog is open from a wizard archetype step. */
  const [pausedWizardForSubclass, setPausedWizardForSubclass] =
    useState<GuidedWizardSession | null>(null)
  const [advanceWizardAfterSubclass, setAdvanceWizardAfterSubclass] = useState(false)
  const [spellsOpen, setSpellsOpen] = useState<'prepare' | 'grimoire' | null>(null)
  const [grimoireClassFilter, setGrimoireClassFilter] = useState<string | null>(null)
  const [spells, setSpells] = useState<SpellsState>(() => readSpells({}))
  const [racialBonuses, setRacialBonuses] = useState<Partial<AbilityScores>>({})
  const [toast, setToast] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [spellWarnOpen, setSpellWarnOpen] = useState(false)

  useEffect(() => {
    savePipelineState(state)
  }, [state])

  // Archetype picked in the wizard must stay on the class row until create finishes.
  useEffect(() => {
    setState((prev) => {
      let changed = false
      const classes = prev.classes.map((row) => {
        const setup = prev.subclassSetups?.[row.id]
        const name = setup?.entry?.name_ru?.trim()
        if (!name) return row
        if (row.subclass_name.trim() && row.subclass_catalog_id) return row
        changed = true
        return {
          ...row,
          subclass_name: row.subclass_name.trim() || name,
          subclass_catalog_id: row.subclass_catalog_id || setup.entry.id || null,
        }
      })
      return changed ? { ...prev, classes } : prev
    })
  }, [state.classes, state.subclassSetups])

  // Restore racial ASI from stored race setup (F5 / draft reload).
  useEffect(() => {
    const setup = state.raceSetup
    if (!setup) return
    const def = resolveRaceGrantDef({
      raceName: setup.entry.name_ru,
      catalogSlug: setup.entry.slug,
      catalogData: setup.entry.data,
      nameRu: setup.entry.name_ru,
    })
    if (!def) return
    setRacialBonuses(
      mergeAbilityBonuses(
        def.abilityBonuses,
        def.abilityBonusChoices,
        setup.picks.abilityBonusKeys,
        setup.picks.abilityBonusModeId,
      ),
    )
  }, [state.raceSetup])

  useEffect(() => {
    let active = true
    // Race is step 1 — load it first so the create screen is usable ASAP.
    listCatalogEntries({ kind: 'race', edition: '2014' })
      .then((race) => {
        if (!active) return
        setAllRaces(
          isV2Enabled()
            ? race
                .filter((row) => isRaceComboboxRoot(row) && row.is_active)
                .sort((a, b) => a.sort_order - b.sort_order || a.name_ru.localeCompare(b.name_ru, 'ru'))
            : sortByRu(
                race.filter((row) => isRaceComboboxRoot(row) && row.is_active),
                (row) => row.name_ru,
              ),
        )
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof ApiRequestError ? err.message : 'Не удалось загрузить каталоги')
      })
    // Warm the rest in parallel; shared catalog cache dedupes with the sheet.
    void Promise.all([
      listCatalogEntries({ kind: 'background', edition: '2014' }),
      listCatalogEntries({ kind: 'class', edition: '2014' }),
      listCatalogEntries({ kind: 'feat', edition: '2014' }),
    ])
      .then(([bg, cls, featRows]) => {
        if (!active) return
        setAllBackgrounds(
          isV2Enabled()
            ? [...bg].sort((a, b) => a.sort_order - b.sort_order || a.name_ru.localeCompare(b.name_ru, 'ru'))
            : sortByRu(bg, (row) => row.name_ru),
        )
        setAllClasses(
          sortByRu(
            cls.filter((row) => !row.parent_id && row.is_active),
            (row) => row.name_ru,
          ),
        )
        setAllFeats(
          sortByRu(featRows.filter((row) => row.is_active), (row) => row.name_ru),
        )
      })
      .catch(() => {
        // Non-blocking warm; step handlers will surface errors if still empty.
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setRaces(filterCatalogByStartRules(allRaces, lobbyStart, 'race'))
    setClasses(filterCatalogByStartRules(allClasses, lobbyStart, 'class'))
    setBackgrounds(filterCatalogByStartRules(allBackgrounds, lobbyStart, 'background'))
    const allowUa = Boolean(lobbyCampaign?.edition_2014.ua_allowed)
    setFeats(
      allFeats.filter((row) =>
        featAllowedByLobby(row.source, {
          allowedSources: lobbyStart?.allowed_sources ?? null,
          allowUa,
        }),
      ),
    )
  }, [allRaces, allClasses, allBackgrounds, allFeats, lobbyStart, lobbyCampaign])

  useEffect(() => {
    if (!routeCharacterId) return
    let active = true
    getCharacter(routeCharacterId)
      .then((character) => {
        if (!active) return
        // L-16: копия под правила старта — правим в пайплайне даже если не draft.
        if (!character.is_draft && !lobbyIdParam) {
          navigate(`/characters/${character.id}`, { replace: true })
          return
        }
        const hydrated = hydratePipelineFromSheet(
          character.sheet,
          createEmptyPipelineState(),
        )
        setState({
          ...hydrated,
          characterId: character.id,
          sheetVersion: character.sheet_version,
          characterName: character.name !== 'Новый персонаж' ? character.name : hydrated.characterName,
        })
        setSpells(readSpells(character.sheet))
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof ApiRequestError ? err.message : 'Черновик не найден')
      })
    return () => {
      active = false
    }
  }, [navigate, routeCharacterId, lobbyIdParam])

  const abilityMethodsAllowed = useMemo((): AbilityMethod[] | null => {
    if (!lobbyStart || lobbyStart.ability_method === 'any') return null
    return [lobbyStart.ability_method as AbilityMethod]
  }, [lobbyStart])

  const featAtLevel1 = Boolean(lobbyCampaign?.homebrew.feat_at_level_1)
  const featsAllowed = featsAllowedByCampaignRules(lobbyCampaign)
  const backgroundFeatPreset = useMemo(
    () => backgroundFeatPresetEnumIds(state.backgroundSetup?.entry.slug),
    [state.backgroundSetup?.entry.slug],
  )
  const startLevel = lobbyStart?.level ?? null
  const forcedKit = lobbyStart?.starting_kit.mode ?? null
  const lobbyStartSummary = useMemo(
    () => (lobbyStart ? summarizeStartRules(lobbyStart) : []),
    [lobbyStart],
  )


  const finalAbilities = useMemo(
    () => mergeRacialBonuses(state.baseAbilities, racialBonuses),
    [racialBonuses, state.baseAbilities],
  )

  const wizardAbilities = useMemo(() => {
    let scores = { ...finalAbilities } as Record<AbilityKey, number>
    for (const entry of state.classAsi ?? []) {
      scores = applyClassAsiBonuses(scores, entry.bonuses)
    }
    return scores
  }, [finalAbilities, state.classAsi])

  const abilityModFor = useCallback(
    (ability: RacialSpellAbility) => abilityModifier(wizardAbilities[ability] ?? 10),
    [wizardAbilities],
  )

  /** Same tables as SpellsPanel — slots / max_prepared follow class levels (incl. MC). */
  const spellcastingSuggestion = useMemo(
    () =>
      suggestSpellcastingFromClasses({
        classes: state.classes,
        abilityModFor,
      }),
    [state.classes, abilityModFor],
  )

  const spellLearnBudget = useMemo(
    () =>
      resolveSpellLearnBudget({
        classes: state.classes,
        abilityModFor,
      }),
    [state.classes, abilityModFor],
  )

  const spellLearnBudgets = useMemo(
    () =>
      resolveSpellLearnBudgets({
        classes: state.classes,
        abilityModFor,
        proficiencyBonus: 2,
      }),
    [state.classes, abilityModFor],
  )

  const spellcastingClassKey = useMemo(() => {
    const classKey = state.classes
      .map((row) => `${row.name.trim().toLowerCase()}:${row.level}`)
      .join('|')
    const abilityKey = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[])
      .map((key) => wizardAbilities[key] ?? 10)
      .join(',')
    const subclassKey = Object.entries(state.subclassSetups ?? {})
      .map(([entryId, setup]) => `${entryId}:${setup.entry.slug}`)
      .sort()
      .join('|')
    return `${classKey}::${abilityKey}::${subclassKey}`
  }, [state.classes, state.subclassSetups, wizardAbilities])

  const appliedSpellcastingKey = useRef<string | null>(null)
  useEffect(() => {
    if (appliedSpellcastingKey.current === spellcastingClassKey) return
    appliedSpellcastingKey.current = spellcastingClassKey
    if (!spellcastingSuggestion || spellcastingSuggestion.progression === 'none') {
      return
    }
    setSpells((prev) => {
      const applied = {
        ...prev,
        ...applySpellcastingSuggestion(prev, spellcastingSuggestion),
      }
      const knownMode = isKnownSpellcastingMode({
        maxPrepared: applied.max_prepared,
        hasCasterSuggestion: true,
      })
      return knownMode
        ? { ...applied, known: ensureKnownSpellsReady(applied.known) }
        : applied
    })
  }, [spellcastingClassKey, spellcastingSuggestion])

  /** Slice 1: when wizard level rises, remind about +2 free book fills. */
  const prevWizardLevelRef = useRef<number | null>(null)
  useEffect(() => {
    const wizardRow = state.classes.find((row) =>
      /волшебник|wizard|маг/i.test(row.name),
    )
    const level = wizardRow ? Math.max(1, Math.floor(wizardRow.level) || 1) : 0
    const prev = prevWizardLevelRef.current
    prevWizardLevelRef.current = level > 0 ? level : null
    if (prev == null || level <= 0 || level <= prev) return
    const freeLeft = remainingFreeSpellbookSlots(spells.known, level)
    setToast(
      `Волшебник ${level} ур.: +2 бесплатно в книгу · осталось free-слотов: ${freeLeft}. Открой гримуар.`,
    )
  }, [state.classes, spells.known])

  const wizardProficiencies = useMemo(
    () => buildWizardProficiencies(state),
    [state],
  )

  const subclassSlugByEntryId = useMemo(() => {
    const map: Record<string, string> = {}
    for (const [entryId, setup] of Object.entries(state.subclassSetups ?? {})) {
      if (setup.entry.slug) map[entryId] = setup.entry.slug
    }
    return map
  }, [state.subclassSetups])

  const subclassTransitionByEntryId = useMemo(() => {
    const map: Record<
      string,
      {
        mode: 'future_only'
        changedAtClassLevel: number
        previousSlug: string
        previousNameRu?: string
      }
    > = {}
    for (const [entryId, setup] of Object.entries(state.subclassSetups ?? {})) {
      if (setup.changeMode !== 'future_only' || !setup.previousEntry) continue
      map[entryId] = {
        mode: 'future_only',
        changedAtClassLevel: setup.changedAtClassLevel ?? 1,
        previousSlug: setup.previousEntry.slug,
        previousNameRu: setup.previousEntry.name_ru,
      }
    }
    return map
  }, [state.subclassSetups])

  const unlockedFeatures = useMemo(
    () =>
      unlockFeaturesForClasses({
        classes: state.classes,
        characterLevel: totalCharacterLevel(state.classes),
        abilities: wizardAbilities,
        subclassSlugByEntryId,
        subclassTransitionByEntryId,
      }),
    [state.classes, subclassSlugByEntryId, subclassTransitionByEntryId, wizardAbilities],
  )

  const expertiseKeys = useMemo(
    () => listUnlockedExpertiseKeys(unlockedFeatures),
    [unlockedFeatures],
  )

  const hasClassGrantPicks = useMemo(() => {
    const map: Record<string, boolean> = {}
    for (const row of state.classes) {
      map[row.id] = Boolean(state.classGrantPicks?.[row.id])
    }
    return map
  }, [state.classGrantPicks, state.classes])

  const visibleSteps = useMemo(
    () => stepsForPipeline(state.raceSetup, featAtLevel1),
    [state.raceSetup, featAtLevel1],
  )

  const raceGrantDef = useMemo(() => {
    const setup = state.raceSetup
    if (!setup) return null
    return resolveRaceGrantDef({
      raceName: setup.entry.name_ru,
      catalogSlug: setup.entry.slug,
      catalogData: setup.entry.data,
      nameRu: setup.entry.name_ru,
    })
  }, [state.raceSetup])

  const hasCasterClass = useMemo(
    () => state.classes.some((row) => CASTER_NAME_RE.test(row.name)),
    [state.classes],
  )

  const hasAnySpellcasting = useMemo(() => {
    if (hasCasterClass) return true
    if ((raceGrantDef?.racialSpells.length ?? 0) > 0) return true
    if ((raceGrantDef?.spellChoices.length ?? 0) > 0) return true
    if ((state.featSetup?.applied.spells.length ?? 0) > 0) return true
    return false
  }, [hasCasterClass, raceGrantDef, state.featSetup])

  const backgroundGrantDef = useMemo(() => {
    const setup = state.backgroundSetup
    if (!setup) return null
    return resolveBackgroundGrantDef({
      backgroundName: setup.entry.name_ru,
      catalogSlug: setup.entry.slug,
      catalogData: setup.entry.data,
      nameRu: setup.entry.name_ru,
    })
  }, [state.backgroundSetup])

  const blockedSkillKeys = useMemo(() => {
    const keys = new Set<string>()
    // Fixed grants + choice picks (picks alone miss PHB fixed skills like Insight/Religion).
    for (const key of backgroundGrantDef?.skillProficiencies ?? []) keys.add(key)
    for (const key of state.backgroundSetup?.picks.skills ?? []) keys.add(key)
    for (const key of raceGrantDef?.skillProficiencies ?? []) keys.add(key)
    for (const key of state.raceSetup?.picks.skills ?? []) keys.add(key)
    return [...keys]
  }, [
    backgroundGrantDef?.skillProficiencies,
    state.backgroundSetup?.picks.skills,
    raceGrantDef?.skillProficiencies,
    state.raceSetup?.picks.skills,
  ])

  const wizardFeatContext = useMemo((): GuidedFeatContext => {
    const armor: GuidedFeatContext['armor'] = {}
    let martial = false
    const classSlugs: string[] = []
    for (const row of state.classes) {
      const catalog =
        classes.find((item) => item.id === row.catalog_id) ??
        classes.find(
          (item) => item.name_ru.trim().toLowerCase() === row.name.trim().toLowerCase(),
        ) ??
        null
      const slug = catalog?.slug ?? resolveClassSlug(row.name)
      if (slug) classSlugs.push(slug)
      const def = resolveClassGrantDef({
        className: row.name,
        catalogSlug: catalog?.slug ?? null,
        catalogData: catalog?.data ?? null,
        nameRu: catalog?.name_ru ?? row.name,
        rulesEdition: '2014',
      })
      if (!def) continue
      const pack = packageForMode(
        def,
        row.id === state.classEntryId ? 'start' : 'multiclass',
      )
      for (const key of pack.armor) armor[key] = true
      if (pack.weapons.includes('martial')) martial = true
    }
    const ledger = readFeatGrantLedger(state.sheetDraft.feat_grants)
    const taken = new Set<string>()
    if (state.featSetup?.entry.slug) taken.add(state.featSetup.entry.slug)
    if (state.backgroundFeatSetup?.entry.slug) taken.add(state.backgroundFeatSetup.entry.slug)
    for (const row of ledger) taken.add(row.slug)
    const step = guidedWizard?.steps[guidedWizard.index]
    const asiLevel = step?.kind === 'asi' ? step.classLevel : null
    return {
      armor,
      hasSpellcasting: hasCasterClass,
      hasAnySpellcasting,
      hasMartialWeapons: martial,
      raceSlug: state.subrace?.slug ?? state.race?.slug ?? null,
      raceParentSlug: state.subrace && state.race ? state.race.slug : null,
      size: raceGrantDef?.size ?? null,
      characterLevel: Math.max(
        totalCharacterLevel(state.classes),
        startLevel ?? 1,
        asiLevel ?? 1,
      ),
      takenFeatSlugs: [...taken],
      classSlugs,
      backgroundSlug: state.backgroundSetup?.entry.slug ?? state.background?.slug ?? null,
      ownedFeatEnums: ownedFeatEnumsFromLedger(ledger),
      proficientSkills: blockedSkillKeys,
    }
  }, [
    blockedSkillKeys,
    classes,
    guidedWizard,
    hasAnySpellcasting,
    hasCasterClass,
    raceGrantDef?.size,
    startLevel,
    state.background?.slug,
    state.backgroundFeatSetup,
    state.backgroundSetup?.entry.slug,
    state.classEntryId,
    state.classes,
    state.featSetup,
    state.race?.slug,
    state.sheetDraft.feat_grants,
    state.subrace,
  ])

  const blockedToolNames = useMemo(() => {
    const tools = new Set<string>()
    for (const name of backgroundGrantDef?.toolProficiencies ?? []) {
      if (name.trim()) tools.add(name.trim())
    }
    for (const name of state.backgroundSetup?.picks.tools ?? []) {
      if (name.trim()) tools.add(name.trim())
    }
    for (const name of raceGrantDef?.toolProficiencies ?? []) {
      if (name.trim()) tools.add(name.trim())
    }
    for (const name of state.raceSetup?.picks.tools ?? []) {
      if (name.trim()) tools.add(name.trim())
    }
    return [...tools]
  }, [
    backgroundGrantDef?.toolProficiencies,
    state.backgroundSetup?.picks.tools,
    raceGrantDef?.toolProficiencies,
    state.raceSetup?.picks.tools,
  ])

  /** Race fixed languages + race language picks — block in background language chips. */
  const blockedLanguageNames = useMemo(() => {
    const names = new Set<string>()
    for (const name of raceGrantDef?.languages ?? []) {
      if (name.trim()) names.add(name.trim())
    }
    for (const name of state.raceSetup?.picks.languages ?? []) {
      if (name.trim()) names.add(name.trim())
    }
    return [...names]
  }, [raceGrantDef?.languages, state.raceSetup?.picks.languages])

  const patchState = useCallback((patch: Partial<CreatePipelineState>) => {
    setState((prev) => ({ ...prev, ...patch }))
  }, [])

  function openGuidedWizard(session: GuidedWizardSession) {
    if (session.steps.length === 0) {
      setGuidedWizard(null)
      return
    }
    setGuidedWizard({
      ...session,
      index: Math.min(session.index, session.steps.length - 1),
    })
  }

  function openFeatureWizardForClass(
    classEntryId: string,
    options?: { classes?: typeof state.classes; featurePicks?: FeaturePicksState; silentIfEmpty?: boolean },
  ) {
    const classRows = options?.classes ?? state.classes
    const row = classRows.find((item) => item.id === classEntryId)
    if (!row) {
      setToast('Сначала зафиксируйте класс')
      return
    }
    const picksState = options?.featurePicks ?? state.featurePicks ?? emptyFeaturePicks()
    const unlocked = unlockFeaturesForClasses({
      classes: classRows,
      characterLevel: totalCharacterLevel(classRows),
      abilities: wizardAbilities,
      subclassSlugByEntryId,
      subclassTransitionByEntryId,
    })
    const hasSubclass: Record<string, boolean> = {}
    for (const item of classRows) {
      const setupName = state.subclassSetups?.[item.id]?.entry?.name_ru?.trim()
      hasSubclass[item.id] = hasSubclassSelected(item) || Boolean(setupName)
    }
    let steps: GuidedWizardStep[] = buildPendingWizardSteps({
      unlocked,
      featurePicks: picksState,
      classAsi: state.classAsi ?? [],
      filter: {
        mode: 'up_to_class_level',
        classEntryId,
        maxClassLevel: row.level,
      },
      hasSubclassByEntryId: hasSubclass,
    }).filter((step) => step.kind !== 'class_grant' && step.kind !== 'background')
    if (isWizardClassName(row.name)) {
      const freeLeft = remainingFreeSpellbookSlots(spells.known, row.level)
      if (freeLeft > 0) {
        steps = withWizardSpellbookPicksStep(steps, {
          classEntryId,
          className: row.name,
          classLevel: row.level,
          // Opening full class forks (up_to) — catch up outstanding free research.
          picksNeeded: freeLeft,
        })
      }
    }
    steps = withPactTomeCantripsStep(steps, {
      classEntryId,
      className: row.name,
      classLevel: row.level,
      featurePicks: picksState,
    })
    steps = withClericCantripGainStep(steps, {
      classEntryId,
      className: row.name,
      classLevel: row.level,
      featurePicks: picksState,
    })
    steps = withBlessedWarriorCantripStep(steps, {
      classEntryId,
      className: row.name,
      classLevel: row.level,
      featurePicks: picksState,
    })
    if (steps.length === 0) {
      if (!options?.silentIfEmpty) {
        setToast('Все развилки и ASI для этого класса закрыты')
      }
      return
    }
    openGuidedWizard({ steps, index: 0 })
  }

  /** Save MC/class grant picks; optionally open feature wizard. */
  function commitClassGrantPicks(
    entryId: string,
    picks: ClassGrantPicks,
    options?: {
      openWizardAfter?: boolean
      classes?: typeof state.classes
      toast?: string
      /** Pipeline step to jump to after saving start-class grants. */
      advanceToStep?: CreatePipelineStepId
    },
  ) {
    const classesForWizard = options?.classes ?? state.classes
    const nextPicks = {
      ...state.classGrantPicks,
      [entryId]: picks,
    }
    const nextState: CreatePipelineState = {
      ...state,
      classes: classesForWizard,
      classGrantPicks: nextPicks,
    }
    const classCatalogByEntryId = Object.fromEntries(
      classesForWizard.map((row) => {
        const catalog =
          classes.find((item) => item.id === row.catalog_id) ||
          classes.find(
            (item) =>
              item.name_ru.trim().toLowerCase() === row.name.trim().toLowerCase(),
          ) ||
          null
        return [row.id, catalog]
      }),
    )
    const gear = materializeCreatePipelineGear({
      state: nextState,
      backgroundEntry: resolveBackgroundEntryForGear(nextState, backgrounds),
      classCatalogByEntryId,
      spells,
      ensureWizardBook: true,
    })
    setSpells(gear.spells)
    setState({
      ...nextState,
      sheetDraft: {
        ...nextState.sheetDraft,
        class_grant_picks: nextPicks,
        ...gear.sheetDraftPatch,
      },
      stepDirty: { ...nextState.stepDirty, class: true, leveling: true },
      ...(options?.advanceToStep ? { step: options.advanceToStep } : {}),
    })
    if (!isV2Enabled()) setClassSetup(null)
    if (options?.toast) {
      setToast(
        gear.ensuredSpellbook
          ? `${options.toast} · добавлена книга заклинаний`
          : options.toast,
      )
    } else if (gear.ensuredSpellbook) {
      setToast('Добавлена книга заклинаний волшебника')
    }
    if (!options?.openWizardAfter) return
    openFeatureWizardForClass(entryId, {
      classes: classesForWizard,
      featurePicks: state.featurePicks ?? emptyFeaturePicks(),
      silentIfEmpty: true,
    })
  }

  /**
   * Multiclass without skill/tool forks (друид, колдун…): apply empty picks and close —
   * do not leave an empty ClassSetup dialog that only has «Отмена».
   */
  function beginMulticlassGrant(classEntryId: string, classRows?: typeof state.classes) {
    const rows = classRows ?? state.classes
    const row = rows.find((item) => item.id === classEntryId)
    const catalog =
      classes.find((item) => item.id === row?.catalog_id) ||
      classes.find(
        (item) =>
          item.name_ru.trim().toLowerCase() === (row?.name ?? '').trim().toLowerCase(),
      )
    if (!catalog || !row) {
      setToast('Сначала зафиксируйте класс')
      return
    }
    const def = resolveClassGrantDef({
      className: catalog.name_ru,
      catalogSlug: catalog.slug,
      catalogData: catalog.data,
    })
    if (!def) {
      setToast('Нет пакета владений для класса')
      return
    }
    if (!grantNeedsSetupDialog(def, 'multiclass')) {
      commitClassGrantPicks(classEntryId, emptyClassGrantPicks(), {
        openWizardAfter: true,
        classes: rows,
        toast: `Мультикласс «${catalog.name_ru}»: владения применены`,
      })
      return
    }
    setClassSetup({
      def,
      mode: 'multiclass',
      classEntryId,
      openWizardAfter: true,
    })
  }

  function beginSubclassSelection(
    classEntryId: string,
    selected: CatalogEntry,
    options?: {
      changeMode?: SubclassChangeMode
      changedAtClassLevel?: number
      previousEntry?: ReturnType<typeof catalogSnapshot> | null
      previousPicks?: SubclassGrantPicks
      advanceWizardAfter?: boolean
    },
  ) {
    const def = resolveSubclassDefFromCatalog({
      nameRu: selected.name_ru,
      slug: selected.slug,
      catalogData: selected.data,
    })
    if (def && subclassNeedsSetupDialog(def)) {
      // Close the change-archetype list so Cancel on setup is not followed by
      // another modal that also needs «Отмена».
      setSubclassPicker(null)
      // Pause the wizard (same as background setup) so archetype forks open in
      // SubclassSetup alone — not under the wizard dialog at the same z-index.
      if (options?.advanceWizardAfter && guidedWizard) {
        setPausedWizardForSubclass(guidedWizard)
        setGuidedWizard(null)
      }
      setSubclassSetup({
        classEntryId,
        selected,
        def,
        changeMode: options?.changeMode,
        changedAtClassLevel: options?.changedAtClassLevel,
        previousEntry: options?.previousEntry ?? null,
        previousPicks: options?.previousPicks,
        advanceWizardAfter: options?.advanceWizardAfter,
      })
      return
    }
    commitSubclassSetup(classEntryId, selected, emptySubclassPicks(), def, options)
  }

  function commitSubclassSetup(
    classEntryId: string,
    selected: CatalogEntry,
    picks: SubclassGrantPicks,
    def: SubclassGrantDef | null,
    options?: {
      changeMode?: SubclassChangeMode
      changedAtClassLevel?: number
      previousEntry?: ReturnType<typeof catalogSnapshot> | null
      previousPicks?: SubclassGrantPicks
      advanceWizardAfter?: boolean
    },
  ) {
    const pipeline = stateRef.current
    const resolvedId = resolveClassEntryIdForSubclassCommit({
      classEntryId,
      classes: pipeline.classes,
      preferredClassEntryId: pipeline.classEntryId,
      subclassParentCatalogId: selected.parent_id,
    })
    if (!resolvedId || !pipeline.classes.some((row) => row.id === resolvedId)) {
      setToast('Архетип не записан: класс в прокачке не найден')
      setAdvanceWizardAfterSubclass(false)
      return
    }
    setState((prev) => {
      if (!prev.classes.some((row) => row.id === resolvedId)) return prev
      const nextClasses = prev.classes.map((row) =>
        row.id === resolvedId
          ? {
              ...row,
              subclass_name: selected.name_ru,
              subclass_catalog_id: selected.id,
            }
          : row,
      )
      const nextSetups = {
        ...prev.subclassSetups,
        [resolvedId]: {
          entry: catalogSnapshot(selected),
          picks,
          ...(options?.changeMode
            ? {
                changeMode: options.changeMode,
                changedAtClassLevel: options.changedAtClassLevel,
                previousEntry: options.previousEntry ?? null,
                previousPicks: options.previousPicks,
              }
            : {}),
        },
      }
      const afterManeuvers = bridgeManeuversIntoFeaturePicks({
        featurePicks: prev.featurePicks ?? emptyFeaturePicks(),
        classEntryId: resolvedId,
        maneuverIds: extractManeuverIdsFromSubclassPicks(picks),
        mode: 'merge_missing',
      })
      const afterSwords = bridgeSwordsFightingStyle({
        featurePicks: afterManeuvers,
        classEntryId: resolvedId,
        styleId: swordsFightingStyleFromSubclassPicks(picks),
      })
      const afterTotem = bridgeTotemSpiritPick({
        featurePicks: afterSwords,
        classEntryId: resolvedId,
        values: picks.values,
      })
      const afterOrigin = bridgeOriginPicks({
        featurePicks: afterTotem,
        classEntryId: resolvedId,
        subclassSlug: selected.slug,
        grantPicks: picks,
      })
      const nextFeaturePicks = bridgeSubclassCatalogPicksToFeaturePicks({
        featurePicks: afterOrigin,
        classEntryId: resolvedId,
        grantPicks: picks,
      })
      const nextClassEntryId = prev.classes.some((row) => row.id === prev.classEntryId)
        ? prev.classEntryId
        : resolvedId
      const next = {
        ...prev,
        classEntryId: nextClassEntryId,
        classes: nextClasses,
        subclassSetups: nextSetups,
        featurePicks: nextFeaturePicks,
        sheetDraft: {
          ...prev.sheetDraft,
          subclass_setups: nextSetups,
          feature_picks: featurePicksToSheet(nextFeaturePicks),
        },
        stepDirty: { ...prev.stepDirty, leveling: true },
      }
      setSpells((prevSpells) => {
        const synced = syncSorcererOriginSpells({
          spells: prevSpells,
          classes: nextClasses.map((row) => ({
            id: row.id,
            name: row.name,
            level: row.level,
            subclass_name: row.subclass_name ?? '',
          })),
          subclassSlugByEntryId: { [resolvedId]: selected.slug },
          featurePicks: nextFeaturePicks,
          subclassGrants: [],
        })
        return synced.changed ? synced.spells : prevSpells
      })
      return next
    })
    setSubclassSetup(null)
    setSubclassPicker(null)
    setSubclassChange(null)
    setToast(
      def
        ? options?.changeMode === 'future_only'
          ? `Архетип «${selected.name_ru}»: только будущие уровни`
          : `Архетип «${selected.name_ru}» сохранён`
        : `Архетип «${selected.name_ru}» (без пакета грантов)`,
    )
    if (options?.advanceWizardAfter || advanceWizardAfterSubclass) {
      setAdvanceWizardAfterSubclass(false)
      setPausedWizardForSubclass((paused) => {
        if (paused) {
          // Resume after confirming forks collected while wizard was paused.
          const nextIndex = paused.index + 1
          if (nextIndex >= paused.steps.length) {
            setToast('Развилки сохранены')
            setGuidedWizard(null)
          } else {
            setGuidedWizard({ ...paused, index: nextIndex })
          }
          return null
        }
        // No pause (empty pack auto-apply while wizard stayed open).
        setGuidedWizard((prev) => {
          if (!prev) return null
          const nextIndex = prev.index + 1
          if (nextIndex >= prev.steps.length) {
            setToast('Развилки сохранены')
            return null
          }
          return { ...prev, index: nextIndex }
        })
        return null
      })
    }
  }

  function requestSubclassChangeFromPicker(classEntryId: string, selected: CatalogEntry) {
    const existing = state.subclassSetups?.[classEntryId]
    const row = state.classes.find((item) => item.id === classEntryId)
    if (existing && existing.entry.id && existing.entry.id !== selected.id) {
      setSubclassChange({
        classEntryId,
        selected,
        fromName: row?.subclass_name || existing.entry.name_ru,
        textSnippets: [],
        previousEntry: existing.entry,
        previousPicks: existing.picks,
        classLevel: row?.level ?? 1,
      })
      return
    }
    beginSubclassSelection(classEntryId, selected, { advanceWizardAfter: advanceWizardAfterSubclass })
  }

  async function openArchetypePicker(classEntryId: string) {
    const row = state.classes.find((item) => item.id === classEntryId)
    if (!row?.catalog_id) {
      setToast('Сначала зафиксируйте класс из справочника')
      return
    }
    try {
      const options = await listCatalogEntries({
        kind: 'subclass',
        edition: '2014',
        parentId: row.catalog_id,
      })
      if (!options.length) {
        setToast('В справочнике нет архетипов для этого класса')
        return
      }
      const allowed = filterCatalogByStartRules(
        options.filter((entry) => entry.is_active),
        lobbyStart,
        'subclass',
      ).sort((a, b) => a.name_ru.localeCompare(b.name_ru, 'ru'))
      setSubclassPicker({
        classEntryId,
        parentCatalogId: row.catalog_id,
        className: row.name,
        options: allowed,
      })
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Не удалось загрузить архетипы')
    }
  }

  function clearStepFields(step: CreatePipelineStepId, nextStep: CreatePipelineStepId) {
    if (step === 'abilities') {
      patchState({
        step: nextStep,
        baseAbilities: createEmptyPipelineState().baseAbilities,
        abilityMethod: 'standard_array',
        stepDirty: { ...state.stepDirty, abilities: false },
      })
      return
    }
    if (step === 'leveling') {
      const nextClasses = [
        createClassLevel({
          id: state.classEntryId,
          name: state.classRef?.nameRu ?? '',
          catalog_id: state.classRef?.id ?? null,
          level: 1,
        }),
      ]
      setSpells(
        resetSpellsForClassChange({
          prev: spells,
          remainingClasses: nextClasses,
          dropUntagged: true,
        }),
      )
      patchState({
        step: nextStep,
        classes: nextClasses,
        hpChoices: [],
        subclassSetups: {},
        featurePicks: emptyFeaturePicks(),
        classAsi: [],
        stepDirty: { ...state.stepDirty, leveling: false },
      })
      setGuidedWizard(null)
      setSubclassPicker(null)
      setSubclassSetup(null)
      return
    }
    if (step === 'class') {
      setSpells(readSpells({}))
      patchState({
        step: nextStep,
        classRef: null,
        classGrantPicks: {},
        subclassSetups: {},
        featurePicks: emptyFeaturePicks(),
        classAsi: [],
        classes: [createClassLevel({ id: state.classEntryId, level: 1 })],
        hpChoices: [],
        stepDirty: { ...state.stepDirty, class: false },
      })
      setSelectedClass(null)
      setClassSetup(null)
      return
    }
    if (step === 'background') {
      patchState({
        step: nextStep,
        background: null,
        backgroundSetup: null,
        backgroundFeatSetup: null,
        stepDirty: { ...state.stepDirty, background: false },
      })
      setSelectedBackground(null)
      setCustomBackgroundSelected(false)
      setHomebrewBackgroundOpen(false)
      return
    }
    if (step === 'feat') {
      patchState({
        step: nextStep,
        feat: null,
        featSetup: null,
        featAcknowledged: false,
        stepDirty: { ...state.stepDirty, feat: false },
      })
      setSelectedFeat(null)
      setFeatSetupOpen(false)
      return
    }
    if (step === 'race') {
      patchState({
        step: nextStep,
        race: null,
        subrace: null,
        raceSetup: null,
        feat: null,
        featSetup: null,
        featAcknowledged: false,
        characterName: state.characterName,
        stepDirty: { ...state.stepDirty, race: false, feat: false },
      })
      setRacialBonuses({})
      setSelectedRace(null)
      setSelectedFeat(null)
      setFeatSetupOpen(false)
      return
    }
    patchState({ step: nextStep })
  }

  function goToStep(next: CreatePipelineStepId) {
    const current = state.step
    const steps = stepsForPipeline(state.raceSetup, featAtLevel1)
    const nextIdx = stepIndex(next, steps)
    const curIdx = stepIndex(current, steps)
    if (nextIdx < 0 || nextIdx > curIdx) return
    if (nextIdx < curIdx) {
      // Bard 20 on step 5 (leveling) → 4 (abilities) → 5 must keep level and budgets.
      if (current === 'leveling' && next === 'abilities') {
        patchState({ step: next })
        return
      }
      clearStepFields(current, next)
      return
    }
    patchState({ step: next })
  }

  function advanceFrom(step: CreatePipelineStepId) {
    const next = nextVisibleStep(step, state.raceSetup, featAtLevel1)
    if (next) patchState({ step: next })
  }

  async function persist(options: { asDraft: boolean; allowEmptySpells?: boolean }) {
    setBusy(true)
    setError(null)
    try {
      const applied = await applyPipelineToSheet({
        state: {
          ...state,
          sheetDraft: {
            ...state.sheetDraft,
            feature_picks: state.featurePicks,
            spells: spellsToSheet(spells),
            class_asi: state.classAsi,
            class_grant_picks: state.classGrantPicks,
            subclass_setups: state.subclassSetups,
          },
        },
        featurePicks: state.featurePicks,
        classAsi: state.classAsi,
        spells,
      catalog: { backgrounds, races, classes, feats: allFeats.length ? allFeats : feats },
      featsAllowed,
    })
      const { sheet, name, level, class_name, race_name, hp } = applied

      let saved: CharacterDetail
      if (state.characterId && state.sheetVersion != null) {
        saved = await updateCharacter(state.characterId, {
          sheet_version: state.sheetVersion,
          name,
          level,
          class_name,
          race_name,
          hp_current: hp,
          hp_max: hp,
          is_draft: options.asDraft,
          sheet,
        })
      } else {
        saved = await createCharacter('2014', name, { isDraft: options.asDraft })
        saved = await updateCharacter(saved.id, {
          sheet_version: saved.sheet_version,
          name,
          level,
          class_name,
          race_name,
          hp_current: hp,
          hp_max: hp,
          is_draft: options.asDraft,
          sheet,
        })
      }

      clearPipelineState()
      if (options.asDraft) {
        navigate('/characters')
        return
      }

      // L-16: после создания сразу вход в лобби, если можно сесть игроком.
      // Онбординг листа не сжигаем: queueAfterCreate оставляет мост/тур на первое
      // открытие листа после выхода из лобби (B5). Логику посадки L-21 не трогаем.
      if (lobbyJoinCode && lobbyContextId) {
        try {
          const joined = await joinLobby(lobbyJoinCode, saved.id, 'join', {
            acknowledgeStartMismatch: true,
          })
          onboarding.markCreateHintsSeen()
          onboarding.queueAfterCreate()
          navigate(`/lobbies/${joined.lobby.id}`, {
            state: { toast: 'Герой создан и добавлен в лобби' },
          })
          return
        } catch (joinErr) {
          // owner_already_in_lobby / role_blocks_player_join — герой создан без посадки.
          if (
            joinErr instanceof ApiRequestError &&
            (joinErr.code === 'owner_already_in_lobby' ||
              joinErr.code === 'role_blocks_player_join')
          ) {
            onboarding.markCreateHintsSeen()
            onboarding.queueAfterCreate()
            navigate(`/characters/${saved.id}`, {
              state: {
                toast: 'Герой создан по правилам лобби (без посадки в состав)',
                onboardingReady: true,
              },
            })
            return
          }
          // иначе покажем лист; пользователь войдёт сам
        }
      }

      onboarding.markCreateHintsSeen()
      onboarding.queueAfterCreate()
      navigate(`/characters/${saved.id}`, {
        state: {
          toast: 'Персонаж готов',
          onboardingReady: true,
        },
      })
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Не удалось сохранить')
    } finally {
      setBusy(false)
    }
  }

  function abilitiesValid(): boolean {
    if (state.abilityMethod === 'point_buy') return isPointBuyValid(state.baseAbilities)
    if (state.abilityMethod === 'standard_array') {
      return isStandardArrayComplete(state.baseAbilities)
    }
    if (state.abilityMethod === 'roll') return isRollScoresValid(state.baseAbilities)
    return isManualScoresValid(state.baseAbilities)
  }

  function canFinishHardBlocks(): string | null {
    if (!state.race) return 'Выберите расу'
    if (raceRequiresCatalogFeat(state.raceSetup) && !state.featSetup) {
      return 'Выберите черту расы'
    }
    if (raceNeedsFeatStep(state.raceSetup) && !state.feat && !state.featAcknowledged) {
      return 'Закройте шаг черты'
    }
    if (!state.background) return 'Выберите предысторию'
    if (
      featsAllowed &&
      state.backgroundSetup &&
      grantedFeatSlugsFromCatalog(state.backgroundSetup.entry).length > 0 &&
      !state.backgroundFeatSetup
    ) {
      return 'Настройте черту предыстории'
    }
    if (!state.classRef) return 'Выберите класс'
    if (!state.classGrantPicks?.[state.classEntryId]) {
      return 'Выберите навыки и снаряжение класса'
    }
    if (!state.characterName.trim()) return 'Укажите имя на шаге расы'
    if (state.gender == null) return 'Укажите пол на шаге расы'
    if (!abilitiesValid()) return 'Закройте характеристики'
    if (!state.classes.some((row) => row.level > 0 && row.name.trim())) {
      return 'Задайте уровни в прокачке'
    }
    for (const feature of unlockedFeatures) {
      if (!isSubclassGateFeature(feature)) continue
      const row = state.classes.find((item) => item.id === feature.classEntryId)
      const setupName = state.subclassSetups?.[feature.classEntryId]?.entry?.name_ru?.trim()
      if (!row || hasSubclassSelected(row) || setupName) continue
      return `Выберите архетип для «${row.name || feature.className}» (${feature.name_ru})`
    }
    return null
  }

  function requestFinish() {
    const hard = canFinishHardBlocks()
    if (hard) {
      setToast(hard)
      return
    }
    const needsSpellPicks = state.classes.some((row) =>
      classLevelOffersSpellPicks(row, 0),
    )
    const hasSpells = (spells.known?.length ?? 0) > 0
    if (needsSpellPicks && !hasSpells) {
      setSpellWarnOpen(true)
      return
    }
    // Known casters (warlock/sorcerer/bard/…): soft warn if under budget — MC
    // sheets with other classes' spells used to skip the empty-spells gate.
    const knownGaps = spellLearnBudgets.filter((row) => {
      if (row.mode !== 'known') return false
      const cantrips = countLearnedCantripsForSlug(spells.known, row.slug)
      const leveled = countLearnedLeveledForSlug(spells.known, row.slug)
      const cantripShort = row.cantrips > 0 && cantrips < row.cantrips
      const leveledShort =
        row.leveledKnown != null &&
        row.leveledKnown > 0 &&
        leveled < row.leveledKnown
      return cantripShort || leveledShort
    })
    if (knownGaps.length > 0) {
      setSpellWarnOpen(true)
      return
    }
    void persist({ asDraft: false })
  }

  const step = state.step
  const featNote = raceFeatNoteRu(state.raceSetup)
  const needsCatalogFeat = raceRequiresCatalogFeat(state.raceSetup)
  const featStepReady = needsCatalogFeat
    ? Boolean(state.featSetup)
    : Boolean(state.feat || state.featAcknowledged)
  const featStepChoices = useMemo(() => {
    const raceSlug = state.subrace?.slug ?? state.race?.slug ?? null
    const raceParentSlug = state.subrace && state.race ? state.race.slug : null
    const size = raceGrantDef?.size ?? null
    return feats.filter((entry) => {
      const def = featGrantDefFromCatalog({
        slug: entry.slug,
        nameRu: entry.name_ru,
        data: entry.data,
      })
      if (!def) return false
      return (
        featPrerequisitesUnmet(def, {
          abilities: finalAbilities as Record<AbilityKey, number>,
          armor: {},
          hasSpellcasting: false,
          raceSlug,
          raceParentSlug,
          size,
          characterLevel: startLevel ?? 1,
        }) == null
      )
    })
  }, [
    feats,
    finalAbilities,
    raceGrantDef?.size,
    startLevel,
    state.race?.slug,
    state.subrace,
  ])
  /** Phone create hides detail (Сводка only) — open setup from card/footer. */
  const createPhoneLayout =
    typeof window !== 'undefined' && window.matchMedia(createPipelinePhoneQuery()).matches
  const createV2Inline = isV2Enabled()

  async function openRaceSetupFor(entry: CatalogEntry) {
    setSelectedRace(entry)
    let all = races
    try {
      all = await listCatalogEntries({ kind: 'race', edition: '2014' })
    } catch {
      // keep cached roots
    }
    const subraces = sortByRu(
      filterCatalogByStartRules(
        all.filter((row) => {
          if (row.parent_id !== entry.id) return false
          if (!row.is_active) return false
          // B-08 / R24: VGM/MTF forks marked selectable:false stay in DB but leave the picker.
          const data = (row.data ?? {}) as { selectable?: boolean }
          if (data.selectable === false) return false
          return true
        }),
        lobbyStart,
        'race',
      ),
      (row) => row.name_ru,
    )
    setRaceSetup({
      root: entry,
      subraces,
      required: raceSubraceRequired(entry.data) && subraces.length > 0,
    })
  }

  function applyRaceSetupConfirm(result: RaceSetupConfirm) {
    setRacialBonuses(
      mergeAbilityBonuses(
        result.def.abilityBonuses,
        result.def.abilityBonusChoices,
        result.picks.abilityBonusKeys,
        result.picks.abilityBonusModeId,
      ),
    )
    const isSub = Boolean(result.entry.parent_id)
    const rootEntry = raceSetup?.root ?? null
    const nextRaceSetup = {
      entry: catalogSnapshot(result.entry),
      rootEntry: rootEntry ? catalogSnapshot(rootEntry) : null,
      picks: result.picks,
    }
    const needsFeat =
      raceRequiresFeatPick(result.def) ||
      Boolean(result.def.featNoteRu?.trim())
    patchState({
      characterName: result.characterName,
      gender: result.gender,
      race: isSub
        ? state.race ??
          (rootEntry ? catalogRef(rootEntry) : catalogRef(result.entry))
        : catalogRef(result.entry),
      subrace: isSub ? catalogRef(result.entry) : null,
      raceSetup: nextRaceSetup,
      feat: null,
      featSetup: null,
      featAcknowledged: false,
      sheetDraft: {
        ...state.sheetDraft,
        race_grant: {
          raceCatalogId: result.entry.id,
          raceSlug: result.entry.slug,
          picks: result.picks,
        },
      },
      stepDirty: { ...state.stepDirty, race: true, feat: false },
      step: createV2Inline ? 'race' : needsFeat ? 'feat' : 'background',
    })
    if (!createV2Inline) setRaceSetup(null)
    setSelectedFeat(null)
    setFeatSetupOpen(false)
    if (createV2Inline) return
    if (needsFeat) {
      setToast(`Раса «${result.entry.name_ru}». Далее — черта.`)
    } else {
      setToast(`Раса «${result.entry.name_ru}». Далее — предыстория.`)
    }
  }

  function openBackgroundSetupFor(entry: CatalogEntry) {
    setCustomBackgroundSelected(false)
    setSelectedBackground(entry)
    // Variants live in the full campaign-filtered catalog; the card list shows roots only.
    const variants = sortByRu(backgroundVariantsForRoot(entry, backgrounds), (row) => row.name_ru)
    setBgSetup({ root: entry, variants })
  }

  function openCustomBackground() {
    setCustomBackgroundSelected(true)
    setSelectedBackground(null)
    setHomebrewBackgroundOpen(true)
  }

  function applyCustomBackground(name: string) {
    const sheetDraft = { ...state.sheetDraft }
    delete sheetDraft.background_grant
    setState({
      ...state,
      background: { id: '', slug: '', nameRu: name },
      backgroundSetup: null,
      backgroundFeatSetup: null,
      sheetDraft,
      stepDirty: { ...state.stepDirty, background: true },
      step: 'class',
    })
    setSelectedBackground(null)
    setCustomBackgroundSelected(true)
    setHomebrewBackgroundOpen(false)
    setToast(`Своя предыстория «${name}». Далее — класс.`)
  }

  async function beginCreateBackgroundFeat(
    entry: { slug: string; name_ru?: string; data?: Record<string, unknown> },
    base: CreatePipelineState,
  ) {
    const slugs = grantedFeatSlugsFromCatalog(entry)
    if (!featsAllowed || slugs.length === 0) {
      setState({
        ...base,
        backgroundFeatSetup: null,
        step: isV2Enabled() ? 'background' : 'class',
      })
      setBackgroundFeatPrompt(null)
      setToast(`Предыстория «${entry.name_ru ?? base.background?.nameRu ?? ''}». Далее — класс.`)
      return
    }
    let rows = allFeats.length ? allFeats : feats
    if (!rows.length) {
      try {
        rows = await listCatalogEntries({ kind: 'feat', edition: '2014' })
      } catch {
        rows = []
      }
    }
    const only = slugs.length === 1 ? findFeatCatalogEntry(rows, slugs[0]!) : null
    const def = only
      ? featGrantDefFromCatalog({
          slug: only.slug,
          nameRu: only.name_ru,
          data: only.data,
        })
      : null
    if (!backgroundFeatNeedsSetupDialog({ slugs, featDef: def }) && only) {
      const setup = buildChoicelessBackgroundFeatSetup({
        entry: only,
        characterLevel: startLevel ?? 1,
        proficientSkills: blockedSkillKeys,
      })
      if (setup) {
        setState({
          ...base,
          backgroundFeatSetup: setup,
          step: isV2Enabled() ? 'background' : 'class',
        })
        setBackgroundFeatPrompt(null)
        setToast(
          `Предыстория «${entry.name_ru ?? ''}»: черта «${only.name_ru}». Далее — класс.`,
        )
        return
      }
    }
    setState({ ...base, backgroundFeatSetup: null, step: 'background' })
    setBackgroundFeatPrompt({
      slugs,
      forcedSlug: slugs.length === 1 ? slugs[0]! : null,
    })
    setToast(`Предыстория «${entry.name_ru ?? ''}». Настрой черту.`)
  }

  function openClassSetupFor(entry: CatalogEntry) {
    setSelectedClass(entry)
    const def = resolveClassGrantDef({
      className: entry.name_ru,
      catalogSlug: entry.slug,
      catalogData: entry.data,
    })
    if (!def) {
      setToast('Нет пакета владений для класса')
      return
    }
    const entryId = state.classEntryId || createClassLevel().id
    const initialLevel = startLevel ?? 1
    const nextClasses = [
      createClassLevel({
        id: entryId,
        name: entry.name_ru,
        catalog_id: entry.id,
        level: initialLevel,
      }),
    ]
    const classChanged =
      Boolean(state.classRef?.id) && state.classRef?.id !== entry.id
    if (classChanged) {
      setSpells(
        resetSpellsForClassChange({
          prev: spells,
          remainingClasses: nextClasses,
          dropUntagged: true,
        }),
      )
    }
    patchState({
      classRef: catalogRef(entry),
      classEntryId: entryId,
      classes: nextClasses,
      hpChoices: ensureHpChoices(nextClasses, []),
      classGrantPicks: classChanged ? {} : state.classGrantPicks,
      subclassSetups: classChanged ? {} : state.subclassSetups,
      featurePicks: classChanged ? emptyFeaturePicks() : state.featurePicks,
      classAsi: classChanged ? [] : state.classAsi,
      stepDirty: { ...state.stepDirty, class: true },
    })
    setClassSetup({
      def,
      mode: 'start',
      classEntryId: entryId,
      openWizardAfter: false,
    })
  }

  let cards = null
  let detail = null
  let footer = null

  if (step === 'race') {
    const selectedMatchesApplied =
      !selectedRace ||
      selectedRace.id === state.race?.id ||
      selectedRace.id === state.subrace?.id ||
      selectedRace.id === state.raceSetup?.rootEntry?.id
    const raceReady = Boolean(
      state.race &&
        state.characterName.trim() &&
        state.gender != null &&
        selectedMatchesApplied,
    )
    cards = (
      <CatalogCardList
        resetToken={step}
        sourcesAlwaysOpen={isV2Enabled() && Boolean(selectedRace)}
        items={races.map((entry) => ({
          id: entry.id,
          title: entry.name_ru,
          subtitle: entry.name_en ?? undefined,
          source: catalogSourceLabelRu(entry.source),
          meta:
            isV2Enabled() && !selectedRace
              ? null
              : raceCardMeta(entry),
        }))}
        selectedId={selectedRace?.id ?? state.race?.id ?? null}
        onSelect={(id) => {
          const entry = races.find((row) => row.id === id) ?? null
          setSelectedRace(entry)
          if (entry && (createPhoneLayout || createV2Inline)) void openRaceSetupFor(entry)
        }}
      />
    )
    detail =
      createV2Inline && raceSetup ? (
        <Stack gap={12}>
          <div className="create-pipeline__detail-head">
          {createPhoneLayout ? (
            <Button variant="ghost" onClick={() => setRaceSetup(null)}>
              ← К списку рас
            </Button>
          ) : null}
          <Text as="h2">{state.subrace?.nameRu ?? selectedRace?.name_ru ?? 'Раса'}</Text>
          {selectedRace?.name_en ? <Text tone="muted">{selectedRace.name_en}</Text> : null}
          {selectedRace?.source ? (
            <Text tone="muted">Источник: {catalogSourceChipLabel(selectedRace.source)}</Text>
          ) : null}
          </div>
          <RaceSetupDialog
            inline
            open
            edition="2014"
            root={raceSetup.root}
            subraces={raceSetup.subraces}
            subraceRequired={raceSetup.required}
            abilities={state.baseAbilities as Record<AbilityKey, number>}
            armor={EMPTY_ARMOR}
            hasSpellcasting={hasCasterClass}
            hasAnySpellcasting={hasAnySpellcasting}
            backgroundSlug={state.backgroundSetup?.entry.slug ?? null}
            allowedSources={lobbyStart?.allowed_sources ?? null}
            allowUa={Boolean(lobbyCampaign?.edition_2014.ua_allowed)}
            characterName={state.characterName}
            deferFeatPick
            gender={state.gender}
            enableNameGeneration
            onClose={() => setRaceSetup(null)}
            onConfirm={applyRaceSetupConfirm}
          />
        </Stack>
      ) : (
      <CatalogDetailPanel
        kind="race"
        entry={selectedRace}
        emptyTitle={state.race?.nameRu ?? 'Раса'}
      >
        {state.characterName.trim() ? (
          <Text tone="muted">Имя: {state.characterName.trim()}</Text>
        ) : (
          <Text tone="muted">Имя и пол укажешь в окне настройки расы.</Text>
        )}
        {state.gender ? (
          <Text tone="muted">Пол: {CHARACTER_GENDER_LABELS[state.gender]}</Text>
        ) : null}
        <Button
          variant={isV2Enabled() ? 'secondary' : 'primary'}
          disabled={!selectedRace}
          onClick={() => {
            if (!selectedRace) return
            void openRaceSetupFor(selectedRace)
          }}
        >
          Выбрать и настроить
        </Button>
        {state.race ? <Text tone="muted">Выбрано: {state.race.nameRu}</Text> : null}
      </CatalogDetailPanel>
      )
    footer = (
      <Button
        disabled={isV2Enabled() ? !raceReady : !raceReady && !selectedRace}
        onClick={() => {
          if (raceReady) {
            advanceFrom('race')
            return
          }
          if (selectedRace) void openRaceSetupFor(selectedRace)
        }}
      >
        {raceReady
          ? raceNeedsFeatStep(state.raceSetup)
            ? 'Далее · Черта'
            : 'Далее · Предыстория'
          : isV2Enabled() && selectedRace
            ? raceNeedsFeatStep(state.raceSetup)
              ? 'Далее · Черта'
              : 'Далее · Предыстория'
            : 'Настроить расу'}
      </Button>
    )
  }

  if (step === 'feat') {
    cards = (
      <CatalogCardList
        resetToken={step}
        sourcesAlwaysOpen={isV2Enabled()}
        items={featStepChoices.map((entry) => ({
          id: entry.id,
          title: entry.name_ru,
          subtitle: entry.name_en ?? undefined,
          source: entry.source,
        }))}
        selectedId={selectedFeat?.id ?? state.feat?.id ?? null}
        onSelect={(id) => {
          const entry = featStepChoices.find((row) => row.id === id) ?? null
          setSelectedFeat(entry)
          // Phone hides detail (Сводка only) — open setup like race/background/class.
          if (entry && createPhoneLayout) setFeatSetupOpen(true)
        }}
        emptyText={
          needsCatalogFeat
            ? 'Выбери черту из каталога (раса даёт черту с 1 уровня)'
            : 'В каталоге пока мало черт — можно отметить заметку расы и продолжить'
        }
      />
    )
    detail = (
      <CatalogDetailPanel
        kind="feat"
        entry={selectedFeat}
        emptyTitle="Черта"
        emptyHint={
          needsCatalogFeat
            ? 'Раса даёт черту с 1 уровня — настрой её здесь (не в попапе расы).'
            : featNote || 'Раса даёт черту с 1 уровня.'
        }
      >
        {featNote && !needsCatalogFeat ? (
          <Text>
            Заметка расы: {featNote}
          </Text>
        ) : null}
        <div className="create-pipeline__method-row">
          <Button
            variant={isV2Enabled() ? 'secondary' : 'primary'}
            disabled={!selectedFeat && !state.featSetup}
            onClick={() => setFeatSetupOpen(true)}
          >
            {state.featSetup ? 'Сменить черту' : 'Выбрать и настроить'}
          </Button>
          {!needsCatalogFeat ? (
            <Button
              variant="secondary"
              onClick={() => {
                patchState({
                  feat: null,
                  featSetup: null,
                  featAcknowledged: true,
                  stepDirty: { ...state.stepDirty, feat: true },
                  // Same as catalog feat confirm: finish block → next step.
                  step: 'background',
                })
                setToast('Черта отмечена. Далее — предыстория.')
              }}
            >
              Отметить без каталога
            </Button>
          ) : null}
        </div>
        {state.featSetup ? (
          <Text tone="muted">Выбрано: {state.featSetup.entry.name_ru}</Text>
        ) : state.feat ? (
          <Text tone="muted">Выбрано: {state.feat.nameRu}</Text>
        ) : state.featAcknowledged ? (
          <Text tone="muted">Черта отмечена без карточки каталога</Text>
        ) : null}
      </CatalogDetailPanel>
    )
    footer = (
      <Button
        disabled={!featStepReady && !selectedFeat && needsCatalogFeat}
        onClick={() => {
          if (featStepReady) {
            advanceFrom('feat')
            return
          }
          setFeatSetupOpen(true)
        }}
      >
        {featStepReady ? 'Далее · Предыстория' : 'Настроить черту'}
      </Button>
    )
  }

  if (step === 'background') {
    const backgroundRoots = backgrounds.filter((entry) => isBackgroundComboboxRoot(entry))
    const customApplied = Boolean(state.background && !state.background.id)
    const showCustomBackground =
      !lobbyStart || sourceMatchesAllowed('phb', lobbyStart.allowed_sources)
    cards = (
      <CatalogCardList
        resetToken={step}
        sourcesAlwaysOpen={isV2Enabled()}
        items={[
          ...(showCustomBackground
            ? [
                {
                  id: CUSTOM_BACKGROUND_CARD_ID,
                  title: 'Своя предыстория',
                  subtitle: 'Custom background',
                  source: catalogSourceLabelRu('phb'),
                  meta: 'Название на листе',
                },
              ]
            : []),
          ...backgroundRoots.map((entry) => ({
            id: entry.id,
            title: entry.name_ru,
            subtitle: entry.name_en ?? undefined,
            source: catalogSourceLabelRu(entry.source),
            meta: backgroundCardMeta(entry),
          })),
        ]}
        selectedId={
          customBackgroundSelected || customApplied
            ? CUSTOM_BACKGROUND_CARD_ID
            : (selectedBackground?.id ?? state.background?.id ?? null)
        }
        onSelect={(id) => {
          if (id === CUSTOM_BACKGROUND_CARD_ID) {
            setCustomBackgroundSelected(true)
            setSelectedBackground(null)
            if (createPhoneLayout) openCustomBackground()
            return
          }
          const entry = backgroundRoots.find((row) => row.id === id) ?? null
          setCustomBackgroundSelected(false)
          setSelectedBackground(entry)
          if (entry && (createPhoneLayout || createV2Inline)) openBackgroundSetupFor(entry)
        }}
      />
    )
    detail = customBackgroundSelected || customApplied ? (
      <Stack gap={12}>
        <Text as="h2">Своя предыстория</Text>
        <Text tone="muted">
          Название на листе. Навыки, владения и умение задаёшь сам.
        </Text>
        <Button onClick={() => openCustomBackground()}>Настроить свою предысторию</Button>
        {state.background ? (
          <Text tone="muted">Выбрано: {state.background.nameRu}</Text>
        ) : null}
      </Stack>
    ) :       createV2Inline && bgSetup ? (
      <Stack gap={12}>
        <div className="create-pipeline__detail-head">
        {createPhoneLayout ? (
          <Button variant="ghost" onClick={() => setBgSetup(null)}>
            ← К списку предысторий
          </Button>
        ) : null}
        <Text as="h2">{selectedBackground?.name_ru ?? 'Предыстория'}</Text>
        {selectedBackground?.name_en ? (
          <Text tone="muted">{selectedBackground.name_en}</Text>
        ) : null}
        {selectedBackground?.source ? (
          <Text tone="muted">Источник: {catalogSourceChipLabel(selectedBackground.source)}</Text>
        ) : null}
        </div>
        <BackgroundSetupDialog
            inline
            open
            root={bgSetup.root}
            variants={bgSetup.variants}
            blockedLanguageNames={blockedLanguageNames}
            onClose={() => setBgSetup(null)}
            onConfirm={(result: BackgroundSetupConfirm) => {
              const nextState: CreatePipelineState = {
                ...state,
                background: catalogRef(result.entry),
                backgroundSetup: {
                  entry: catalogSnapshot(result.entry),
                  picks: result.picks,
                },
                backgroundFeatSetup: null,
              }
              const classCatalogByEntryId = Object.fromEntries(
                nextState.classes.map((row) => {
                  const catalog =
                    classes.find((item) => item.id === row.catalog_id) ||
                    classes.find(
                      (item) =>
                        item.name_ru.trim().toLowerCase() ===
                        row.name.trim().toLowerCase(),
                    ) ||
                    null
                  return [row.id, catalog]
                }),
              )
              const gear = materializeCreatePipelineGear({
                state: nextState,
                backgroundEntry: result.entry,
                classCatalogByEntryId,
                spells,
                ensureWizardBook: true,
              })
              setSpells(gear.spells)
              const committed: CreatePipelineState = {
                ...nextState,
                sheetDraft: {
                  ...nextState.sheetDraft,
                  ...gear.sheetDraftPatch,
                  background_grant: {
                    backgroundCatalogId: result.entry.id,
                    backgroundSlug: result.entry.slug,
                    picks: result.picks,
                  },
                },
                stepDirty: { ...nextState.stepDirty, background: true },
              }
              if (!isV2Enabled()) setBgSetup(null)
              setCustomBackgroundSelected(false)
              void beginCreateBackgroundFeat(result.entry, committed)
            }}
          />
      </Stack>
    ) : (
      <CatalogDetailPanel
        kind="background"
        entry={selectedBackground}
        emptyTitle={state.background?.nameRu ?? 'Предыстория'}
      >
        <Button
          variant={isV2Enabled() ? 'secondary' : 'primary'}
          disabled={!selectedBackground}
          onClick={() => {
            if (!selectedBackground) return
            openBackgroundSetupFor(selectedBackground)
          }}
        >
          Выбрать и настроить
        </Button>
        {state.background ? (
          <Text tone="muted">Выбрано: {state.background.nameRu}</Text>
        ) : null}
        {state.backgroundFeatSetup ? (
          <Text tone="muted">Черта: {state.backgroundFeatSetup.entry.name_ru}</Text>
        ) : null}
      </CatalogDetailPanel>
    )
    footer = (
      <Button
        disabled={
          isV2Enabled()
            ? !state.background
            : !state.background && !selectedBackground && !customBackgroundSelected
        }
        onClick={() => {
          if (state.background) {
            const needsFeat =
              featsAllowed &&
              state.backgroundSetup &&
              grantedFeatSlugsFromCatalog(state.backgroundSetup.entry).length > 0 &&
              !state.backgroundFeatSetup
            if (needsFeat && state.backgroundSetup) {
              void beginCreateBackgroundFeat(state.backgroundSetup.entry, state)
              return
            }
            advanceFrom('background')
            return
          }
          if (customBackgroundSelected) {
            openCustomBackground()
            return
          }
          if (selectedBackground) openBackgroundSetupFor(selectedBackground)
        }}
      >
        {state.background || (isV2Enabled() && (selectedBackground || customBackgroundSelected))
          ? 'Далее · Класс'
          : customBackgroundSelected
            ? 'Настроить свою предысторию'
            : 'Настроить предысторию'}
      </Button>
    )
  }

  if (step === 'class') {
    cards = (
      <CatalogCardList
        resetToken={step}
        sourcesAlwaysOpen={isV2Enabled()}
        items={classes.map((entry) => ({
          id: entry.id,
          title: entry.name_ru,
          subtitle: entry.name_en ?? undefined,
          source: catalogSourceLabelRu(entry.source),
        }))}
        selectedId={selectedClass?.id ?? state.classRef?.id ?? null}
        onSelect={(id) => {
          const entry = classes.find((row) => row.id === id) ?? null
          setSelectedClass(entry)
          if (entry && (createPhoneLayout || createV2Inline)) openClassSetupFor(entry)
        }}
      />
    )
    detail =
      createV2Inline && classSetup ? (
        <Stack gap={12}>
          <div className="create-pipeline__detail-head">
          {createPhoneLayout ? (
            <Button variant="ghost" onClick={() => setClassSetup(null)}>
              ← К списку классов
            </Button>
          ) : null}
          <Text as="h2">{selectedClass?.name_ru ?? 'Класс'}</Text>
          {selectedClass?.name_en ? (
            <Text tone="muted">{selectedClass.name_en}</Text>
          ) : null}
          {selectedClass?.source ? (
            <Text tone="muted">Источник: {catalogSourceChipLabel(selectedClass.source)}</Text>
          ) : null}
          </div>
          <ClassSetupDialog
            inline
            open
            def={classSetup.def}
            mode={classSetup.mode}
            blockedSkillKeys={blockedSkillKeys}
            blockedToolNames={blockedToolNames}
            edition="2014"
            forcedStartingKit={classSetup.mode === 'start' ? forcedKit : null}
            onClose={() => setClassSetup(null)}
            onConfirm={(picks: ClassGrantPicks) => {
              const entryId = classSetup.classEntryId ?? state.classEntryId
              commitClassGrantPicks(entryId, picks, {
                openWizardAfter: classSetup.openWizardAfter,
                toast: 'Класс настроен. Далее — характеристики.',
              })
            }}
          />
          {isV2Enabled() &&
          (selectedClass?.name_ru === 'Друид' || selectedClass?.slug === 'druid') ? (
            <V2DruidTceOptions
              classEntryId={
                classSetup.classEntryId || state.classEntryId || selectedClass?.id || 'druid'
              }
              classLevel={
                state.classes.find(
                  (row) =>
                    row.id ===
                    (classSetup.classEntryId || state.classEntryId || selectedClass?.id),
                )?.level ?? 1
              }
              featurePicks={state.featurePicks ?? emptyFeaturePicks()}
              onChange={(next) =>
                patchState({
                  featurePicks: next,
                  sheetDraft: {
                    ...state.sheetDraft,
                    feature_picks: featurePicksToSheet(next),
                  },
                })
              }
            />
          ) : null}
        </Stack>
      ) : (
      <CatalogDetailPanel
        kind="class"
        entry={selectedClass}
        emptyTitle={state.classRef?.nameRu ?? 'Класс'}
      >
        <Button
          variant={isV2Enabled() ? 'secondary' : 'primary'}
          disabled={!selectedClass}
          onClick={() => {
            if (!selectedClass) return
            openClassSetupFor(selectedClass)
          }}
        >
          Выбрать и настроить
        </Button>
        {state.classRef && state.classGrantPicks?.[state.classEntryId] ? (
          <Text tone="muted">
            Класс «{state.classRef.nameRu}»: навыки и снаряжение сохранены
          </Text>
        ) : state.classRef ? (
          <Text tone="muted">Класс зафиксирован — завершите диалог владений</Text>
        ) : null}
      </CatalogDetailPanel>
    )
    const classReady = Boolean(
      state.classRef && state.classGrantPicks?.[state.classEntryId],
    )
    footer = (
      <Button
        disabled={isV2Enabled() ? !classReady : !classReady && !selectedClass}
        onClick={() => {
          if (classReady) {
            advanceFrom('class')
            return
          }
          if (selectedClass) openClassSetupFor(selectedClass)
        }}
      >
        {classReady || (isV2Enabled() && selectedClass)
          ? 'Далее · Характеристики'
          : 'Настроить класс'}
      </Button>
    )
  }

  if (step === 'abilities') {
    cards = (
      <Stack gap={8}>
        <Text tone="muted">Итог с расовыми бонусами</Text>
        <div className="create-pipeline__ability-summary">
          {Object.entries(finalAbilities).map(([key, score]) => {
            const bonus = racialBonuses[key as keyof typeof racialBonuses] ?? 0
            const mod = Math.floor((Number(score) - 10) / 2)
            const modLabel = `${mod >= 0 ? '+' : ''}${mod}`
            return (
              <div key={key} className="create-pipeline__ability-summary-row">
                <Text>{ABILITY_NAMES[key as keyof typeof ABILITY_NAMES] ?? key}</Text>
                <Text>
                  {isV2Enabled()
                    ? `${score} (${modLabel})${bonus ? ` · ${bonus > 0 ? '+' : ''}${bonus} раса` : ''}`
                    : `${score} (${modLabel})`}
                  {!isV2Enabled() && bonus ? (
                    <span className="create-pipeline__ability-summary-bonus">
                      {' '}
                      ({bonus > 0 ? '+' : ''}
                      {bonus} раса)
                    </span>
                  ) : null}
                </Text>
              </div>
            )
          })}
        </div>
      </Stack>
    )
    detail = (
      <AbilitiesStep
        method={state.abilityMethod}
        baseAbilities={state.baseAbilities}
        racialBonuses={racialBonuses}
        classSlug={state.classRef?.slug ?? null}
        allowedMethods={abilityMethodsAllowed}
        onMethodChange={(method) => patchState({ abilityMethod: method })}
        onBaseChange={(baseAbilities) =>
          patchState({ baseAbilities, stepDirty: { ...state.stepDirty, abilities: true } })
        }
      />
    )
    footer = (
      <Button
        disabled={!abilitiesValid()}
        onClick={() => {
          patchState({
            hpChoices: ensureHpChoices(state.classes, state.hpChoices),
          })
          advanceFrom('abilities')
        }}
      >
        Далее · Прокачка
      </Button>
    )
  }

  if (step === 'leveling') {
    cards = (
      <Stack gap={8}>
        <Text as={isV2Enabled() ? 'h3' : undefined} className={isV2Enabled() ? 'create-pipeline__section-title' : undefined}>
          {isV2Enabled() ? 'Итог' : `Уровень персонажа: ${totalCharacterLevel(state.classes)}`}
        </Text>
        {state.classes.map((row) => (
          <Text key={row.id} tone="muted">
            {isV2Enabled()
              ? `${row.name || '—'} ${row.level} · всего ${totalCharacterLevel(state.classes)}`
              : `${row.name || '—'} ${row.level}`}
          </Text>
        ))}
        {isV2Enabled() ? (
          <div className="v2-create__level-summary">
            <div className="v2-create__level-summary-row">
              <Text tone="muted">Мастерство</Text>
              <Text>{`+${proficiencyBonusForTotalLevel(totalCharacterLevel(state.classes))}`}</Text>
            </div>
            <div className="v2-create__level-summary-row">
              <Text tone="muted">Хиты</Text>
              <Text>
                {formatCreateHpBrief({
                  classes: state.classes,
                  primaryClassEntryId: state.classEntryId,
                  hpChoices: state.hpChoices,
                  constitutionScore: wizardAbilities.con ?? 10,
                })}
              </Text>
            </div>
            <div className="v2-create__level-summary-row">
              <Text tone="muted">Ячейки</Text>
              <Text>
                {spellcastingSuggestion && spellcastingSuggestion.progression !== 'none'
                  ? formatCreateSlotBrief(spellcastingSuggestion.slots)
                  : 'нет ячеек'}
              </Text>
            </div>
            <div className="v2-create__level-summary-row v2-create__level-summary-row--skills">
              <Text tone="muted">Умения</Text>
              <Text>
                {(() => {
                  const skillLabels = SKILL_DEFS.filter(
                    (skill) => wizardProficiencies.skills[skill.key]?.is_proficient,
                  ).map((skill) => skill.label)
                  const styles = listFightingStyleIds(state.featurePicks ?? emptyFeaturePicks())
                    .map((id) => fightingStyleById(id)?.nameRu)
                    .filter((name): name is string => Boolean(name))
                  const subclassNames = Object.values(state.subclassSetups ?? {})
                    .map((setup) => setup.entry.name_ru)
                    .filter(Boolean)
                  const featName = state.featSetup?.entry.name_ru
                  const parts = [
                    ...styles.map((name) => `Боевой стиль: ${name}`),
                    ...subclassNames.map((name) => `Архетип: ${name}`),
                    featName ? `Черта: ${featName}` : null,
                    skillLabels.length ? skillLabels.join(', ') : null,
                  ].filter((part): part is string => Boolean(part))
                  return parts.length ? parts.join(' · ') : '—'
                })()}
              </Text>
            </div>
          </div>
        ) : null}
        {spellcastingSuggestion && spellcastingSuggestion.progression !== 'none' ? (
          <Text tone="muted">
            {spellcastingSuggestion.max_prepared == null
              ? `Известно: ${spells.known.filter((row) => row.level > 0).length}`
              : `Подготовка: до ${spellcastingSuggestion.max_prepared}`}
          </Text>
        ) : null}
      </Stack>
    )
    detail = (
      <LevelingStep
        classes={state.classes}
        classCatalog={classes}
        abilities={wizardAbilities}
        hpChoices={state.hpChoices}
        primaryClassEntryId={state.classEntryId}
        hasClassGrantPicks={hasClassGrantPicks}
        racialSpells={raceGrantDef?.racialSpells ?? []}
        hasCasterClass={hasCasterClass}
        featNoteRu={featNote}
        onClassesChange={(next) => {
          let clamped = next
          if (startLevel != null && next.length === 1) {
            clamped = next.map((row) => ({ ...row, level: startLevel }))
          }
          const removedEntry =
            (state.classes?.length ?? 0) > clamped.length ||
            state.classes.some((row) => !clamped.some((n) => n.id === row.id))
          if (removedEntry) {
            setSpells(
              resetSpellsForClassChange({
                prev: spells,
                remainingClasses: clamped,
                dropUntagged: false,
              }),
            )
          }
          setState((prev) => {
            const merged = clamped.map((row) => {
              const old = prev.classes.find((item) => item.id === row.id)
              if (!old) return row
              return {
                ...row,
                subclass_name: row.subclass_name.trim() ? row.subclass_name : old.subclass_name,
                subclass_catalog_id: row.subclass_catalog_id ?? old.subclass_catalog_id,
              }
            })
            return {
              ...prev,
              classes: merged,
              hpChoices: ensureHpChoices(merged, prev.hpChoices),
              subclassSetups: pruneSubclassSetupsForClasses(prev.subclassSetups, merged),
              stepDirty: { ...prev.stepDirty, leveling: true },
            }
          })
        }}
        onHpChoicesChange={(hpChoices) => patchState({ hpChoices })}
        onChangeArchetype={(classEntryId) => {
          void openArchetypePicker(classEntryId)
        }}
        onMulticlassAdded={(classEntryId, nextClasses) => {
          beginMulticlassGrant(classEntryId, nextClasses)
        }}
        onOpenChoices={(classEntryId) => {
          const row = state.classes.find((item) => item.id === classEntryId)
          if (!row) {
            setToast('Сначала зафиксируйте класс')
            return
          }
          const isPrimary = classEntryId === state.classEntryId
          if (!state.classGrantPicks?.[classEntryId]) {
            // Primary should already have picks from the class step; MC still opens setup.
            if (isPrimary) {
              setToast('Вернитесь на шаг «Класс» и настройте владения')
              return
            }
            beginMulticlassGrant(classEntryId)
            return
          }
          openFeatureWizardForClass(classEntryId)
        }}
        onOpenSpells={() => {
          setGrimoireClassFilter(null)
          setSpellsOpen('grimoire')
        }}
        onOpenSpellsForClass={(slug) => {
          setGrimoireClassFilter(slug)
          setSpellsOpen('grimoire')
        }}
        onOpenPrepare={
          spellLearnBudgets.some((row) => row.mode === 'spellbook') ||
          spellLearnBudget?.mode === 'spellbook'
            ? () => setSpellsOpen('prepare')
            : undefined
        }
        spellBudgetMeta={
          spellLearnBudgets.length > 1
            ? formatNamedCantripBudgets(
                spellLearnBudgets,
                Object.fromEntries(
                  spellLearnBudgets.map((row) => [
                    row.slug,
                    countLearnedCantripsForSlug(spells.known, row.slug),
                  ]),
                ),
              )
            : null
        }
        spellClassBudgets={
          spellLearnBudgets.length > 0
            ? spellLearnBudgets.map((row) => ({
                slug: row.slug,
                labelRu: row.labelRu,
                mode: row.mode,
                cantripsKnown: countLearnedCantripsForSlug(spells.known, row.slug),
                cantripsMax: row.cantrips,
                leveledKnown: countLearnedLeveledForSlug(spells.known, row.slug),
                leveledKnownMax: row.leveledKnown,
              }))
            : null
        }
        spellcasting={
          spellcastingSuggestion && spellcastingSuggestion.progression !== 'none'
            ? {
                labelRu: spellLearnBudget?.labelRu ?? spellcastingSuggestion.labelRu,
                mode: spellLearnBudget?.mode,
                maxPrepared: spellcastingSuggestion.max_prepared,
                knownLeveled: countLearnedLeveled(spells.known),
                preparedLeveled: countPreparedLeveled(spells.known),
                cantripsKnown: countLearnedCantrips(spells.known),
                cantripsMax:
                  spellLearnBudgets.length > 1
                    ? totalCantripsBudget(spellLearnBudgets)
                    : (spellLearnBudget?.cantrips ?? null),
                leveledKnownMax: spellLearnBudget?.leveledKnown ?? null,
                freeBookLeft:
                  spellLearnBudget?.mode === 'spellbook'
                    ? remainingFreeSpellbookSlots(
                        spells.known,
                        state.classes.find((row) =>
                          /волшебник|wizard|маг/i.test(row.name),
                        )?.level ?? 1,
                      )
                    : null,
                unpreparedLeveled: spells.known.filter(
                  (spell) => spell.level > 0 && !spell.prepared,
                ).length,
                slots: spellcastingSuggestion.slots,
                pactSlots: spellcastingSuggestion.pact_slots,
              }
            : null
        }
      />
    )
    footer = (
      <div className="create-pipeline__footer-actions">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void persist({ asDraft: true })}
          aria-label="Сохранить черновик"
        >
          {isV2Enabled() ? <CreateDraftButtonLabel /> : 'Сохранить черновик'}
        </Button>
        <Button disabled={busy} onClick={requestFinish}>
          Готово
        </Button>
      </div>
    )
  }

  const backTarget = prevVisibleStep(step, state.raceSetup, featAtLevel1)

  return (
    <main className="page page--app page--create-pipeline">
      <div className={isV2Enabled() ? 'v2-create__topbar' : 'create-pipeline__topbar'}>
        <Link className="back-link" to="/characters">
          ← К списку
        </Link>
        <Text tone="muted">
          {isV2Enabled()
            ? createV2EditionLabel('2014', Boolean(lobbyStart))
            : lobbyStart
              ? 'Создание для лобби · D&D 2014'
              : 'Создание · D&D 2014'}
        </Text>
        <p className="onboarding-edition-hint">
          {isV2Enabled() ? CREATE_V2_EDITION_LOCK : EDITION_HINT}
        </p>
      </div>
      {lobbyStartSummary.length ? (
        <ul className="campaign-rules-summary">
          {lobbyStartSummary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {error ? <Text tone="danger">{error}</Text> : null}
      <CreatePipelineShell
        step={step}
        steps={visibleSteps}
        title="Создание персонажа"
        subtitle="Раса → черта* → предыстория → класс → характеристики → прокачка"
        stepHint={
          <StepHint step={step} visible={isV2Enabled() || onboarding.showCreateHints} />
        }
        cards={cards}
        detail={detail}
        footer={footer}
        detailPrimary={
          step === 'abilities' ||
          step === 'leveling' ||
          (createPhoneLayout &&
            isV2Enabled() &&
            ((step === 'race' && Boolean(raceSetup)) ||
              (step === 'background' && Boolean(bgSetup)) ||
              (step === 'class' && Boolean(classSetup))))
        }
        onStepClick={(id) => goToStep(id as CreatePipelineStepId)}
        onBack={
          backTarget
            ? () => goToStep(backTarget)
            : () => navigate('/characters')
        }
      />

      <BackgroundSetupDialog
        open={Boolean(bgSetup) && !createV2Inline}
        root={bgSetup?.root ?? null}
        variants={bgSetup?.variants ?? []}
        blockedLanguageNames={blockedLanguageNames}
        onClose={() => setBgSetup(null)}
        onConfirm={(result: BackgroundSetupConfirm) => {
          const nextState: CreatePipelineState = {
            ...state,
            background: catalogRef(result.entry),
            backgroundSetup: {
              entry: catalogSnapshot(result.entry),
              picks: result.picks,
            },
            backgroundFeatSetup: null,
          }
          const classCatalogByEntryId = Object.fromEntries(
            nextState.classes.map((row) => {
              const catalog =
                classes.find((item) => item.id === row.catalog_id) ||
                classes.find(
                  (item) =>
                    item.name_ru.trim().toLowerCase() ===
                    row.name.trim().toLowerCase(),
                ) ||
                null
              return [row.id, catalog]
            }),
          )
          const gear = materializeCreatePipelineGear({
            state: nextState,
            backgroundEntry: result.entry,
            classCatalogByEntryId,
            spells,
            ensureWizardBook: true,
          })
          setSpells(gear.spells)
          const committed: CreatePipelineState = {
            ...nextState,
            sheetDraft: {
              ...nextState.sheetDraft,
              ...gear.sheetDraftPatch,
              background_grant: {
                backgroundCatalogId: result.entry.id,
                backgroundSlug: result.entry.slug,
                picks: result.picks,
              },
            },
            stepDirty: { ...nextState.stepDirty, background: true },
          }
          setBgSetup(null)
          setCustomBackgroundSelected(false)
          void beginCreateBackgroundFeat(result.entry, committed)
        }}
      />

      <HomebrewBackgroundDialog
        open={homebrewBackgroundOpen}
        initialName={
          state.background && !state.background.id ? state.background.nameRu : ''
        }
        onClose={() => setHomebrewBackgroundOpen(false)}
        onConfirm={(name) => applyCustomBackground(name)}
      />

      <RaceSetupDialog
        open={Boolean(raceSetup) && !createV2Inline}
        edition="2014"
        root={raceSetup?.root ?? null}
        subraces={raceSetup?.subraces ?? []}
        subraceRequired={raceSetup?.required ?? false}
        abilities={state.baseAbilities as Record<AbilityKey, number>}
        armor={EMPTY_ARMOR}
        hasSpellcasting={hasCasterClass}
        hasAnySpellcasting={hasAnySpellcasting}
        backgroundSlug={state.backgroundSetup?.entry.slug ?? null}
        allowedSources={lobbyStart?.allowed_sources ?? null}
        allowUa={Boolean(lobbyCampaign?.edition_2014.ua_allowed)}
        characterName={state.characterName}
        deferFeatPick
        gender={state.gender}
        enableNameGeneration
        onClose={() => setRaceSetup(null)}
        onConfirm={applyRaceSetupConfirm}
      />

      <FeatSetupDialog
        open={featSetupOpen}
        edition="2014"
        title="Черта расы"
        abilities={state.baseAbilities as Record<AbilityKey, number>}
        armor={EMPTY_ARMOR}
        hasSpellcasting={hasCasterClass}
        hasAnySpellcasting={hasAnySpellcasting}
        raceSlug={state.subrace?.slug ?? state.race?.slug ?? null}
        raceParentSlug={
          state.subrace && state.race ? state.race.slug : null
        }
        characterLevel={startLevel ?? 1}
        takenSlugs={[]}
        classSlugs={state.classRef ? [state.classRef.slug] : []}
        backgroundSlug={state.backgroundSetup?.entry.slug ?? null}
        proficientSkills={blockedSkillKeys}
        knownLanguages={blockedLanguageNames}
        knownTools={blockedToolNames}
        takenFightingStyles={listFightingStyleIds(state.featurePicks ?? emptyFeaturePicks())}
        knownSpellSlugs={(spells.known ?? [])
          .map((spell) => spell.catalog_id)
          .filter((slug): slug is string => Boolean(slug))}
        pactBoon={(() => {
          const warlock = state.classes.find((row) => {
            const name = row.name.trim().toLowerCase()
            return name === 'колдун' || name === 'warlock'
          })
          if (!warlock) return null
          return getFeaturePick(state.featurePicks ?? emptyFeaturePicks(), warlock.id, 'pact_boon')
        })()}
        ownedInvocationIds={(() => {
          const warlock = state.classes.find((row) => {
            const name = row.name.trim().toLowerCase()
            return name === 'колдун' || name === 'warlock'
          })
          if (!warlock) return []
          return getFeaturePickList(
            state.featurePicks ?? emptyFeaturePicks(),
            warlock.id,
            'eldritch_invocations',
          )
        })()}
        allowedSources={lobbyStart?.allowed_sources ?? null}
        allowUa={Boolean(lobbyCampaign?.edition_2014.ua_allowed)}
        forcedSlug={selectedFeat?.slug ?? state.feat?.slug ?? null}
        initialEntry={selectedFeat}
        onClose={() => setFeatSetupOpen(false)}
        onConfirm={(result: FeatSetupResult) => {
          const racePicks = state.raceSetup?.picks
          const nextRaceSetup = state.raceSetup
            ? {
                ...state.raceSetup,
                picks: {
                  ...(racePicks ?? state.raceSetup.picks),
                  featCatalogId: result.entry.id,
                },
              }
            : null
          patchState({
            feat: catalogRef(result.entry),
            featSetup: {
              entry: catalogSnapshot(result.entry),
              picks: result.picks,
              applied: result.applied,
            },
            featAcknowledged: true,
            raceSetup: nextRaceSetup,
            sheetDraft: {
              ...state.sheetDraft,
              race_grant: nextRaceSetup
                ? {
                    raceCatalogId: nextRaceSetup.entry.id,
                    raceSlug: nextRaceSetup.entry.slug,
                    picks: nextRaceSetup.picks,
                  }
                : state.sheetDraft.race_grant,
            },
            stepDirty: { ...state.stepDirty, feat: true },
            // Same as race/background: finish setup → jump to next block.
            step: 'background',
          })
          setSelectedFeat(result.entry)
          setFeatSetupOpen(false)
          setToast(`Черта «${result.entry.name_ru}». Далее — предыстория.`)
        }}
      />

      <FeatSetupDialog
        open={backgroundFeatPrompt != null}
        edition="2014"
        title="Черта предыстории"
        abilities={state.baseAbilities as Record<AbilityKey, number>}
        armor={EMPTY_ARMOR}
        hasSpellcasting={hasCasterClass}
        hasAnySpellcasting={hasAnySpellcasting}
        raceSlug={state.subrace?.slug ?? state.race?.slug ?? null}
        raceParentSlug={state.subrace && state.race ? state.race.slug : null}
        characterLevel={startLevel ?? 1}
        takenSlugs={
          state.featSetup?.entry.slug ? [state.featSetup.entry.slug] : []
        }
        classSlugs={state.classRef ? [state.classRef.slug] : []}
        backgroundSlug={state.backgroundSetup?.entry.slug ?? null}
        proficientSkills={blockedSkillKeys}
        knownLanguages={blockedLanguageNames}
        knownTools={blockedToolNames}
        takenFightingStyles={listFightingStyleIds(state.featurePicks ?? emptyFeaturePicks())}
        knownSpellSlugs={(spells.known ?? [])
          .map((spell) => spell.catalog_id)
          .filter((slug): slug is string => Boolean(slug))}
        allowedSources={lobbyStart?.allowed_sources ?? null}
        allowUa={Boolean(lobbyCampaign?.edition_2014.ua_allowed)}
        forcedSlug={backgroundFeatPrompt?.forcedSlug ?? null}
        allowedSlugs={
          backgroundFeatPrompt && !backgroundFeatPrompt.forcedSlug
            ? backgroundFeatPrompt.slugs
            : null
        }
        presetEnumIds={backgroundFeatPreset}
        onClose={() => setBackgroundFeatPrompt(null)}
        onConfirm={(result: FeatSetupResult) => {
          const allowed = backgroundFeatPrompt?.slugs ?? []
          if (!allowed.includes(result.entry.slug)) return
          patchState({
            backgroundFeatSetup: {
              entry: catalogSnapshot(result.entry),
              picks: result.picks,
              applied: result.applied,
            },
            stepDirty: { ...state.stepDirty, background: true },
            step: 'class',
          })
          setBackgroundFeatPrompt(null)
          setToast(`Черта предыстории «${result.entry.name_ru}». Далее — класс.`)
        }}
      />

      <ClassSetupDialog
        open={Boolean(classSetup) && !createV2Inline}
        def={classSetup?.def ?? null}
        mode={classSetup?.mode ?? 'start'}
        blockedSkillKeys={blockedSkillKeys}
        blockedToolNames={blockedToolNames}
        edition="2014"
        forcedStartingKit={classSetup?.mode === 'start' ? forcedKit : null}
        onClose={() => setClassSetup(null)}
        onConfirm={(picks: ClassGrantPicks) => {
          const entryId = classSetup?.classEntryId ?? state.classEntryId
          const openWizardAfter = classSetup?.openWizardAfter ?? false
          const mode = classSetup?.mode ?? 'start'
          commitClassGrantPicks(entryId, picks, {
            openWizardAfter,
            advanceToStep:
              !isV2Enabled() && mode === 'start' && !openWizardAfter
                ? 'abilities'
                : undefined,
            toast:
              mode === 'start'
                ? 'Класс настроен. Далее — характеристики.'
                : 'Выборы класса сохранены',
          })
        }}
      />

      <GuidedWizardDialog
        open={guidedWizard != null}
        session={guidedWizard}
        edition="2014"
        abilities={wizardAbilities}
        skills={wizardProficiencies.skills}
        tools={wizardProficiencies.tools}
        featurePicks={state.featurePicks ?? emptyFeaturePicks()}
        expertiseKeys={expertiseKeys}
        allowedSources={lobbyStart?.allowed_sources ?? null}
        allowUa={Boolean(lobbyCampaign?.edition_2014.ua_allowed)}
        knownLanguages={blockedLanguageNames}
        knownTools={blockedToolNames}
        takenFightingStyles={listFightingStyleIds(state.featurePicks ?? emptyFeaturePicks())}
        knownSpellSlugs={(spells.known ?? [])
          .map((spell) => spell.catalog_id)
          .filter((slug): slug is string => Boolean(slug))}
        backgroundName={state.background?.nameRu ?? ''}
        blockedSkillKeys={blockedSkillKeys}
        blockedToolNames={blockedToolNames}
        onFeaturePicksChange={(featurePicks: FeaturePicksState) => {
          const sanitized = sanitizeFeaturePicksForPactBoons({
            featurePicks,
            classes: state.classes,
          })
          patchState({
            featurePicks: sanitized,
            sheetDraft: {
              ...state.sheetDraft,
              feature_picks: sanitized,
            },
          })
          setGuidedWizard((prev) => {
            if (!prev) return null
            const step = prev.steps[prev.index]
            if (
              !step ||
              (step.kind !== 'feature_choice' &&
                step.kind !== 'pact_tome_cantrips' &&
                step.kind !== 'cleric_cantrip_gain' &&
                step.kind !== 'blessed_warrior_cantrips')
            ) {
              return prev
            }
            const classEntryId = step.classEntryId
            const classRow = state.classes.find((row) => row.id === classEntryId)
            if (!classRow) return prev
            let nextSteps = withPactTomeCantripsStep(prev.steps, {
              classEntryId,
              className: classRow.name,
              classLevel: classRow.level,
              featurePicks: sanitized,
            })
            nextSteps = withClericCantripGainStep(nextSteps, {
              classEntryId,
              className: classRow.name,
              classLevel: classRow.level,
              featurePicks: sanitized,
            })
            nextSteps = withBlessedWarriorCantripStep(nextSteps, {
              classEntryId,
              className: classRow.name,
              classLevel: classRow.level,
              featurePicks: sanitized,
            })
            if (nextSteps === prev.steps) return prev
            return { ...prev, steps: nextSteps }
          })
          void (async () => {
            let rows: Awaited<ReturnType<typeof ensurePactTomeSpellCatalog>> = []
            try {
              rows = await ensurePactTomeSpellCatalog('2014')
            } catch {
              rows = []
            }
            const options = spellOptionsForPactTomeCantrips({ spells: rows })
            setSpells((prev) => {
              const synced = syncPactTomeCantrips({
                spells: prev,
                featurePicks: sanitized,
                classes: state.classes,
                resolveSpell: (slug) =>
                  resolvePactTomeCantripFromOptions(slug, options),
              })
              return synced.changed ? synced.spells : prev
            })
          })()
        }}
        onConfirmClassGrant={() => {
          // Class grants are handled by ClassSetupDialog in the pipeline.
        }}
        featContext={wizardFeatContext}
        allowFeat={featsAllowed}
        onConfirmAsi={(entry: AppliedClassAsi, featGrant?: AppliedFeatGrant) => {
          const nextAsi = [...(state.classAsi ?? []), entry]
          const prevFeats = readFeatGrantLedger(state.sheetDraft.feat_grants)
          const nextFeats = featGrant
            ? [...prevFeats.filter((row) => row.id !== featGrant.id), featGrant]
            : prevFeats
          patchState({
            classAsi: nextAsi,
            sheetDraft: {
              ...state.sheetDraft,
              class_asi: nextAsi,
              feat_grants: nextFeats,
            },
          })
          if (featGrant) {
            setToast(`ASI → черта «${featGrant.nameRu}»`)
            return
          }
          const bits = Object.entries(entry.bonuses)
            .filter(([, amount]) => amount)
            .map(([key, amount]) => `${ABILITY_LABELS[key as AbilityKey]}+${amount}`)
          setToast(bits.length ? `ASI: ${bits.join(', ')}` : 'ASI записан')
        }}
        onSelectBackground={() => {
          setToast('Предыстория уже выбрана на предыдущем шаге')
        }}
        onAdvance={(nextIndex) => {
          setGuidedWizard((prev) => {
            if (!prev) return null
            if (nextIndex >= prev.steps.length) {
              setToast('Развилки сохранены')
              return null
            }
            return { ...prev, index: nextIndex }
          })
        }}
        onSkipStep={() => {
          setGuidedWizard((prev) => {
            if (!prev) return null
            const nextIndex = prev.index + 1
            if (nextIndex >= prev.steps.length) return null
            return { ...prev, index: nextIndex }
          })
        }}
        onClose={() => setGuidedWizard(null)}
        onToast={setToast}
        subclassParentCatalogIdByEntryId={Object.fromEntries(
          state.classes.map((row) => [row.id, row.catalog_id]),
        )}
        selectedSubclassNameByEntryId={Object.fromEntries(
          state.classes.map((row) => [row.id, row.subclass_name]),
        )}
        onPickSubclass={(classEntryId, entry) => {
          setAdvanceWizardAfterSubclass(true)
          beginSubclassSelection(classEntryId, entry, { advanceWizardAfter: true })
        }}
        onSubclassStepAdvance={(classEntryId) => {
          const row = state.classes.find((item) => item.id === classEntryId)
          const setupName = state.subclassSetups?.[classEntryId]?.entry?.name_ru?.trim()
          return Boolean((row && hasSubclassSelected(row)) || setupName)
        }}
        spellbookPicksContext={(() => {
          const step = guidedWizard?.steps[guidedWizard.index]
          if (!step || step.kind !== 'spellbook_picks') return null
          const inv = readInventory(state.sheetDraft)
          const hasBook = createDraftHasUsableSpellbook({
            spells,
            inventory: inv,
          })
          const wizard = state.classes.find((row) => {
            const n = row.name.trim().toLowerCase()
            return n === 'волшебник' || n === 'wizard' || n === 'маг'
          })
          // MAG-01: aloneMaxLevel of wizard, not shared multiclass slots.
          const aloneCap = maxSpellLevelForClassAlone('full', wizard?.level ?? step.classLevel)
          return {
            maxSpellLevel: Math.max(1, aloneCap || 1),
            blockedCatalogIds: spells.known
              .map((spell) => spell.catalog_id)
              .filter((id): id is string => Boolean(id)),
            // Real draft inventory + bind; L1 OR only as last-resort safety net.
            hasBook: hasBook || step.classLevel <= 1,
            classListSlugs: ['wizard'],
            subclassSlug: (() => {
              const raw = wizard?.subclass_name?.trim() || ''
              if (!raw) return null
              return (
                resolveSubclassFeatureSlug(raw) ??
                raw.toLowerCase().replace(/\s+/g, '_')
              )
            })(),
          }
        })()}
        onConfirmSpellbookPicks={(entries) => {
          const step = guidedWizard?.steps[guidedWizard.index]
          const acquisition =
            step?.kind === 'spellbook_picks' && step.classLevel <= 1
              ? 'starting'
              : 'level_up'
          const wizardRow = state.classes.find((row) => {
            const n = row.name.trim().toLowerCase()
            return n === 'волшебник' || n === 'wizard' || n === 'маг'
          })
          setSpells((prev) => {
            let known = prev.known
            for (const entry of entries) {
              known = addCatalogSpellToKnown(known, entry, {
                prepare: false,
                spellbook_acquisition: acquisition,
                in_spellbook: true,
                class_slug: 'wizard',
                class_entry_id: wizardRow?.id ?? null,
              })
            }
            return { ...prev, known }
          })
        }}
      />

      <SubclassSetupDialog
        open={Boolean(subclassSetup)}
        def={subclassSetup?.def ?? null}
        onClose={() => {
          setSubclassSetup(null)
          setAdvanceWizardAfterSubclass(false)
          // Cancel: put the wizard back on the archetype step.
          if (pausedWizardForSubclass) {
            setGuidedWizard(pausedWizardForSubclass)
            setPausedWizardForSubclass(null)
          }
        }}
        onConfirm={({ picks }) => {
          if (!subclassSetup) return
          commitSubclassSetup(
            subclassSetup.classEntryId,
            subclassSetup.selected,
            picks,
            subclassSetup.def,
            {
              changeMode: subclassSetup.changeMode,
              changedAtClassLevel: subclassSetup.changedAtClassLevel,
              previousEntry: subclassSetup.previousEntry,
              previousPicks: subclassSetup.previousPicks,
              advanceWizardAfter: subclassSetup.advanceWizardAfter,
            },
          )
        }}
      />

      {subclassPicker ? (
        <div className="create-pipeline__modal">
          <Stack gap={12}>
            <Text as="h3">Сменить архетип · {subclassPicker.className}</Text>
            <Text tone="muted">Выберите новый подкласс из справочника.</Text>
            <ul className="create-pipeline__card-list">
              {subclassPicker.options.map((entry) => {
                const identity =
                  (state.sheetDraft.identity as { alignment?: string; alignment_text?: string }) ??
                  {}
                const oathWarn = oathbreakerAlignmentWarning({
                  subclassSlug: resolveSubclassFeatureSlug(entry.slug) ?? entry.slug,
                  alignmentSlug: identity.alignment,
                  alignmentText: identity.alignment_text,
                })
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="create-pipeline__card"
                      onClick={() => {
                        if (oathWarn) setToast(oathWarn)
                        requestSubclassChangeFromPicker(subclassPicker.classEntryId, entry)
                      }}
                    >
                      <span className="create-pipeline__card-title">{entry.name_ru}</span>
                      <span className="create-pipeline__card-sub">
                        {entry.name_en ?? subclassCatalogSourceBadge(entry) ?? entry.slug}
                      </span>
                      {oathWarn ? (
                        <span className="create-pipeline__card-sub">{oathWarn}</span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
            <Button variant="secondary" onClick={() => setSubclassPicker(null)}>
              Отмена
            </Button>
          </Stack>
        </div>
      ) : null}

      <SubclassChangeConfirmDialog
        open={subclassChange != null}
        fromName={subclassChange?.fromName ?? ''}
        toName={subclassChange?.selected.name_ru ?? ''}
        classLevel={subclassChange?.classLevel ?? 1}
        textSnippets={subclassChange?.textSnippets ?? []}
        onClose={() => setSubclassChange(null)}
        onConfirm={({ mode, copyTextToNotes: _copy }) => {
          if (!subclassChange) return
          const pending = subclassChange
          setSubclassChange(null)
          setSubclassPicker(null)
          beginSubclassSelection(pending.classEntryId, pending.selected, {
            changeMode: mode,
            changedAtClassLevel: pending.classLevel,
            previousEntry: pending.previousEntry,
            previousPicks: pending.previousPicks,
          })
        }}
      />

      <GrimoireDialog
        open={spellsOpen === 'grimoire'}
        edition="2014"
        spells={spells}
        classes={state.classes}
        featurePicks={state.featurePicks}
        knownCaster={
          spellLearnBudgets.some((row) => row.mode === 'known') ||
          spellLearnBudget?.mode === 'known'
        }
        learnBudget={spellLearnBudget}
        abilityModFor={abilityModFor}
        initialClassFilter={grimoireClassFilter}
        accessContext="create"
        allowedSources={lobbyStart?.allowed_sources ?? null}
        coins={readInventory(state.sheetDraft).coins}
        onCoinsChange={(coins) => {
          const inv = readInventory(state.sheetDraft)
          setState((prev) => ({
            ...prev,
            sheetDraft: {
              ...prev.sheetDraft,
              ...inventoryToSheet({ ...inv, coins }),
            },
          }))
        }}
        inventoryItems={readInventory(state.sheetDraft).items}
        onChange={setSpells}
        onClose={() => {
          setSpellsOpen(null)
          setGrimoireClassFilter(null)
        }}
        onToast={setToast}
      />
      <PrepareSpellsDialog
        open={
          spellsOpen === 'prepare' &&
          (spellLearnBudget?.mode === 'spellbook' ||
            spellLearnBudgets.some((row) => row.mode === 'spellbook'))
        }
        spells={spells}
        learnMode="spellbook"
        learnBudgets={spellLearnBudgets}
        onChange={setSpells}
        onClose={() => setSpellsOpen(null)}
      />

      {spellWarnOpen ? (
        <div className="create-pipeline__modal">
          <Stack gap={12}>
            <Text as="h3">Заклинания не добраны</Text>
            <Text>
              {(() => {
                const gaps = spellLearnBudgets
                  .filter((row) => row.mode === 'known')
                  .map((row) => {
                    const cantrips = countLearnedCantripsForSlug(spells.known, row.slug)
                    const leveled = countLearnedLeveledForSlug(spells.known, row.slug)
                    const parts: string[] = []
                    if (row.cantrips > 0 && cantrips < row.cantrips) {
                      parts.push(`заговоры ${cantrips}/${row.cantrips}`)
                    }
                    if (
                      row.leveledKnown != null &&
                      row.leveledKnown > 0 &&
                      leveled < row.leveledKnown
                    ) {
                      parts.push(`известные ${leveled}/${row.leveledKnown}`)
                    }
                    return parts.length ? `${row.labelRu}: ${parts.join(', ')}` : null
                  })
                  .filter(Boolean)
                if (gaps.length > 0) {
                  return `${gaps.join(' · ')}. Для known-кастеров замена только при повышении уровня — лучше закрыть бюджет здесь.`
                }
                return 'Заполнить на листе или продолжить в форме создания? Для кастеров с заменой только на повышении уровня лучше закрыть здесь.'
              })()}
            </Text>
            <div className="create-pipeline__method-row">
              <Button
                variant="secondary"
                onClick={() => {
                  setSpellWarnOpen(false)
                  const gapSlug = spellLearnBudgets.find((row) => {
                    if (row.mode !== 'known') return false
                    const cantrips = countLearnedCantripsForSlug(spells.known, row.slug)
                    const leveled = countLearnedLeveledForSlug(spells.known, row.slug)
                    return (
                      (row.cantrips > 0 && cantrips < row.cantrips) ||
                      (row.leveledKnown != null &&
                        row.leveledKnown > 0 &&
                        leveled < row.leveledKnown)
                    )
                  })?.slug
                  setGrimoireClassFilter(gapSlug ?? null)
                  setSpellsOpen('grimoire')
                }}
              >
                Вернуться к заклинаниям
              </Button>
              <Button
                onClick={() => {
                  setSpellWarnOpen(false)
                  void persist({ asDraft: false, allowEmptySpells: true })
                }}
              >
                Заполню на листе
              </Button>
            </div>
          </Stack>
        </div>
      ) : null}

      <Toast message={toast} onClose={() => setToast(null)} />
    </main>
  )
}


/** Same route `/characters/create`; 2024 via `?edition=2024` (or `&preview=1` for DEV/legacy). */
export function CreateCharacterPage() {
  const [searchParams] = useSearchParams()
  const edition2024 = searchParams.get('edition') === '2024'
  if (edition2024) {
    // Open flag: players use ?edition=2024. preview=1 still works for DEV / legacy links.
    if (searchParams.get('preview') !== '1' && !RULES_EDITION_2024_OPEN) {
      return (
        <main className="page page--app page--create-pipeline">
          <p>Создание по правилам 2024 пока закрыто.</p>
          <Link className="back-link" to="/characters">
            ← К списку персонажей
          </Link>
        </main>
      )
    }
    return <CreateCharacter2024Page embedded rootTestId="create-character-2024" />
  }
  return <CreateCharacterPage2014 />
}
