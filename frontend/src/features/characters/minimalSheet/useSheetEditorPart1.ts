/** Состояние и эффекты листа, часть 1. Порядок хуков совпадает с прежним компонентом. */
import type { SheetModel } from './sheetModel'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type CharacterDetail, type RulesEdition } from '../../../shared/api/characters'
import { formatClassSummary, totalCharacterLevel } from '../../../shared/dnd/classLevels'
import type { ClassGrantDef } from '../../../shared/dnd/classGrants'
import { ensureBackgroundFeatureOnDraft, recalcBackgroundGrantOnOpen } from '../backgroundEffects'
import { catalogSheetHealDone, stampCatalogSheetHeal } from '../catalogSheetHeal'
import { backgroundFeatureCardFromGrant, buildBackgroundFeatureText, resolveBackgroundGrantDef, upsertBackgroundFeatureBlock } from '../../../shared/dnd/backgroundGrants'
import { type SubclassChangeMode, type SubclassGrantDef } from '../../../shared/dnd/subclassGrants'
import { listCatalogEntries, type CatalogEntry } from '../../../shared/api/catalog'
import { type GuidedWizardSession } from '../GuidedWizardDialog'
import { backgroundWizardStep, listUnlockedExpertiseKeys } from '../../../shared/dnd/pendingFeatureChoices'
import { ownedFeatEnumsFromLedger, sumFeatSpeedBonus } from '../../../shared/dnd/featGrants'
import { clampCharacterLevel } from '../../../shared/dnd/experience'
import { desiredResourcesFromFeatures } from '../../../shared/dnd/featureResources'
import { filterActiveFeaturesForPlay } from '../../../shared/dnd/featureReplacement'
import {
  proficiencyBonusForTotalLevel,
  resolveClassFeatureSlug,
  resolveSubclassFeatureSlug,
  unlockFeaturesForClasses,
} from '../../../shared/dnd/classFeatures'
import { computeProgression2024 } from '../../../shared/dnd/edition2024Classes'
import { resolveMartialArtsDie } from '../../../shared/dnd/martialArts'
import { type FeatureSelfFormRequest, type WildShapeForkRequest } from '../ClassFeaturesPanel'
import { activeBeastWildShape } from '../wildShape'
import { landChoiceByEntryId2024, WILD_SHAPE_TEMP_HP_PICK_ID_2024 } from '../../../shared/dnd/druid2024Features'
import { mergeVestigeDomainIntoLandChoiceMap2024 } from '../../../shared/dnd/warlockBook2024Features'
import { characterHasMagicSources, characterProminentFeatMagic } from '../magicSources'
import { blockPlainText, withBlockPlainText } from '../textBlocks'
import { buildDraft, type MinimalSheetEditorProps } from './draft'
import { useSheetEffectsRealtime } from '../useSheetEffectsRealtime'
import { adoptServerSheetVersion } from './sheetVersionSync'
import { applyEffectStacking } from '../../../shared/dnd/activeEffects'
import { appendSuperiorTechniqueResources } from '../superiorTechnique'
import { appendDragonbornBreathResources } from '../../../shared/dnd/o06StylesBreathInvocations'
import { isV2Enabled } from '../../v2shell/v2Flag'

export function useSheetEditorPart1(model: SheetModel, props: MinimalSheetEditorProps) {
  model.isV2Sheet = isV2Enabled()
  model.character = props.character
  model.createGuide = props.createGuide ?? null
  model.startingLevelProp = props.startingLevel ?? 1
  model.showOnboardingChecklist = props.showOnboardingChecklist ?? false
  const showValueTipsProp = props.showValueTips ?? false
  const [valueTipsDismissed, setValueTipsDismissed] = useState(false)
  model.showValueTips = showValueTipsProp && !valueTipsDismissed
  model.dismissValueTips = () => setValueTipsDismissed(true)
  model.sceneIntroEnabled = props.sceneIntroEnabled ?? false
  model.sceneIntroBlocked = props.sceneIntroBlocked ?? false
  model.sceneIntroSeen = props.sceneIntroSeen ?? []
  model.onSceneIntroSeen = props.onSceneIntroSeen
  model.onCreateGuideConsumed = props.onCreateGuideConsumed
  model.onSaved = props.onSaved
  model.onToast = props.onToast
  model.onRemoteSave = props.onRemoteSave
  // L-08: правила кампании лобби (проп или поле персонажа).
  model.campaignRulesRaw = props.campaignRules ?? props.character.campaign_rules ?? null
  const [baseCharacter, setBaseCharacter] = useState(model.character)
  model.baseCharacter = baseCharacter
  model.setBaseCharacter = setBaseCharacter
  const [draft, setDraft] = useState(() => buildDraft(model.character))
  model.draft = draft
  model.setDraft = setDraft
  const [sheetVersion, setSheetVersion] = useState(model.character.sheet_version)
  model.sheetVersion = sheetVersion
  model.setSheetVersion = setSheetVersion
  /** Autosave status — no manual save button (LSS-style). */
  const [saveStatus, setSaveStatus] = useState<'saved' | 'dirty' | 'saving' | 'error'>(
    'saved',
  )
  model.saveStatus = saveStatus
  model.setSaveStatus = setSaveStatus
  const [reloading, setReloading] = useState(false)
  model.reloading = reloading
  model.setReloading = setReloading
  const [error, setError] = useState<string | null>(null)
  model.error = error
  model.setError = setError
  const [conflictOpen, setConflictOpen] = useState(false)
  model.conflictOpen = conflictOpen
  model.setConflictOpen = setConflictOpen
  const [levelUpOpen, setLevelUpOpen] = useState(false)
  model.levelUpOpen = levelUpOpen
  model.setLevelUpOpen = setLevelUpOpen
  /** Gift feat from the table master — outside ASI / race / background. */
  const [giftFeatOpen, setGiftFeatOpen] = useState(false)
  model.giftFeatOpen = giftFeatOpen
  model.setGiftFeatOpen = setGiftFeatOpen
  const [pendingAsi, setPendingAsi] = useState<{
    classEntryId: string
    className: string
    classLevel: number
    featureId: string
  } | null>(null)
  model.pendingAsi = pendingAsi
  model.setPendingAsi = setPendingAsi
  const [guidedWizard, setGuidedWizard] = useState<GuidedWizardSession | null>(null)
  model.guidedWizard = guidedWizard
  model.setGuidedWizard = setGuidedWizard
  /** Wizard paused while BackgroundSetupDialog is open from a wizard step. */
  const [pausedWizardForBackground, setPausedWizardForBackground] =
    useState<GuidedWizardSession | null>(null)
  model.pausedWizardForBackground = pausedWizardForBackground
  model.setPausedWizardForBackground = setPausedWizardForBackground
  /** Wizard paused while SubclassSetupDialog collects archetype forks. */
  const [pausedWizardForSubclass, setPausedWizardForSubclass] =
    useState<GuidedWizardSession | null>(null)
  model.pausedWizardForSubclass = pausedWizardForSubclass
  model.setPausedWizardForSubclass = setPausedWizardForSubclass
  /** Consumed once after first start-mode class grant (create at N). */
  const [pendingStartingLevel, setPendingStartingLevel] = useState(() =>
    clampCharacterLevel(model.startingLevelProp || 1),
  )
  model.pendingStartingLevel = pendingStartingLevel
  model.setPendingStartingLevel = setPendingStartingLevel
  const [grantPicker, setGrantPicker] = useState<{
    classEntryId: string
    className: string
    mode: 'start' | 'multiclass'
    def: ClassGrantDef
    catalogSlug: string | null
    catalogData: Record<string, unknown> | null
  } | null>(null)
  model.grantPicker = grantPicker
  model.setGrantPicker = setGrantPicker
  const [homebrewPicker, setHomebrewPicker] = useState<{
    classEntryId: string
    initialName: string
  } | null>(null)
  model.homebrewPicker = homebrewPicker
  model.setHomebrewPicker = setHomebrewPicker
  const [raceGrantPicker, setRaceGrantPicker] = useState<{
    root: CatalogEntry
    subraces: CatalogEntry[]
    subraceRequired: boolean
  } | null>(null)
  model.raceGrantPicker = raceGrantPicker
  model.setRaceGrantPicker = setRaceGrantPicker
  const [raceHomebrewOpen, setRaceHomebrewOpen] = useState(false)
  model.raceHomebrewOpen = raceHomebrewOpen
  model.setRaceHomebrewOpen = setRaceHomebrewOpen
  const [backgroundFeatSlug, setBackgroundFeatSlug] = useState<string | null>(null)
  model.backgroundFeatSlug = backgroundFeatSlug
  model.setBackgroundFeatSlug = setBackgroundFeatSlug
  const [backgroundFeatChoices, setBackgroundFeatChoices] = useState<string[] | null>(null)
  model.backgroundFeatChoices = backgroundFeatChoices
  model.setBackgroundFeatChoices = setBackgroundFeatChoices
  const [backgroundGrantPicker, setBackgroundGrantPicker] = useState<{
    root: CatalogEntry
    variants: CatalogEntry[]
  } | null>(null)
  model.backgroundGrantPicker = backgroundGrantPicker
  model.setBackgroundGrantPicker = setBackgroundGrantPicker
  const [backgroundHomebrewOpen, setBackgroundHomebrewOpen] = useState(false)
  model.backgroundHomebrewOpen = backgroundHomebrewOpen
  model.setBackgroundHomebrewOpen = setBackgroundHomebrewOpen
  const [subclassSetup, setSubclassSetup] = useState<{
    classEntryId: string
    selected: CatalogEntry
    def: SubclassGrantDef
    copyOldTextToNotes: boolean
    previousDef: SubclassGrantDef | null
    changeMode?: SubclassChangeMode | 'initial'
    changedAtClassLevel?: number
    previousNameRu?: string
    previousCatalogId?: string | null
    previousSlug?: string
    advanceWizardAfter?: boolean
  } | null>(null)
  model.subclassSetup = subclassSetup
  model.setSubclassSetup = setSubclassSetup
  const [subclassChange, setSubclassChange] = useState<{
    classEntryId: string
    selected: CatalogEntry
    def: SubclassGrantDef
    fromName: string
    textSnippets: string[]
    previousDef: SubclassGrantDef | null
    previousSlug: string
    previousCatalogId: string | null
    classLevel: number
  } | null>(null)
  model.subclassChange = subclassChange
  model.setSubclassChange = setSubclassChange
  const channelRef = useRef<BroadcastChannel | null>(null)
  model.channelRef = channelRef
  const raceCatalogCacheRef = useRef<CatalogEntry[] | null>(null)
  model.raceCatalogCacheRef = raceCatalogCacheRef
  const backgroundCatalogCacheRef = useRef<CatalogEntry[] | null>(null)
  model.backgroundCatalogCacheRef = backgroundCatalogCacheRef
  const asiFeatHydrateAttemptedRef = useRef(false)
  model.asiFeatHydrateAttemptedRef = asiFeatHydrateAttemptedRef
  const featSpellsHydrateAttemptedRef = useRef(false)
  model.featSpellsHydrateAttemptedRef = featSpellsHydrateAttemptedRef
  const bmManeuverHydrateAttemptedRef = useRef(false)
  model.bmManeuverHydrateAttemptedRef = bmManeuverHydrateAttemptedRef
  const alwaysPreparedHydrateAttemptedRef = useRef(false)
  model.alwaysPreparedHydrateAttemptedRef = alwaysPreparedHydrateAttemptedRef
  const [backgroundCatalogRows, setBackgroundCatalogRows] = useState<CatalogEntry[]>(
    [],
  )
  model.backgroundCatalogRows = backgroundCatalogRows
  model.setBackgroundCatalogRows = setBackgroundCatalogRows
  const skipAutosaveRef = useRef(true)
  model.skipAutosaveRef = skipAutosaveRef
  const autosaveTimerRef = useRef<number | null>(null)
  model.autosaveTimerRef = autosaveTimerRef
  const saveInFlightRef = useRef(false)
  model.saveInFlightRef = saveInFlightRef
  const pendingResaveRef = useRef(false)
  model.pendingResaveRef = pendingResaveRef
  const sheetVersionRef = useRef(sheetVersion)
  model.sheetVersionRef = sheetVersionRef
  sheetVersionRef.current = sheetVersion
  const draftRef = useRef(draft)
  model.draftRef = draftRef
  draftRef.current = draft
  const baseCharacterRef = useRef(baseCharacter)
  model.baseCharacterRef = baseCharacterRef
  baseCharacterRef.current = baseCharacter
  const conflictOpenRef = useRef(conflictOpen)
  model.conflictOpenRef = conflictOpenRef
  conflictOpenRef.current = conflictOpen
  const saveStatusRef = useRef(saveStatus)
  model.saveStatusRef = saveStatusRef
  saveStatusRef.current = saveStatus
  const onSavedRef = useRef(model.onSaved)
  model.onSavedRef = onSavedRef
  onSavedRef.current = model.onSaved
  const onToastRef = useRef(model.onToast)
  model.onToastRef = onToastRef
  onToastRef.current = model.onToast
  const [raceCatalogRows, setRaceCatalogRows] = useState<CatalogEntry[]>([])
  model.raceCatalogRows = raceCatalogRows
  model.setRaceCatalogRows = setRaceCatalogRows
  const [wildShapeFork, setWildShapeFork] = useState<WildShapeForkRequest | null>(
    null,
  )
  model.wildShapeFork = wildShapeFork
  model.setWildShapeFork = setWildShapeFork
  const [featureSelfForm, setFeatureSelfForm] =
    useState<FeatureSelfFormRequest | null>(null)
  model.featureSelfForm = featureSelfForm
  model.setFeatureSelfForm = setFeatureSelfForm

  const characterLevel = useMemo(
    () => totalCharacterLevel(draft.classes),
    [draft.classes],
  )
  model.characterLevel = characterLevel
  const ownedFeatEnums = useMemo(
    () => ownedFeatEnumsFromLedger(draft.featGrants),
    [draft.featGrants],
  )
  model.ownedFeatEnums = ownedFeatEnums
  const proficientSkills = useMemo(
    () =>
      Object.entries(draft.skills)
        .filter(([, state]) => state.is_proficient)
        .map(([key]) => key),
    [draft.skills],
  )
  model.proficientSkills = proficientSkills
  const classSummary = useMemo(
    () => formatClassSummary(draft.classes),
    [draft.classes],
  )
  model.classSummary = classSummary
  const subclassSlugByEntryId = useMemo(() => {
    const map: Record<string, string> = {}
    for (const grant of draft.subclassGrants) {
      if (grant.classEntryId && grant.slug) {
        map[grant.classEntryId] = grant.slug
      }
    }
    for (const transition of draft.subclassTransitions) {
      if (transition.mode === 'future_only' && transition.activeSlug) {
        map[transition.classEntryId] = transition.activeSlug
      }
    }
    // MAG-01: seeded / sheet rows may have subclass_name or catalog slug
    // without a grant ledger yet — still unlock subclass feature cards.
    for (const row of draft.classes) {
      if (map[row.id]) continue
      const catalogKey = (row.subclass_catalog_id ?? '').trim()
      const fromName = resolveSubclassFeatureSlug(row.subclass_name)
      const fromCatalog = catalogKey ? resolveSubclassFeatureSlug(catalogKey) : null
      // 2024 catalog slugs (`warlock__fiend-patron`) win over 2014 name matches
      // («Исчадие» → 2014 `fiend`), otherwise the PHB 2024 pack never unlocks.
      const catalog2024 = /^[a-z][a-z0-9-]*__[a-z0-9-]+$/i.test(catalogKey) ? catalogKey : ''
      const raw =
        catalog2024 ||
        fromName ||
        fromCatalog ||
        (/^[a-z][a-z0-9_]*$/i.test(catalogKey) ? catalogKey : '')
      if (raw) map[row.id] = raw
    }
    return map
  }, [draft.subclassGrants, draft.subclassTransitions, draft.classes])
  model.subclassSlugByEntryId = subclassSlugByEntryId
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
    for (const transition of draft.subclassTransitions) {
      if (transition.mode !== 'future_only') continue
      map[transition.classEntryId] = {
        mode: 'future_only',
        changedAtClassLevel: transition.changedAtClassLevel,
        previousSlug: transition.previousSlug,
        previousNameRu: transition.previousNameRu,
      }
    }
    return map
  }, [draft.subclassTransitions])
  model.subclassTransitionByEntryId = subclassTransitionByEntryId
  const sheetRulesEdition = (baseCharacter.rules_edition || '2014') as RulesEdition
  const landChoiceKey = useMemo(() => {
    if (sheetRulesEdition !== '2024') return ''
    const land = landChoiceByEntryId2024(
      draft.classes,
      draft.featurePicks,
      draft.classOptions2024,
    )
    return JSON.stringify(
      mergeVestigeDomainIntoLandChoiceMap2024({
        classes: draft.classes,
        subclassSlugByEntryId,
        classOptions2024: draft.classOptions2024,
        landChoiceByEntryId: land,
      }),
    )
  }, [
    sheetRulesEdition,
    draft.classes,
    draft.featurePicks,
    draft.classOptions2024,
    subclassSlugByEntryId,
  ])
  const progression2024 = useMemo(() => {
    if (sheetRulesEdition !== '2024') return null
    return computeProgression2024({
      classes: draft.classes,
      subclassSlugByEntryId,
      abilities: draft.abilities,
      landChoiceByEntryId: landChoiceKey ? JSON.parse(landChoiceKey) : undefined,
    })
  }, [sheetRulesEdition, draft.classes, subclassSlugByEntryId, draft.abilities, landChoiceKey])
  model.progression2024 = progression2024
  const unlockedFeatures = useMemo(
    () =>
      sheetRulesEdition === '2024' && progression2024
        ? progression2024.features
        : unlockFeaturesForClasses({
            classes: draft.classes,
            characterLevel,
            abilities: draft.abilities,
            subclassSlugByEntryId,
            subclassTransitionByEntryId,
          }),
    [
      sheetRulesEdition,
      progression2024,
      draft.classes,
      characterLevel,
      draft.abilities,
      subclassSlugByEntryId,
      subclassTransitionByEntryId,
    ],
  )
  model.unlockedFeatures = unlockedFeatures
  const expertiseKeys = useMemo(
    () => listUnlockedExpertiseKeys(unlockedFeatures),
    [unlockedFeatures],
  )
  model.expertiseKeys = expertiseKeys
  const hasSubclassByEntryId = useMemo(() => {
    const map: Record<string, boolean> = {}
    for (const row of draft.classes) {
      map[row.id] = Boolean(row.subclass_catalog_id || row.subclass_name.trim())
    }
    return map
  }, [draft.classes])
  model.hasSubclassByEntryId = hasSubclassByEntryId
  const playActiveFeatures = useMemo(
    () => filterActiveFeaturesForPlay(unlockedFeatures, draft.featurePicks),
    [unlockedFeatures, draft.featurePicks],
  )
  model.playActiveFeatures = playActiveFeatures
  const featureDesiredResources = useMemo(() => {
    const baseDesired =
      sheetRulesEdition === '2024' && progression2024
        ? progression2024.desiredResources
        : desiredResourcesFromFeatures({
            features: playActiveFeatures,
            characterLevel,
            abilities: draft.abilities,
            featurePicks: draft.featurePicks,
          })
    const withStyle = appendSuperiorTechniqueResources({
      desired: baseDesired,
      featurePicks: draft.featurePicks,
      classes: draft.classes,
    })
    const ftdAllowed =
      model.campaignRulesRaw == null
        ? null
        : Boolean(
            (
              (model.campaignRulesRaw as { start?: { allowed_sources?: string[] } })
                ?.start?.allowed_sources ?? []
            ).some(
              (s) =>
                String(s).toLowerCase() === 'ftd' || /\bftd\b|fizban/i.test(String(s)),
            ),
          )
    return appendDragonbornBreathResources({
      desired: withStyle,
      raceSlug: draft.raceGrant?.slug ?? null,
      ancestryId: draft.raceGrant?.ancestryId ?? null,
      characterLevel,
      proficiencyBonus: proficiencyBonusForTotalLevel(characterLevel),
      ftdAllowed,
    })
  }, [
    sheetRulesEdition,
    progression2024,
    playActiveFeatures,
    characterLevel,
    draft.abilities,
    draft.featurePicks,
    draft.classes,
    draft.raceGrant?.slug,
    draft.raceGrant?.ancestryId,
    model.campaignRulesRaw,
  ])
  model.featureDesiredResources = featureDesiredResources
  /** Show spells split when the sheet has any magic source (class/archetype/race/feat/gear). */
  const hasMagicSources = useMemo(
    () =>
      characterHasMagicSources({
        classes: draft.classes,
        known: draft.spells.known,
        slots: draft.spells.slots,
        pactSlots: draft.spells.pact_slots,
        subclassSlugs: [
          ...Object.values(subclassSlugByEntryId),
          ...draft.subclassGrants.map((row) => row.slug),
        ],
      }),
    [
      draft.classes,
      draft.spells.known,
      draft.spells.slots,
      draft.spells.pact_slots,
      draft.subclassGrants,
      subclassSlugByEntryId,
    ],
  )
  model.hasMagicSources = hasMagicSources
  const magicSourcesInput = useMemo(
    () => ({
      classes: draft.classes,
      known: draft.spells.known,
      slots: draft.spells.slots,
      pactSlots: draft.spells.pact_slots,
      subclassSlugs: [
        ...Object.values(subclassSlugByEntryId),
        ...draft.subclassGrants.map((row) => row.slug),
      ],
    }),
    [
      draft.classes,
      draft.spells.known,
      draft.spells.slots,
      draft.spells.pact_slots,
      draft.subclassGrants,
      subclassSlugByEntryId,
    ],
  )
  const prominentFeatMagic = useMemo(
    () => characterProminentFeatMagic(magicSourcesInput),
    [magicSourcesInput],
  )
  model.prominentFeatMagic = prominentFeatMagic
  /** Grant first; else catalog by slug/name (older sheets without background_grant). */
  const resolvedBackgroundFeature = useMemo(() => {
    const fromGrant = backgroundFeatureCardFromGrant(draft.backgroundGrant ?? {})
    if (fromGrant) return fromGrant
    const slug = draft.identity.backgroundSlug?.trim() || ''
    const name = draft.identity.background?.trim() || ''
    if (!slug && !name) return null
    const entry =
      (slug
        ? backgroundCatalogRows.find((row) => row.slug === slug)
        : undefined) ??
      (name
        ? backgroundCatalogRows.find(
            (row) => row.name_ru.trim().toLowerCase() === name.toLowerCase(),
          )
        : undefined)
    if (!entry) return null
    const def = resolveBackgroundGrantDef({
      backgroundName: entry.name_ru,
      catalogSlug: entry.slug,
      catalogData: entry.data,
      nameRu: entry.name_ru,
    })
    if (!def) return null
    return backgroundFeatureCardFromGrant({
      slug: entry.slug,
      featureNameRu: def.featureNameRu,
      featureTextRu: def.featureTextRu,
      featNoteRu: def.featNoteRu,
    })
  }, [
    draft.backgroundGrant,
    draft.identity.background,
    draft.identity.backgroundSlug,
    backgroundCatalogRows,
  ])
  model.resolvedBackgroundFeature = resolvedBackgroundFeature
  const martialArtsDie = useMemo(
    () =>
      resolveMartialArtsDie({
        features: unlockedFeatures,
        rulesEdition: sheetRulesEdition,
        scales: progression2024?.scales ?? null,
      }),
    [unlockedFeatures, sheetRulesEdition, progression2024?.scales],
  )
  model.martialArtsDie = martialArtsDie
  const featSpeedBonusFt = useMemo(
    () => sumFeatSpeedBonus(draft.featGrants),
    [draft.featGrants],
  )
  model.featSpeedBonusFt = featSpeedBonusFt
  const primaryClass = draft.classes[0]
  model.primaryClass = primaryClass
  const rulesEdition = baseCharacter.rules_edition as RulesEdition
  model.rulesEdition = rulesEdition
  const druidClassRow = useMemo(() => {
    if (wildShapeFork) {
      return (
        draft.classes.find((row) => row.id === wildShapeFork.classEntryId) ?? null
      )
    }
    return (
      draft.classes.find(
        (row) => resolveClassFeatureSlug(row.name) === 'druid',
      ) ?? null
    )
  }, [draft.classes, wildShapeFork])
  model.druidClassRow = druidClassRow
  const druidLevel = druidClassRow?.level ?? characterLevel
  model.druidLevel = druidLevel
  const druidSubclassSlug =
    (druidClassRow && subclassSlugByEntryId[druidClassRow.id]) || null
  model.druidSubclassSlug = druidSubclassSlug

  const wildShapeFormActive2024 = useMemo(
    () => activeBeastWildShape(draft.companions) != null,
    [draft.companions],
  )
  useEffect(() => {
    if (String(rulesEdition ?? '2014') !== '2024') return
    if (wildShapeFormActive2024) return
    const marker = draft.featurePicks?.values
      ? Object.keys(draft.featurePicks.values).find((key) =>
          key.endsWith(`:${WILD_SHAPE_TEMP_HP_PICK_ID_2024}`),
        )
      : null
    if (!marker) return
    setDraft((prev) => {
      const values = { ...prev.featurePicks.values }
      delete values[marker]
      return {
        ...prev,
        featurePicks: { values },
        play: { ...prev.play, hpTemp: 0 },
      }
    })
  }, [rulesEdition, wildShapeFormActive2024, draft.featurePicks])

  useEffect(() => {
    // New character open — full reset.
    if (model.character.id !== baseCharacter.id) {
      setBaseCharacter(model.character)
      setDraft(buildDraft(model.character))
      setSheetVersion(model.character.sheet_version)
      setConflictOpen(false)
      setError(null)
      setSaveStatus('saved')
      skipAutosaveRef.current = true
      return
    }
    // Same character: only pull when server is ahead (other tab / refresh).
    // Do not rebuild draft when our own autosave echoes back via onSaved.
    // If prop is behind local sheetVersion (save just landed, parent not yet), ignore.
    if (model.character.sheet_version > sheetVersion) {
      setBaseCharacter(model.character)
      setDraft(buildDraft(model.character))
      setSheetVersion(model.character.sheet_version)
      setConflictOpen(false)
      setSaveStatus('saved')
      skipAutosaveRef.current = true
    } else if (model.character.sheet_version === sheetVersion) {
      setBaseCharacter(model.character)
    }
  }, [model.character, baseCharacter.id, sheetVersion])

  useSheetEffectsRealtime({
    characterId: baseCharacter.id,
    enabled: Boolean(baseCharacter.id),
    onEffects: (patch) => {
      if (patch.sheetVersion <= sheetVersion) return
      adoptServerSheetVersion(model, patch.sheetVersion)
      setSheetVersion(patch.sheetVersion)
      setDraft((prev) => ({
        ...prev,
        ...(patch.hpMax != null ? { hpMax: patch.hpMax } : {}),
        ...(patch.hpCurrent != null ? { hpCurrent: patch.hpCurrent } : {}),
        ...(patch.inventory ? { inventory: patch.inventory } : {}),
        play: {
          ...prev.play,
          effects: applyEffectStacking(patch.effects),
          ...(patch.hpTemp != null ? { hpTemp: patch.hpTemp } : {}),
        },
      }))
      setBaseCharacter((prev: CharacterDetail) => {
        const sheet = { ...(prev.sheet || {}) } as Record<string, unknown>
        const combat = {
          ...((sheet.combat as Record<string, unknown> | undefined) || {}),
          effects: patch.effects,
          ...(patch.hpMax != null ? { hp_max: patch.hpMax } : {}),
          ...(patch.hpCurrent != null ? { hp_current: patch.hpCurrent } : {}),
          ...(patch.hpTemp != null ? { hp_temp: patch.hpTemp } : {}),
        }
        return {
          ...prev,
          sheet_version: patch.sheetVersion,
          ...(patch.hpMax != null ? { hp_max: patch.hpMax } : {}),
          ...(patch.hpCurrent != null ? { hp_current: patch.hpCurrent } : {}),
          sheet: {
            ...sheet,
            combat,
            ...(patch.inventory ? { inventory: patch.inventory } : {}),
          },
        }
      })
    },
  })

  useEffect(() => {
    if (model.createGuide !== 'background-first' && model.createGuide !== 'class-first') return
    const targetId =
      model.createGuide === 'background-first' ? 'sheet-background' : 'sheet-class-primary'
    const node = document.getElementById(targetId)
    if (node instanceof HTMLElement) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => node.focus(), 120)
    }
    if (model.createGuide === 'background-first' && !draft.backgroundGrant) {
      model.openGuidedWizard({ steps: [backgroundWizardStep()], index: 0 })
    }
    model.onCreateGuideConsumed?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot create guide
  }, [model.createGuide, model.onCreateGuideConsumed])

  // Prefetch backgrounds so variant fork popup does not wait on a second fetch.
  // Also backfill feature name/text + traits marker for older sheets.
  useEffect(() => {
    let active = true
    backgroundCatalogCacheRef.current = null
    setBackgroundCatalogRows([])
    listCatalogEntries({ kind: 'background', edition: rulesEdition })
      .then((rows) => {
        if (!active) return
        backgroundCatalogCacheRef.current = rows
        setBackgroundCatalogRows(rows)
        setDraft((prev) => {
          if (!prev.backgroundGrant) {
            const slug = prev.identity.backgroundSlug?.trim() || ''
            const name = prev.identity.background?.trim() || ''
            if (!slug && !name) {
              if (catalogSheetHealDone(prev.migrations, 'background')) return prev
              return { ...prev, migrations: stampCatalogSheetHeal(prev.migrations, 'background') }
            }
          }
          if (prev.backgroundGrant) {
            const entry =
              rows.find(
                (row) => row.id === prev.backgroundGrant!.backgroundCatalogId,
              ) ?? rows.find((row) => row.slug === prev.backgroundGrant!.slug)
            const catalogDef = entry
              ? resolveBackgroundGrantDef({
                  backgroundName: entry.name_ru,
                  catalogSlug: entry.slug,
                  catalogData: entry.data,
                  nameRu: entry.name_ru,
                })
              : null
            const slice =
              typeof model.backgroundSliceFrom === 'function'
                ? model.backgroundSliceFrom(prev)
                : {
                    identity: prev.identity,
                    skills: prev.skills,
                    inventory: prev.inventory,
                    textBlocks: prev.textBlocks,
                    weapons: prev.weapons,
                    backgroundGrant: prev.backgroundGrant,
                    protectedSkills: new Set<string>(),
                    protectedTools: new Set<string>(),
                    protectedLanguages: new Set<string>(),
                    protectedWeaponExtras: new Set<string>(),
                  }
            const alreadyHealed = catalogSheetHealDone(prev.migrations, 'background')
            const next = alreadyHealed
              ? ensureBackgroundFeatureOnDraft(slice, catalogDef)
              : recalcBackgroundGrantOnOpen(slice, entry ?? null, catalogDef)
            const migrations = alreadyHealed
              ? prev.migrations
              : stampCatalogSheetHeal(prev.migrations, 'background')
            const unchanged =
              next.backgroundGrant === prev.backgroundGrant &&
              next.skills === prev.skills &&
              next.inventory === prev.inventory &&
              next.textBlocks === prev.textBlocks &&
              next.identity === prev.identity &&
              next.weapons === prev.weapons &&
              migrations === prev.migrations
            if (unchanged) return prev
            return {
              ...model.mergeBackgroundSlice(prev, next),
              migrations,
            }
          }
          // Name/slug-only sheets: stamp traits from catalog; panel soft-reads catalog.
          // Do not invent a background_grant (skills/tools ownership stays untouched).
          const slug = prev.identity.backgroundSlug?.trim() || ''
          const name = prev.identity.background?.trim() || ''
          if (!slug && !name) return prev
          const entry =
            (slug ? rows.find((row) => row.slug === slug) : undefined) ??
            (name
              ? rows.find(
                  (row) =>
                    row.name_ru.trim().toLowerCase() === name.toLowerCase(),
                )
              : undefined)
          const stampBackground = (draft: typeof prev) =>
            catalogSheetHealDone(draft.migrations, 'background')
              ? draft
              : { ...draft, migrations: stampCatalogSheetHeal(draft.migrations, 'background') }
          if (!entry) return stampBackground(prev)
          const catalogDef = resolveBackgroundGrantDef({
            backgroundName: entry.name_ru,
            catalogSlug: entry.slug,
            catalogData: entry.data,
            nameRu: entry.name_ru,
          })
          if (!catalogDef?.featureNameRu) return stampBackground(prev)
          const featureText = buildBackgroundFeatureText(catalogDef)
          if (!featureText.trim()) return stampBackground(prev)
          let changed = false
          const textBlocks = prev.textBlocks.map((block) => {
            if (block.key !== 'traits') return block
            const current = blockPlainText(block)
            if (
              current.includes('<!-- dvarf-background-feature -->') &&
              current.includes(featureText)
            ) {
              return block
            }
            const nextPlain = upsertBackgroundFeatureBlock(current, featureText)
            if (nextPlain === current) return block
            changed = true
            return withBlockPlainText(block, nextPlain)
          })
          const migrations = catalogSheetHealDone(prev.migrations, 'background')
            ? prev.migrations
            : stampCatalogSheetHeal(prev.migrations, 'background')
          if (!changed && migrations === prev.migrations) return prev
          return { ...prev, textBlocks: changed ? textBlocks : prev.textBlocks, migrations }
        })
      })
      .catch(() => {
        /* picker will retry on demand */
      })
    return () => {
      active = false
    }
  }, [rulesEdition])
}
