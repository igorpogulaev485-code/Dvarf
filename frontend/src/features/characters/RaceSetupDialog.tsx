import { useEffect, useMemo, useRef, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  CHARACTER_GENDERS,
  CHARACTER_GENDER_LABELS,
  type CharacterGender,
} from '../../shared/dnd/characterGender'
import { compareRu, sortStringsRu } from '../../shared/localeSortRu'
import {
  abilityBonusModeSlotCount,
  abilityKeysForBonusChoice,
  emptyRacePicks,
  RACE_SIZE_LABELS,
  effectiveRaceSkillChoices,
  resolveAbilityBonusModes,
  raceBookVersionForkPicker,
  raceRulesVersionLabelRu,
  resolveRaceGrantDef,
  resolveSelectedAbilityBonusMode,
  resolveVariableTraitChoice,
  innateCastingAbilityChoices,
  raceSpellChoicesForPicks,
  revelationChoiceRequired,
  type AbilityBonusMode,
  type AbilityKey,
  type RaceGrantDef,
  type RaceGrantPicks,
  type RaceSize,
  type RaceSpellChoiceDef,
} from '../../shared/dnd/raceGrants'
import {
  GRAPPLING_APPENDAGES_ID,
  isSimicHybridSlug,
  simicLevel5Required,
} from '../../shared/dnd/simicEnhancement'
import { catalogSourceLabelRu } from '../../shared/dnd/catalogSourceLabelRu'
import {
  raceRequiresFeatPick,
  type ArmorProfKey,
  type OwnedFeatEnumSnapshot,
} from '../../shared/dnd/featGrants'
import {
  generateRaceName,
  namingModesFor,
  preferredNamingModeId,
} from '../../shared/dnd/raceNaming'
import { LANGUAGE_PRESETS } from './languagesTools'
import { ABILITY_LABELS, SKILL_DEFS } from './sheetTypes'
import { FeatSetupDialog, type FeatSetupResult } from './FeatSetupDialog'
import { Button, Dialog, Field, Input, Stack, Text } from '../../ui'
import { ToggleChip } from '../../ui/ToggleChip'
import { isV2Enabled } from '../v2shell/v2Flag'
import { resetCreateDetailScroll } from '../createPipeline/resetCreateDetailScroll'

export type RaceSetupConfirm = {
  entry: CatalogEntry
  def: RaceGrantDef
  picks: RaceGrantPicks
  featResult: FeatSetupResult | null
  /** Required character name from race setup. */
  characterName: string
  /** Required gender — null is rejected by canConfirm. */
  gender: CharacterGender
}

type RaceSetupDialogProps = {
  open: boolean
  edition: RulesEdition
  root: CatalogEntry | null
  subraces: CatalogEntry[]
  subraceRequired: boolean
  abilities: Record<AbilityKey, number>
  armor: Partial<Record<ArmorProfKey, boolean>>
  hasSpellcasting: boolean
  hasAnySpellcasting?: boolean
  hasMartialWeapons?: boolean
  characterLevel?: number
  takenSlugs?: string[]
  classSlugs?: string[]
  backgroundSlug?: string | null
  ownedFeatEnums?: OwnedFeatEnumSnapshot[]
  proficientSkills?: string[]
  allowedSources?: string[] | null
  allowUa?: boolean
  knownLanguages?: string[]
  knownTools?: string[]
  takenFightingStyles?: string[]
  knownSpellSlugs?: string[]
  pactBoon?: string | null
  ownedInvocationIds?: string[]
  /** Initial / current character name (required to confirm). */
  characterName?: string
  /**
   * Create-pipeline has a dedicated «Черта» step — skip feat picker here so
   * Variant Human / Custom Lineage are not asked twice.
   */
  deferFeatPick?: boolean
  /** Initial gender from pipeline (null until chosen). */
  gender?: CharacterGender | null
  /** Name dice only in create-pipeline; sheet race re-pick keeps manual name. */
  enableNameGeneration?: boolean
  /** Pre-fill picks when reopening setup from the sheet. */
  initialPicks?: RaceGrantPicks | null
  /** Pre-select subrace when fixing picks on an existing sheet. */
  initialSubraceId?: string | null
  /** v2: picks sit in the right panel / phone stage, as in Figma 300:15. */
  inline?: boolean
  onConfirm: (result: RaceSetupConfirm) => void
  onClose: () => void
}

const SKIP_SUBRACE = '__none__'

function skillLabel(key: string): string {
  return SKILL_DEFS.find((item) => item.key === key)?.label ?? key
}

function defForEntry(entry: CatalogEntry): RaceGrantDef | null {
  return resolveRaceGrantDef({
    raceName: entry.name_ru,
    catalogSlug: entry.slug,
    catalogData: entry.data,
    nameRu: entry.name_ru,
  })
}

export function RaceSetupDialog({
  open,
  edition,
  root,
  subraces,
  subraceRequired,
  abilities,
  armor,
  hasSpellcasting,
  hasAnySpellcasting,
  hasMartialWeapons = false,
  characterLevel = 1,
  takenSlugs = [],
  classSlugs = [],
  backgroundSlug = null,
  ownedFeatEnums = [],
  proficientSkills = [],
  allowedSources = null,
  allowUa = false,
  knownLanguages = [],
  knownTools = [],
  takenFightingStyles = [],
  knownSpellSlugs = [],
  pactBoon = null,
  ownedInvocationIds = [],
  characterName: characterNameProp = '',
  deferFeatPick = false,
  gender: genderProp = null,
  enableNameGeneration = false,
  initialPicks = null,
  initialSubraceId = null,
  inline = false,
  onConfirm,
  onClose,
}: RaceSetupDialogProps) {
  const v2Inline = inline && typeof document !== 'undefined' && isV2Enabled()
  const hasSubraceFork = subraces.length > 0
  const [subraceKey, setSubraceKey] = useState<string | null>(null)
  const [characterName, setCharacterName] = useState(characterNameProp)
  const [gender, setGender] = useState<CharacterGender | null>(genderProp)
  const [namingModeId, setNamingModeId] = useState<string | null>(null)

  const effectiveEntry = useMemo(() => {
    if (!root) return null
    if (!hasSubraceFork) return root
    if (subraceKey === SKIP_SUBRACE) return root
    if (!subraceKey) return null
    return subraces.find((row) => row.id === subraceKey) ?? null
  }, [root, hasSubraceFork, subraceKey, subraces])

  const def = useMemo(
    () => (effectiveEntry ? defForEntry(effectiveEntry) : null),
    [effectiveEntry],
  )

  const rootDef = useMemo(() => (root ? defForEntry(root) : null), [root])
  const bookVersionFork = useMemo(
    () =>
      raceBookVersionForkPicker(
        rootDef,
        subraces.map((row) => defForEntry(row)).filter((row): row is RaceGrantDef => row != null),
      ),
    [rootDef, subraces],
  )
  const rootSourceFallback =
    typeof root?.source === 'string'
      ? root.source
      : typeof root?.data?.source === 'string'
        ? root.data.source
        : null
  const rootBookLabel = raceRulesVersionLabelRu(
    rootDef?.rulesVersion ?? rootSourceFallback,
  )

  const namingContext = useMemo(() => {
    const entry = effectiveEntry ?? root
    if (!entry) return null
    const parentSlug =
      entry.parent_id && root && entry.id !== root.id ? root.slug : null
    return {
      naming: entry.data?.naming,
      slug: entry.slug,
      parentSlug,
    }
  }, [effectiveEntry, root])

  const namingModes = useMemo(
    () => (namingContext ? namingModesFor(namingContext) : []),
    [namingContext],
  )

  useEffect(() => {
    if (namingModes.length === 0) {
      setNamingModeId(null)
      return
    }
    const hinted = preferredNamingModeId(namingContext?.slug)
    setNamingModeId((prev) => {
      if (hinted && namingModes.some((mode) => mode.id === hinted)) return hinted
      if (prev && namingModes.some((mode) => mode.id === prev)) return prev
      return namingModes[0]?.id ?? null
    })
  }, [namingModes, namingContext?.slug])

  const asiModes = useMemo(
    () => resolveAbilityBonusModes(def?.abilityBonusChoices ?? null),
    [def],
  )
  const langNeed = def?.languagesChoose ?? 0
  const toolNeed = def?.toolChoices?.count ?? 0

  const asiOptions = useMemo(() => {
    if (!def?.abilityBonusChoices) return []
    return abilityKeysForBonusChoice(def.abilityBonusChoices)
  }, [def])

  const toolOptions = useMemo(
    () => sortStringsRu(def?.toolChoices?.from ?? []),
    [def],
  )
  const languageOptions = useMemo(() => {
    const fixed = new Set((def?.languages ?? []).map((item) => item.toLowerCase()))
    return sortStringsRu(
      LANGUAGE_PRESETS.filter((name) => !fixed.has(name.toLowerCase())),
    )
  }, [def])

  const [abilityBonusModeId, setAbilityBonusModeId] = useState<string | null>(null)
  /** Per-bucket ability picks for the selected ASI mode (flattened on confirm). */
  const [asiBucketPicks, setAsiBucketPicks] = useState<AbilityKey[][]>([])
  const [sizePick, setSizePick] = useState<RaceSize | null>(null)
  const [variableTraitId, setVariableTraitId] = useState<string | null>(null)
  const [variableTraitLevel5Id, setVariableTraitLevel5Id] = useState<string | null>(null)
  const [appendageKind, setAppendageKind] = useState<'claws' | 'tentacles' | null>(null)
  const [featResult, setFeatResult] = useState<FeatSetupResult | null>(null)
  const [featPickerOpen, setFeatPickerOpen] = useState(false)
  const [languages, setLanguages] = useState<string[]>([])
  const [skills, setSkills] = useState<string[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [ancestryId, setAncestryId] = useState<string | null>(null)
  const [spellChoiceIds, setSpellChoiceIds] = useState<Record<string, string>>({})
  const [spellChoiceAbility, setSpellChoiceAbility] = useState<
    Partial<Record<string, AbilityKey>>
  >({})
  const [spellQueryByChoice, setSpellQueryByChoice] = useState<Record<string, string>>(
    {},
  )
  const [castingAbility, setCastingAbility] = useState<AbilityKey | null>(null)
  const [legacyTraitId, setLegacyTraitId] = useState<string | null>(null)
  const [revelationId, setRevelationId] = useState<string | null>(null)
  const [seasonId, setSeasonId] = useState<string | null>(null)
  const openedSessionRef = useRef<string | null>(null)

  const sizeChoices = def?.sizeChoices ?? []
  const spellChoices = def
    ? raceSpellChoicesForPicks(def, { legacyTraitId })
    : []
  const innateAbilityChoices = def ? innateCastingAbilityChoices(def) : []
  const innateAbilityNeed = innateAbilityChoices.length > 1
  const legacyTraitChoices = def?.legacyTraitChoices ?? []
  const legacyTraitNeed = legacyTraitChoices.length > 0
  const revelationChoices = def?.revelationChoices ?? []
  const revelationNeed = def ? revelationChoiceRequired(def, characterLevel) : false
  const seasonChoices = def?.seasonChoices ?? []
  const seasonNeed = seasonChoices.length > 0
  const sizeNeed = sizeChoices.length > 1
  const variableTraitChoices = def?.variableTraitChoices ?? []
  const variableTraitNeed = variableTraitChoices.length > 0
  const level5Choices = def?.variableTraitChoicesLevel5 ?? []
  const level5Need = def ? simicLevel5Required(def, characterLevel) : false
  const level5Options = level5Choices.filter((row) => row.id !== variableTraitId)
  const grapplingChosen =
    variableTraitId === GRAPPLING_APPENDAGES_ID ||
    variableTraitLevel5Id === GRAPPLING_APPENDAGES_ID
  const selectedVariableTrait = useMemo(
    () =>
      def
        ? resolveVariableTraitChoice({
            def,
            picks: { variableTraitId },
          })
        : null,
    [def, variableTraitId],
  )
  const skillChoice = useMemo(
    () =>
      def
        ? effectiveRaceSkillChoices(def, { variableTraitId })
        : null,
    [def, variableTraitId],
  )
  const skillNeed = skillChoice?.count ?? 0
  const skillOptions = useMemo(() => {
    if (!skillChoice) return []
    const keys =
      skillChoice.from === 'any'
        ? SKILL_DEFS.map((item) => item.key)
        : skillChoice.from
    return [...keys].sort((a, b) => {
      const label = (key: string) =>
        SKILL_DEFS.find((item) => item.key === key)?.label ?? key
      return compareRu(label(a), label(b))
    })
  }, [skillChoice])

  const selectedAsiMode: AbilityBonusMode | null = useMemo(
    () =>
      resolveSelectedAbilityBonusMode({
        choice: def?.abilityBonusChoices ?? null,
        modeId: abilityBonusModeId,
      }),
    [def, abilityBonusModeId],
  )

  const abilityBonusKeys = useMemo(() => asiBucketPicks.flat(), [asiBucketPicks])
  const asiNeed = selectedAsiMode ? abilityBonusModeSlotCount(selectedAsiMode) : 0

  function emptyBucketPicks(mode: AbilityBonusMode | null): AbilityKey[][] {
    if (!mode) return []
    return mode.buckets.map(() => [])
  }

  useEffect(() => {
    if (!open) {
      openedSessionRef.current = null
      return
    }
    const sessionKey = `${root?.id ?? ''}:${initialSubraceId ?? ''}`
    // UB-21: gender click re-renders the dialog. Reset only when this open session starts.
    if (openedSessionRef.current === sessionKey) return
    openedSessionRef.current = sessionKey
    if (
      initialSubraceId &&
      subraces.some((row) => row.id === initialSubraceId)
    ) {
      setSubraceKey(initialSubraceId)
    } else {
      setSubraceKey(hasSubraceFork ? null : SKIP_SUBRACE)
    }
    setCharacterName(characterNameProp)
    const empty = emptyRacePicks()
    setAbilityBonusModeId(initialPicks?.abilityBonusModeId ?? empty.abilityBonusModeId)
    setAsiBucketPicks([])
    setSizePick(initialPicks?.size ?? empty.size)
    setVariableTraitId(initialPicks?.variableTraitId ?? empty.variableTraitId)
    setVariableTraitLevel5Id(initialPicks?.variableTraitLevel5Id ?? empty.variableTraitLevel5Id)
    setAppendageKind(initialPicks?.appendageKind ?? empty.appendageKind)
    setFeatResult(null)
    setFeatPickerOpen(false)
    setLanguages(initialPicks?.languages ?? empty.languages)
    setSkills(initialPicks?.skills ?? empty.skills)
    setTools(initialPicks?.tools ?? empty.tools)
    setAncestryId(initialPicks?.ancestryId ?? empty.ancestryId)
    setSpellChoiceIds(initialPicks?.spellChoiceIds ?? {})
    setSpellChoiceAbility(initialPicks?.spellChoiceAbility ?? {})
    setSpellQueryByChoice({})
    setCastingAbility(initialPicks?.castingAbility ?? null)
    setLegacyTraitId(initialPicks?.legacyTraitId ?? null)
    setRevelationId(initialPicks?.revelationId ?? null)
    setSeasonId(initialPicks?.seasonId ?? null)
    setGender(genderProp)
  }, [
    open,
    root?.id,
    hasSubraceFork,
    characterNameProp,
    genderProp,
    initialPicks,
    initialSubraceId,
    subraces,
  ])

  useEffect(() => {
    // Reset fork picks when subrace changes.
    const empty = emptyRacePicks()
    setAbilityBonusModeId(empty.abilityBonusModeId)
    setAsiBucketPicks([])
    setSizePick(empty.size)
    setVariableTraitId(empty.variableTraitId)
    setVariableTraitLevel5Id(empty.variableTraitLevel5Id)
    setAppendageKind(empty.appendageKind)
    setFeatResult(null)
    setFeatPickerOpen(false)
    setLanguages(empty.languages)
    setSkills(empty.skills)
    setTools(empty.tools)
    setAncestryId(empty.ancestryId)
    setSpellChoiceIds({})
    setSpellChoiceAbility({})
    setSpellQueryByChoice({})
    setCastingAbility(null)
    setLegacyTraitId(null)
    setRevelationId(null)
    setSeasonId(null)
  }, [subraceKey])

  useEffect(() => {
    // Clear skills when variable trait no longer needs them.
    if (skillNeed === 0 && skills.length > 0) setSkills([])
  }, [skillNeed, skills.length])

  useEffect(() => {
    // Auto-select sole ASI mode (legacy count/amount); clear keys when mode changes.
    if (asiModes.length === 1) {
      const only = asiModes[0]
      if (only && abilityBonusModeId !== only.id) {
        setAbilityBonusModeId(only.id)
        setAsiBucketPicks(emptyBucketPicks(only))
      }
      return
    }
    if (
      abilityBonusModeId &&
      !asiModes.some((mode) => mode.id === abilityBonusModeId)
    ) {
      setAbilityBonusModeId(null)
      setAsiBucketPicks([])
    }
  }, [asiModes, abilityBonusModeId])

  function selectAsiMode(modeId: string) {
    const mode = asiModes.find((row) => row.id === modeId) ?? null
    setAbilityBonusModeId(modeId)
    setAsiBucketPicks(emptyBucketPicks(mode))
  }

  function keysInBucket(bucketIndex: number): AbilityKey[] {
    return asiBucketPicks[bucketIndex] ?? []
  }

  function toggleAbilityInBucket(bucketIndex: number, key: AbilityKey) {
    if (!selectedAsiMode) return
    const need = selectedAsiMode.buckets[bucketIndex]?.count ?? 0
    setAsiBucketPicks((prev) => {
      const next = selectedAsiMode.buckets.map((_, idx) => [...(prev[idx] ?? [])])
      const current = next[bucketIndex] ?? []
      if (current.includes(key)) {
        next[bucketIndex] = current.filter((item) => item !== key)
        return next
      }
      if (current.length >= need) return prev
      for (let i = 0; i < next.length; i += 1) {
        next[i] = (next[i] ?? []).filter((item) => item !== key)
      }
      next[bucketIndex] = [...(next[bucketIndex] ?? []), key]
      return next
    })
  }

  function toggleLanguage(name: string) {
    setLanguages((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= langNeed) return prev
      return [...prev, name]
    })
  }

  function toggleSkill(key: string) {
    setSkills((prev) => {
      if (prev.includes(key)) return prev.filter((item) => item !== key)
      if (prev.length >= skillNeed) return prev
      return [...prev, key]
    })
  }

  function toggleTool(name: string) {
    setTools((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= toolNeed) return prev
      return [...prev, name]
    })
  }

  const subraceOk =
    !hasSubraceFork ||
    (subraceRequired ? Boolean(subraceKey && subraceKey !== SKIP_SUBRACE) : Boolean(subraceKey))

  const ancestryOk = !def || def.ancestryChoices.length === 0 || Boolean(ancestryId)

  const sizeOk = !sizeNeed || (sizePick != null && sizeChoices.includes(sizePick))
  const variableTraitOk =
    !variableTraitNeed || Boolean(selectedVariableTrait)
  const level5Ok =
    !level5Need ||
    Boolean(
      variableTraitLevel5Id &&
        level5Choices.some((row) => row.id === variableTraitLevel5Id) &&
        variableTraitLevel5Id !== variableTraitId,
    )
  const appendageOk = !grapplingChosen || appendageKind === 'claws' || appendageKind === 'tentacles'

  const asiModeOk =
    asiModes.length === 0 ||
    (Boolean(selectedAsiMode) && abilityBonusKeys.length === asiNeed)

  const featNeed = Boolean(def && raceRequiresFeatPick(def) && !deferFeatPick)
  const featOk = !featNeed || Boolean(featResult)

  function spellChoiceComplete(choice: RaceSpellChoiceDef): boolean {
    const slug = spellChoiceIds[choice.id]?.trim()
    if (!slug) return false
    if (!choice.options.some((row) => row.spellSlug === slug)) return false
    if (choice.castingAbilityChoices.length <= 1) return true
    const ability = spellChoiceAbility[choice.id]
    return Boolean(ability && choice.castingAbilityChoices.includes(ability))
  }

  const spellChoicesOk =
    spellChoices.length === 0 || spellChoices.every((choice) => spellChoiceComplete(choice))
  const innateAbilityOk =
    !innateAbilityNeed ||
    Boolean(castingAbility && innateAbilityChoices.includes(castingAbility))
  const legacyTraitOk =
    !legacyTraitNeed ||
    Boolean(legacyTraitId && legacyTraitChoices.some((row) => row.id === legacyTraitId))
  const revelationOk =
    !revelationNeed ||
    Boolean(revelationId && revelationChoices.some((row) => row.id === revelationId))
  const seasonOk =
    !seasonNeed || Boolean(seasonId && seasonChoices.some((row) => row.id === seasonId))

  const nameOk = characterName.trim().length > 0
  const genderOk = gender != null
  const canConfirm =
    Boolean(root && def && effectiveEntry) &&
    nameOk &&
    genderOk &&
    subraceOk &&
    sizeOk &&
    variableTraitOk &&
    level5Ok &&
    appendageOk &&
    asiModeOk &&
    languages.length === langNeed &&
    skills.length === skillNeed &&
    tools.length === toolNeed &&
    ancestryOk &&
    featOk &&
    spellChoicesOk &&
    innateAbilityOk &&
    legacyTraitOk &&
    revelationOk &&
    seasonOk

  /** Concrete reason Apply stays off — generic «развилки» confused players (Human variant ASI). */
  const blockingReason = ((): string | null => {
    if (canConfirm) return null
    if (!nameOk) return 'Укажи имя персонажа, чтобы продолжить.'
    if (!genderOk) return 'Выбери пол персонажа.'
    if (!subraceOk) {
      return subraceRequired
        ? 'Выбери разновидность, чтобы продолжить.'
        : 'Выбери разновидность или «Без подрасы».'
    }
    if (!def || !effectiveEntry) {
      return 'Для этой записи пока нет пакета эффектов — закрой и заполни вручную.'
    }
    if (!sizeOk) return 'Выбери размер персонажа.'
    if (!variableTraitOk) return 'Выбери переменную черту.'
    if (!level5Ok) return 'Выбери животное усиление 5 уровня.'
    if (!appendageOk) return 'Выбери клешни или щупальца.'
    if (!asiModeOk) {
      if (asiModes.length > 1 && !selectedAsiMode) {
        return 'Выбери вариант увеличения характеристик.'
      }
      const need = asiNeed || 2
      const have = abilityBonusKeys.length
      return `Выбери характеристики выше: нужно ${need}, сейчас ${have}.`
    }
    if (languages.length !== langNeed) {
      return `Выбери языки: нужно ${langNeed}, сейчас ${languages.length}.`
    }
    if (skills.length !== skillNeed) {
      return `Выбери навыки: нужно ${skillNeed}, сейчас ${skills.length}.`
    }
    if (tools.length !== toolNeed) {
      return `Выбери инструменты: нужно ${toolNeed}, сейчас ${tools.length}.`
    }
    if (!ancestryOk) return 'Выбери драконье происхождение.'
    if (!featOk) return 'Выбери черту, чтобы продолжить.'
    if (!legacyTraitOk) return 'Выбери одну черту происхождения.'
    if (!seasonOk) return 'Выбери сезон.'
    if (!revelationOk) return 'Выбери небесное откровение.'
    if (!innateAbilityOk) return 'Выбери характеристику заклинаний.'
    if (!spellChoicesOk) {
      const pending = spellChoices.find((choice) => !spellChoiceComplete(choice))
      return pending
        ? `Выбери заклинание: ${pending.labelRu}`
        : 'Выбери расовые заклинания.'
    }
    return 'Отметь все обязательные развилки, чтобы продолжить.'
  })()

  function handleGenerateName() {
    if (!gender || !namingContext) return
    const generated = generateRaceName({
      gender,
      naming: namingContext.naming,
      slug: namingContext.slug,
      parentSlug: namingContext.parentSlug,
      modeId: namingModeId,
    })
    if (generated) setCharacterName(generated.name)
  }

  const confirmKey = `${effectiveEntry?.id ?? ''}|${characterName.trim()}|${gender ?? ''}|${subraceKey ?? ''}|${tools.join(',')}|${skills.join(',')}|${languages.join(',')}`
  const lastConfirmKey = useRef('')
  useEffect(() => {
    if (!v2Inline || !canConfirm) return
    if (lastConfirmKey.current === confirmKey) return
    lastConfirmKey.current = confirmKey
    confirmRace()
    resetCreateDetailScroll()
    // confirmRace closes over the latest picks; key tracks the committed snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-apply once per complete pick set
  }, [v2Inline, canConfirm, confirmKey])

  if (!root) return null

  const fixedAsi = def
    ? Object.entries(def.abilityBonuses)
        .map(
          ([key, value]) =>
            `${ABILITY_LABELS[key as keyof typeof ABILITY_LABELS]} ${value! > 0 ? '+' : ''}${value}`,
        )
        .join(', ')
    : ''

  const confirmRace = () => {
    if (!canConfirm || !def || !effectiveEntry || !gender) return
    onConfirm({
      entry: effectiveEntry,
      def,
      picks: {
        abilityBonusModeId:
          selectedAsiMode?.id ?? abilityBonusModeId,
        abilityBonusKeys,
        size: sizeNeed ? sizePick : null,
        variableTraitId: variableTraitNeed ? variableTraitId : null,
        variableTraitLevel5Id: level5Choices.length > 0 ? variableTraitLevel5Id : null,
        appendageKind: grapplingChosen ? appendageKind : null,
        languages,
        skills,
        tools,
        ancestryId,
        featCatalogId: deferFeatPick ? null : (featResult?.entry.id ?? null),
        spellChoiceIds,
        spellChoiceAbility: spellChoiceAbility as Record<string, AbilityKey>,
        castingAbility: innateAbilityNeed
          ? castingAbility
          : (Object.values(spellChoiceAbility)[0] ?? null),
        legacyTraitId: legacyTraitNeed ? legacyTraitId : null,
        revelationId: revelationId,
        seasonId: seasonNeed ? seasonId : null,
      },
      featResult: deferFeatPick ? null : featResult,
      characterName: characterName.trim(),
      gender,
    })
  }

  const nameFields = (
        <Field label={v2Inline ? 'Имя' : 'Имя персонажа'}>
          <Stack gap={8}>
            <div className={v2Inline ? 'create-pipeline__name-row' : undefined}>
            <Input
              value={characterName}
              onChange={(event) => setCharacterName(event.target.value)}
              placeholder={v2Inline ? 'Новый персонаж' : 'Имя героя'}
              autoComplete="off"
            />
            {enableNameGeneration && v2Inline ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!gender || !namingContext || !subraceOk}
                  onClick={handleGenerateName}
                  title={!gender ? 'Сначала укажи пол' : undefined}
                >
                  Сгенерировать имя
                </Button>
            ) : null}
            </div>
            {enableNameGeneration && namingModes.length > 1 ? (
              <Field label="Стиль имени">
                <div className="chip-row" role="group" aria-label="Стиль имени">
                  {namingModes.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`sheet-chip${namingModeId === mode.id ? ' is-on' : ''}`}
                      onClick={() => setNamingModeId(mode.id)}
                    >
                      {mode.labelRu}
                    </button>
                  ))}
                </div>
              </Field>
            ) : null}
            {enableNameGeneration && !v2Inline ? (
              <>
                {!gender ? (
                  <Text tone="muted" className="race-setup__gender-hint">
                    Для генератора имени нужен пол — выбери выше.
                  </Text>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!gender || !namingContext || !subraceOk}
                  onClick={handleGenerateName}
                  title={!gender ? 'Сначала укажи пол' : undefined}
                >
                  Сгенерировать имя
                </Button>
                {!subraceOk ? (
                  <Text tone="muted">Сначала выбери разновидность — от неё зависят имена.</Text>
                ) : !gender ? (
                  <Text tone="muted">Сначала укажи пол — от него зависят имена.</Text>
                ) : null}
              </>
            ) : null}
          </Stack>
        </Field>
  )

  const genderFields = (
        <Field label="Пол">
          <div className="chip-row" role="group" aria-label="Пол персонажа">
            {CHARACTER_GENDERS.map((key) =>
              v2Inline ? (
                <ToggleChip
                  key={key}
                  main={CHARACTER_GENDER_LABELS[key]}
                  checked={gender === key}
                  onChange={() => setGender(key)}
                />
              ) : (
              <button
                key={key}
                type="button"
                className={`sheet-chip${gender === key ? ' is-on' : ''}`}
                onClick={() => setGender(key)}
              >
                {CHARACTER_GENDER_LABELS[key]}
              </button>
              ),
            )}
          </div>
        </Field>
  )

  const body = (
      <Stack gap={v2Inline ? 8 : 14}>
        {v2Inline ? null : (
        <Text tone="muted">
          {hasSubraceFork
            ? bookVersionFork
              ? `Сначала выбери книгу${subraceRequired ? ' (обязательно)' : ''} — от версии зависят скорость и полёт. Затем пол и имя.`
              : `Сначала разновидность${subraceRequired ? ' (обязательно)' : ''} — от неё зависят имена и черты. Затем пол и имя.`
            : 'Укажи пол и имя. Имя можно ввести сам или сгенерировать.'}
        </Text>
        )}

        {v2Inline ? nameFields : null}
        {v2Inline ? genderFields : null}

        {hasSubraceFork ? (
          <Field
            label={
              bookVersionFork
                ? subraceRequired
                  ? 'Книга (обязательно)'
                  : 'Книга (источник)'
                : subraceRequired
                  ? 'Разновидности (обязательно)'
                  : 'Разновидности (необязательно)'
            }
          >
            {v2Inline ? (
              <div className="chip-row" role="group" aria-label="Разновидности">
                {!subraceRequired ? (
                  <ToggleChip
                    main={
                      bookVersionFork
                        ? `${root?.name_ru ?? 'Базовая версия'}`
                        : 'Без подрасы'
                    }
                    checked={subraceKey === SKIP_SUBRACE}
                    onChange={() => setSubraceKey(SKIP_SUBRACE)}
                  />
                ) : null}
                {subraces.map((row) => (
                  <ToggleChip
                    key={row.id}
                    main={row.name_ru}
                    checked={subraceKey === row.id}
                    onChange={() => setSubraceKey(row.id)}
                  />
                ))}
              </div>
            ) : (
            <Stack gap={8}>
              {!subraceRequired ? (
                <button
                  type="button"
                  className={`sheet-chip${subraceKey === SKIP_SUBRACE ? ' is-on' : ''}`}
                  style={{ display: 'block', width: '100%', textAlign: 'left' }}
                  onClick={() => setSubraceKey(SKIP_SUBRACE)}
                >
                  <strong>
                    {bookVersionFork
                      ? `${root?.name_ru ?? 'Базовая версия'}${rootBookLabel ? ` (${rootBookLabel})` : ''}`
                      : 'Без подрасы'}
                  </strong>
                  <div style={{ opacity: 0.85, fontWeight: 400 }}>
                    {bookVersionFork
                      ? (typeof root?.data.traits_text === 'string'
                          ? String(root.data.traits_text).slice(0, 120)
                          : 'Версия из каталога по умолчанию') +
                        (typeof root?.data.traits_text === 'string' &&
                        root.data.traits_text.length > 120
                          ? '…'
                          : '')
                      : `Оставить базовую «${root?.name_ru ?? ''}»`}
                  </div>
                </button>
              ) : null}
              {subraces.map((row) => {
                const on = subraceKey === row.id
                const source =
                  catalogSourceLabelRu(
                    typeof row.source === 'string' && row.source.trim()
                      ? row.source
                      : typeof row.data.source === 'string'
                        ? String(row.data.source)
                        : null,
                  ) ?? ''
                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`sheet-chip${on ? ' is-on' : ''}`}
                    style={{ display: 'block', width: '100%', textAlign: 'left' }}
                    onClick={() => setSubraceKey(row.id)}
                  >
                    <span
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        alignItems: 'baseline',
                      }}
                    >
                      <strong>{row.name_ru}</strong>
                      {source ? (
                        <span style={{ opacity: 0.65, fontWeight: 600, fontSize: '0.85em' }}>
                          {source}
                        </span>
                      ) : null}
                    </span>
                    {typeof row.data.traits_text === 'string' && row.data.traits_text.trim() ? (
                      <div style={{ opacity: 0.85, fontWeight: 400 }}>
                        {String(row.data.traits_text).slice(0, 120)}
                        {String(row.data.traits_text).length > 120 ? '…' : ''}
                      </div>
                    ) : null}
                  </button>
                )
              })}
            </Stack>
            )}
          </Field>
        ) : null}

        {v2Inline ? null : genderFields}
        {v2Inline ? null : (
        <Field label="Имя персонажа">
          <Stack gap={8}>
            <Input
              value={characterName}
              onChange={(event) => setCharacterName(event.target.value)}
              placeholder="Имя героя"
              autoComplete="off"
            />
            {enableNameGeneration && namingModes.length > 1 ? (
              <Field label="Стиль имени">
                <div className="chip-row" role="group" aria-label="Стиль имени">
                  {namingModes.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={`sheet-chip${namingModeId === mode.id ? ' is-on' : ''}`}
                      onClick={() => setNamingModeId(mode.id)}
                    >
                      {mode.labelRu}
                    </button>
                  ))}
                </div>
              </Field>
            ) : null}
            {enableNameGeneration ? (
              <>
                {!gender ? (
                  <Text tone="muted" className="race-setup__gender-hint">
                    Для генератора имени нужен пол — выбери выше.
                  </Text>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!gender || !namingContext || !subraceOk}
                  onClick={handleGenerateName}
                  title={!gender ? 'Сначала укажи пол' : undefined}
                >
                  Сгенерировать имя
                </Button>
                {!subraceOk ? (
                  <Text tone="muted">Сначала выбери разновидность — от неё зависят имена.</Text>
                ) : !gender ? (
                  <Text tone="muted">Сначала укажи пол — от него зависят имена.</Text>
                ) : null}
              </>
            ) : null}
          </Stack>
        </Field>
        )}

        {!def && subraceOk ? (
          <Text tone="muted">Для этой записи пока нет пакета эффектов — закрой и заполни вручную.</Text>
        ) : null}

        {def ? (
          <>
            {sizeNeed ? (
              <Field label="Размер" hint="Средний или Маленький — выбери при создании персонажа">
                <div className="chip-row">
                  {sizeChoices.map((size) => {
                    const on = sizePick === size
                    return (
                      <button
                        key={size}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => setSizePick(size)}
                      >
                        {RACE_SIZE_LABELS[size]}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {legacyTraitNeed ? (
              <Field
                label={def.legacyTraitLabelRu || 'Черта происхождения'}
                hint={def.legacyTraitHintRu || 'Выбери одну'}
              >
                <Stack gap={8}>
                  {legacyTraitChoices.map((row) => {
                    const on = legacyTraitId === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() => {
                          setLegacyTraitId(row.id)
                          setSpellChoiceIds({})
                          setSpellChoiceAbility({})
                        }}
                      >
                        <strong>{row.labelRu}</strong>
                        {row.summaryRu ? (
                          <div style={{ opacity: 0.85, fontWeight: 400 }}>{row.summaryRu}</div>
                        ) : null}
                      </button>
                    )
                  })}
                </Stack>
              </Field>
            ) : null}

            {seasonNeed ? (
              <Field label="Сезон" hint="Сезон эладрина">
                <div className="chip-row">
                  {seasonChoices.map((row) => {
                    const on = seasonId === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => setSeasonId(row.id)}
                      >
                        {row.labelRu}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {revelationChoices.length > 0 ? (
              <Field
                label="Небесное откровение"
                hint={
                  revelationNeed
                    ? 'С 3 уровня выбери одно откровение'
                    : 'Можно выбрать заранее; с 3 уровня выбор обязателен'
                }
              >
                <Stack gap={8}>
                  {revelationChoices.map((row) => {
                    const on = revelationId === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() => setRevelationId(row.id)}
                      >
                        <strong>{row.labelRu}</strong>
                        {row.summaryRu ? (
                          <div style={{ opacity: 0.85, fontWeight: 400 }}>{row.summaryRu}</div>
                        ) : null}
                      </button>
                    )
                  })}
                </Stack>
              </Field>
            ) : null}

            {innateAbilityNeed ? (
              <Field label="Характеристика заклинаний" hint="Интеллект, Мудрость или Харизма">
                <div className="chip-row">
                  {innateAbilityChoices.map((key) => {
                    const on = castingAbility === key
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => setCastingAbility(key)}
                      >
                        {ABILITY_LABELS[key]}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {variableTraitNeed ? (
              <Field
                label={isSimicHybridSlug(def?.slug) ? 'Животное усиление' : 'Переменная черта'}
                hint="Выбери одно"
              >
                <Stack gap={8}>
                  {variableTraitChoices.map((row) => {
                    const on = variableTraitId === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() => {
                          setVariableTraitId(row.id)
                          if (variableTraitLevel5Id === row.id) setVariableTraitLevel5Id(null)
                        }}
                      >
                        <strong>{row.labelRu}</strong>
                        {row.summaryRu ? (
                          <div style={{ opacity: 0.85, fontWeight: 400 }}>{row.summaryRu}</div>
                        ) : null}
                      </button>
                    )
                  })}
                </Stack>
              </Field>
            ) : null}

            {level5Choices.length > 0 ? (
              <Field
                label="Животное усиление 5 уровня"
                hint={
                  level5Need
                    ? 'С 5 уровня выбери второе усиление, не то же самое'
                    : 'Можно выбрать заранее; с 5 уровня выбор обязателен'
                }
              >
                <Stack gap={8}>
                  {level5Options.map((row) => {
                    const on = variableTraitLevel5Id === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() => setVariableTraitLevel5Id(row.id)}
                      >
                        <strong>{row.labelRu}</strong>
                        {row.summaryRu ? (
                          <div style={{ opacity: 0.85, fontWeight: 400 }}>{row.summaryRu}</div>
                        ) : null}
                      </button>
                    )
                  })}
                </Stack>
              </Field>
            ) : null}

            {grapplingChosen ? (
              <Field label="Хватательные придатки" hint="Клешни или щупальца">
                <div className="chip-row">
                  {(
                    [
                      ['claws', 'Клешни'],
                      ['tentacles', 'Щупальца'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`sheet-chip${appendageKind === id ? ' is-on' : ''}`}
                      onClick={() => setAppendageKind(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>
            ) : null}

            {fixedAsi ? (
              <Text>
                Фиксированные бонусы: <strong>{fixedAsi}</strong>
              </Text>
            ) : null}

            {def.languages.length > 0 ? (
              <Text>
                Языки расы: <strong>{def.languages.join(', ')}</strong>
              </Text>
            ) : null}

            {asiModes.length > 0 && def.abilityBonusChoices ? (
              <Stack gap={10}>
                {asiModes.length > 1 ? (
                  <Field label="Увеличение характеристик" hint="Выберите одно из:">
                    <Stack gap={8}>
                      {asiModes.map((mode) => {
                        const on = abilityBonusModeId === mode.id
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            className={`sheet-chip${on ? ' is-on' : ''}`}
                            style={{ display: 'block', width: '100%', textAlign: 'left' }}
                            onClick={() => selectAsiMode(mode.id)}
                          >
                            {mode.labelRu}
                          </button>
                        )
                      })}
                    </Stack>
                  </Field>
                ) : selectedAsiMode ? (
                  <Text>
                    Увеличение характеристик: <strong>{selectedAsiMode.labelRu}</strong>
                  </Text>
                ) : null}

                {selectedAsiMode
                  ? selectedAsiMode.buckets.map((bucket, bucketIndex) => {
                      const picked = keysInBucket(bucketIndex)
                      const takenElsewhere = new Set(
                        asiBucketPicks
                          .flatMap((keys, idx) => (idx === bucketIndex ? [] : keys))
                          .filter(Boolean),
                      )
                      // Instruction in the label (above chips): Field puts hint *below*
                      // children, so on mobile players scrolled past ASI chips and only
                      // saw the trailing hint + languages — Apply stayed disabled.
                      const label =
                        bucket.count === 1
                          ? `+${bucket.amount} — выбери одну (${picked.length}/${bucket.count})`
                          : `+${bucket.amount} — выбери ${bucket.count} разные (${picked.length}/${bucket.count})`
                      return (
                        <Field
                          key={`${selectedAsiMode.id}-${bucketIndex}-${bucket.amount}`}
                          label={label}
                        >
                          <div className="chip-row">
                            {asiOptions.map((key) => {
                              const on = picked.includes(key)
                              const disabled = !on && takenElsewhere.has(key)
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  className={`sheet-chip${on ? ' is-on' : ''}`}
                                  disabled={disabled}
                                  onClick={() => toggleAbilityInBucket(bucketIndex, key)}
                                >
                                  {ABILITY_LABELS[key]}
                                </button>
                              )
                            })}
                          </div>
                        </Field>
                      )
                    })
                  : null}
              </Stack>
            ) : null}

            {langNeed > 0 ? (
              <Field label={`Языки на выбор (${languages.length}/${langNeed})`}>
                <div className="chip-row chip-row--compact" role="group" aria-label="Языки">
                  {languageOptions.map((name) => {
                    const on = languages.includes(name)
                    return (
                      <button
                        key={name}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => toggleLanguage(name)}
                      >
                        {name}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {skillNeed > 0 ? (
              <Field label={`Навыки (${skills.length}/${skillNeed})`}>
                <div className="chip-row">
                  {skillOptions.map((key) => {
                    const on = skills.includes(key)
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => toggleSkill(key)}
                      >
                        {skillLabel(key)}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {toolNeed > 0 ? (
              <Field label={`Инструменты (${tools.length}/${toolNeed})`}>
                <div className="chip-row">
                  {toolOptions.map((name) => {
                    const on = tools.includes(name)
                    return v2Inline ? (
                      <ToggleChip
                        key={name}
                        main={name}
                        checked={on}
                        onChange={() => toggleTool(name)}
                      />
                    ) : (
                      <button
                        key={name}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => toggleTool(name)}
                      >
                        {name}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {v2Inline && def ? (
              <div className="create-pipeline__race-facts">
                <Text className="create-pipeline__section-title">Основные</Text>
                <div className="create-pipeline__race-facts-row">
                  <Text tone="muted">Скорость</Text>
                  <Text>{def.speed} фт</Text>
                </div>
                <div className="create-pipeline__race-facts-row">
                  <Text tone="muted">Размер</Text>
                  <Text>{RACE_SIZE_LABELS[sizePick ?? def.size] ?? 'Средний'}</Text>
                </div>
                <div className="create-pipeline__race-facts-row">
                  <Text tone="muted">Тёмное зрение</Text>
                  <Text>{def.darkvision ? `${def.darkvision} фт` : 'нет'}</Text>
                </div>
              </div>
            ) : null}

            {spellChoices.map((choice) => {
              const currentSlug = spellChoiceIds[choice.id] ?? ''
              const query = (spellQueryByChoice[choice.id] ?? '').trim().toLowerCase()
              const visible = query
                ? choice.options.filter(
                    (opt) =>
                      opt.nameRu.toLowerCase().includes(query) ||
                      opt.spellSlug.toLowerCase().includes(query),
                  )
                : choice.options
              return (
                <Stack key={choice.id} gap={10}>
                  <Field label={choice.labelRu}>
                    {choice.options.length > 12 ? (
                      <Input
                        value={spellQueryByChoice[choice.id] ?? ''}
                        onChange={(event) =>
                          setSpellQueryByChoice((prev) => ({
                            ...prev,
                            [choice.id]: event.target.value,
                          }))
                        }
                        placeholder="Поиск заговора…"
                      />
                    ) : null}
                    <div className="chip-row" role="group">
                      {visible.map((opt) => {
                        const on = currentSlug === opt.spellSlug
                        return (
                          <button
                            key={opt.spellSlug}
                            type="button"
                            className={`sheet-chip${on ? ' is-on' : ''}`}
                            onClick={() =>
                              setSpellChoiceIds((prev) => ({
                                ...prev,
                                [choice.id]: opt.spellSlug,
                              }))
                            }
                          >
                            {opt.nameRu}
                          </button>
                        )
                      })}
                    </div>
                  </Field>
                  {choice.castingAbilityChoices.length > 1 ? (
                    <Field label="Базовая характеристика заклинаний">
                      <div className="chip-row">
                        {choice.castingAbilityChoices.map((key) => {
                          const on = spellChoiceAbility[choice.id] === key
                          return (
                            <button
                              key={key}
                              type="button"
                              className={`sheet-chip${on ? ' is-on' : ''}`}
                              onClick={() =>
                                setSpellChoiceAbility((prev) => ({
                                  ...prev,
                                  [choice.id]: key,
                                }))
                              }
                            >
                              {ABILITY_LABELS[key]}
                            </button>
                          )
                        })}
                      </div>
                    </Field>
                  ) : null}
                </Stack>
              )
            })}

            {def.ancestryChoices.length > 0 ? (
              <Field label="Драконье происхождение">
                <Stack gap={8}>
                  {def.ancestryChoices.map((row) => {
                    const on = ancestryId === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() => setAncestryId(row.id)}
                      >
                        <strong>{row.labelRu}</strong>
                        <div style={{ opacity: 0.85, fontWeight: 400 }}>
                          {row.damage} · дыхание {row.breath}
                        </div>
                      </button>
                    )
                  })}
                </Stack>
              </Field>
            ) : null}

            {deferFeatPick && raceRequiresFeatPick(def) ? (
              <Text tone="muted">Черту расы выберешь на следующем шаге «Черта».</Text>
            ) : null}

            {featNeed ? (
              <Field label="Черта (обязательно)">
                <Stack gap={8}>
                  <Text>
                    {featResult
                      ? `Выбрано: ${featResult.entry.name_ru}`
                      : 'Черта ещё не выбрана'}
                  </Text>
                  <Button type="button" variant="ghost" onClick={() => setFeatPickerOpen(true)}>
                    {featResult ? 'Сменить черту' : 'Выбрать черту'}
                  </Button>
                </Stack>
              </Field>
            ) : def.featNoteRu ? (
              <Text tone="muted">{def.featNoteRu}</Text>
            ) : null}
          </>
        ) : null}

        {blockingReason ? <Text tone="muted">{blockingReason}</Text> : null}
        {inline && !v2Inline ? (
          <Button disabled={!canConfirm} onClick={confirmRace}>
            Применить
          </Button>
        ) : null}
      </Stack>
  )

  return (
    <>
    {inline ? (
      open ? body : null
    ) : (
    <Dialog
      open={open && !featPickerOpen}
      title={`${root.name_ru}: настройка расы`}
      primaryLabel="Применить"
      secondaryLabel="Отмена"
      size="wide"
      primaryDisabled={!canConfirm}
      onPrimary={confirmRace}
      onSecondary={onClose}
    >
      {body}
    </Dialog>
    )}

    <FeatSetupDialog
      open={featPickerOpen}
      edition={edition}
      title="Черта расы"
      abilities={abilities}
      armor={armor}
      hasSpellcasting={hasSpellcasting}
      hasAnySpellcasting={hasAnySpellcasting}
      hasMartialWeapons={hasMartialWeapons}
      raceSlug={effectiveEntry?.slug ?? root.slug}
      raceParentSlug={
        effectiveEntry && effectiveEntry.id !== root.id ? root.slug : null
      }
      size={sizeNeed ? sizePick : def?.size ?? null}
      characterLevel={characterLevel}
      takenSlugs={takenSlugs}
      classSlugs={classSlugs}
      backgroundSlug={backgroundSlug}
      ownedFeatEnums={ownedFeatEnums}
      proficientSkills={proficientSkills}
      allowedSources={allowedSources}
      allowUa={allowUa}
      knownLanguages={knownLanguages}
      knownTools={knownTools}
      takenFightingStyles={takenFightingStyles}
      knownSpellSlugs={knownSpellSlugs}
      pactBoon={pactBoon}
      ownedInvocationIds={ownedInvocationIds}
      onClose={() => setFeatPickerOpen(false)}
      onConfirm={(result) => {
        setFeatResult(result)
        setFeatPickerOpen(false)
      }}
    />
    </>
  )
}

type HomebrewRaceDialogProps = {
  open: boolean
  initialName?: string
  onConfirm: (name: string) => void
  onClose: () => void
}

export function HomebrewRaceDialog({
  open,
  initialName = '',
  onConfirm,
  onClose,
}: HomebrewRaceDialogProps) {
  const [name, setName] = useState(initialName)

  useEffect(() => {
    if (!open) return
    setName(initialName)
  }, [open, initialName])

  const trimmed = name.trim()
  const canConfirm = trimmed.length > 0

  return (
    <Dialog
      open={open}
      title="Хомбрю-раса"
      primaryLabel="Применить"
      secondaryLabel="Отмена"
      onPrimary={() => {
        if (!canConfirm) return
        onConfirm(trimmed)
      }}
      onSecondary={onClose}
    >
      <Stack gap={12}>
        <Text tone="muted">
          Своя раса: укажи название на листе. Скорость, ТЗ, языки, ASI и особенности задаёшь
          сам — из PHB ничего не подставляем.
        </Text>
        <Field label="Название на листе" hint="Например: Гитозерк, Калштаар…">
          <Input
            value={name}
            placeholder="Название расы"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        {!canConfirm ? <Text tone="muted">Введи название расы.</Text> : null}
      </Stack>
    </Dialog>
  )
}
