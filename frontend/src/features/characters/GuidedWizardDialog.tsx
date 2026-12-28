/** One guided dialog for create / level-up pending picks (grant → expertise → ASI…). */

import { useEffect, useMemo, useState } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import {
  equipmentLinesFor,
  equipmentPackagesFor,
  packageForMode,
  PHB_LINES_PACKAGE_ID,
  skillOptionsForPackage,
  validateEquipmentLinePicks,
  weaponPickCount,
  type ClassEquipmentLinePick,
  type ClassGrantDef,
  type ClassGrantPicks,
} from '../../shared/dnd/classGrants'
import { EquipmentLinesField } from './EquipmentLinesField'
import {
  CLASS_ASI_MODE_OPTIONS,
  classAsiPicksValid,
  validateClassAsiPicks,
  type AbilityKey,
  type AppliedClassAsi,
  type ClassAsiModeId,
} from '../../shared/dnd/classAsi'
import {
  newFeatGrantId,
  type AppliedFeatGrant,
  type ArmorProfKey,
  type OwnedFeatEnumSnapshot,
} from '../../shared/dnd/featGrants'
import {
  resolveChoiceMaxPicks,
  choiceOptionsAtLevel,
  type FeatureChoiceDef,
} from '../../shared/dnd/classFeatures'
import { filterTceCatalogOptions } from '../../shared/dnd/filterTceCatalogOptions'
import {
  catalogEntryAllowedByStartRules,
  spellCatalogEntryAllowed,
} from '../lobby/catalogStartRulesFilter'
import { normalizeStartRules } from '../lobby/campaignRules'
import {
  ARTIFICER_REPLICATE_PLANS_2024,
  ELDRITCH_INVOCATIONS_2024,
  METAMAGIC_2024,
  metamagicKnownLimit2024,
  warlockInvocationLimit2024,
  type ClassOptions2024State,
} from '../../shared/dnd/edition2024ClassOptions'
import { PLANS_KNOWN_COLUMN_RU, replicateLimits2024, SPELL_STORING_ITEM_NAME_RU } from '../../shared/dnd/artificer2024Features'

/** Curated artificer 1–3 circle spells for Spell-Storing Item wizard step. */
const SPELL_STORING_OPTIONS_2024: Array<{ id: string; label: string }> = [
  { id: 'cure-wounds', label: 'Лечение ран' },
  { id: 'detect-magic', label: 'Обнаружение магии' },
  { id: 'faerie-fire', label: 'Огонь фей' },
  { id: 'grease', label: 'Смазка' },
  { id: 'jump', label: 'Прыжок' },
  { id: 'longstrider', label: 'Скороход' },
  { id: 'heat-metal', label: 'Раскалённый металл' },
  { id: 'invisibility', label: 'Невидимость' },
  { id: 'enlarge-reduce', label: 'Увеличение/уменьшение' },
  { id: 'fly', label: 'Полёт' },
  { id: 'haste', label: 'Ускорение' },
  { id: 'revivify', label: 'Оживление' },
]
import {
  invocationUnavailableReason2024,
  invocationsDependingOn2024,
} from '../../shared/dnd/warlock2024Features'
import {
  collectExpertiseOptionIdsFromPicks,
  isExpertiseChoice,
  listExpertiseOptions,
  THIEVES_TOOLS_LABEL_RU,
  THIEVES_TOOLS_OPTION_ID,
  type SkillExpertiseState,
} from '../../shared/dnd/expertise'
import {
  fightingStylesTakenElsewhere,
  getFeaturePick,
  getFeaturePickList,
  setFeaturePick,
  toggleFeaturePickInList,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { featureChoiceOptionLabel } from '../../shared/dnd/featureChoiceOptionLabel'
import { fightingStyleById, isTceFightingStyle } from '../../shared/dnd/fightingStyles'
import { TCE_OPTIONAL_BADGE_RU } from '../../shared/dnd/tceOptions'
import {
  infusionOptionIdsAtLevel,
  REPLICATE_MAGIC_ITEM_ID,
  replicateItemBySlug,
  replicateItemsAtLevel,
} from '../../shared/dnd/artificerInfusions'
import {
  isReplicateLearnOption,
  learnReplicateMagicItem,
  unlearnInfusionPick,
} from '../../shared/dnd/infusionsActive'
import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { isCountedKnownForm2024 } from '../../shared/dnd/druid2024Features'
import { KnownFormsPicker } from './KnownFormsPicker'
import { LoreDiscoveriesPicker } from './LoreDiscoveriesPicker'
import {
  LORE_DISCOVERIES_FEATURE_ID_2024,
  LORE_MAGICAL_DISCOVERIES_PICKS_2024,
} from '../../shared/dnd/bard2024Features'
import type { KnownForm } from './knownForms'
import type { RulesEdition } from '../../shared/api/characters'
import { listCatalogEntries, type CatalogEntry } from '../../shared/api/catalog'
import {
  parseSpellCatalogData,
  spellAvailableOnClassList,
} from '../../shared/dnd/spellCatalog'
import { pack04ExtraClassList } from '../../shared/dnd/pack04SorcererWarlock'
import { subclassCatalogOptionLabel } from '../../shared/dnd/subclassCatalogLabel'
import { levelLabel } from '../../shared/dnd/spells'
import { schoolMatchesSavant } from '../../shared/dnd/wizardSpellbook'
import { CatalogCombobox } from '../catalog'
import { AsiChoiceBody } from './AsiChoiceBody'
import { SKILL_DEFS } from './sheetTypes'
import { FeatSetupDialog, type FeatSetupResult } from './FeatSetupDialog'
import { BlessedWarriorCantripPicker } from './BlessedWarriorCantripPicker'
import { ClericCantripGainPicker } from './ClericCantripGainPicker'
import { blessedWarriorCantripsComplete } from './blessedWarriorWizard'
import { PactTomeCantripsPicker } from './PactTomeCantripsPicker'
import {
  isClericCantripGainComplete,
} from './clericCantripLevelUp'
import {
  Sorcerer2014LevelUpPickers,
  sorcerer2014LevelUpStepReady,
} from './Sorcerer2014LevelUpPickers'
import {
  Wizard2014LevelUpPickers,
  wizard2014LevelUpStepReady,
} from './Wizard2014LevelUpPickers'
import {
  Artificer2014LevelUpPickers,
  artificer2014CantripStepReady,
} from './Artificer2014LevelUpPickers'
import { replicateSlugAlreadyKnown } from '../../shared/dnd/artificer2014Features'
import {
  Druid2014LevelUpPickers,
  druidCantripVersatilityStepComplete,
} from './Druid2014LevelUpPickers'
import {
  Warlock2014LevelUpPickers,
  warlock2014LevelUpStepReady,
} from './Warlock2014LevelUpPickers'
import {
  isPactTomeCantripsComplete,
  PACT_TOME_CANTRIPS_LIMIT,
} from './pactTomeEffects'
import type { SheetSpell } from './spells'
import { Button, Dialog, Field, Input, Stack, Text, ToggleChip } from '../../ui'
import { isV2Enabled } from '../v2shell/v2Flag'
import { V2SubclassCardList } from '../createPipeline/V2SubclassCardList'

export type GuidedFeatContext = {
  armor: Partial<Record<ArmorProfKey, boolean>>
  hasSpellcasting: boolean
  hasAnySpellcasting?: boolean
  hasMartialWeapons?: boolean
  raceSlug?: string | null
  raceParentSlug?: string | null
  size?: string | null
  characterLevel?: number
  takenFeatSlugs?: string[]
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
}

export type GuidedWizardSession = {
  steps: GuidedWizardStep[]
  index: number
  /** Optional grant context when first step is class_grant */
  grant?: {
    def: ClassGrantDef
    catalogSlug?: string | null
    catalogData?: Record<string, unknown> | null
  }
}

type GuidedWizardDialogProps = {
  open: boolean
  session: GuidedWizardSession | null
  edition: RulesEdition
  abilities: Record<AbilityKey, number>
  skills: SkillExpertiseState
  tools: string[]
  featurePicks: FeaturePicksState
  expertiseKeys: Array<{ classEntryId: string; featureId: string }>
  /** Current background name on the sheet (after grant). */
  backgroundName?: string
  /** Skills/tools already granted by background — blocked on class step. */
  blockedSkillKeys?: string[]
  blockedToolNames?: string[]
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  onConfirmClassGrant: (picks: ClassGrantPicks) => void
  onConfirmAsi: (entry: AppliedClassAsi, featGrant?: AppliedFeatGrant) => void
  /** Sheet context for the feat catalog (ASI or racial feat step). */
  featContext?: GuidedFeatContext
  /** Campaign rule «Черты вместо повышения характеристик». */
  allowFeat?: boolean
  allowedSources?: string[] | null
  allowUa?: boolean
  knownLanguages?: string[]
  knownTools?: string[]
  takenFightingStyles?: string[]
  knownSpellSlugs?: string[]
  pactBoon?: string | null
  ownedInvocationIds?: string[]
  /** Racial / listed feat step — parent writes the grant. */
  onConfirmFeat?: (result: FeatSetupResult) => void
  /** User picked a catalog background — parent opens setup / applies grant. */
  onSelectBackground: (entry: CatalogEntry) => void
  onAdvance: (nextIndex: number) => void
  onSkipStep: () => void
  onClose: () => void
  onToast?: (message: string) => void
  /**
   * Pick archetype inside the subclass wizard step.
   * Parent pauses this wizard, opens SubclassSetup for forks (or commits empty
   * packs immediately), then resumes / advances the queue.
   */
  onPickSubclass?: (classEntryId: string, entry: CatalogEntry) => void
  /**
   * «Далее» on the archetype step. Return false when the pick is only on screen
   * and not yet stored on the class row / subclass setups.
   */
  onSubclassStepAdvance?: (classEntryId: string) => boolean
  /** classEntryId → parent class catalog id (filters subclass combobox). */
  subclassParentCatalogIdByEntryId?: Record<string, string | null | undefined>
  /** classEntryId → already selected subclass display name. */
  selectedSubclassNameByEntryId?: Record<string, string | undefined>
  /** Context for wizard spellbook free picks (level-up / create fork). */
  spellbookPicksContext?: {
    maxSpellLevel: number
    /** Catalog ids already in the book / on sheet. */
    blockedCatalogIds?: string[]
    hasBook: boolean
    classListSlugs?: string[]
    /** Wizard tradition (etc.) for subclass-gated lists (EGW dunamancy). */
    subclassSlug?: string | null
    /** 2024 Savant school key (`evocation`, …) for savant book picks; null if none. */
    savantSchool?: string | null
  } | null
  /** Persist free research picks into the spellbook, then parent advances. */
  onConfirmSpellbookPicks?: (entries: CatalogEntry[]) => void
  classOptions2024?: ClassOptions2024State
  onClassOptions2024Change?: (next: ClassOptions2024State) => void
  /** 2024 druid: Wild Shape known forms (`known_forms`) for the `known_forms` step. */
  knownForms?: KnownForm[]
  onKnownFormsChange?: (forms: KnownForm[]) => void
  knownSpells?: SheetSpell[]
}

function skillLabel(key: string): string {
  return SKILL_DEFS.find((item) => item.key === key)?.label ?? key
}

function choiceOptionLabel(optionId: string, choice?: FeatureChoiceDef | null): string {
  if (isExpertiseChoice(choice)) {
    if (optionId === THIEVES_TOOLS_OPTION_ID) return THIEVES_TOOLS_LABEL_RU
    return skillLabel(optionId)
  }
  return featureChoiceOptionLabel(optionId, choice, (id) =>
    SKILL_DEFS.find((item) => item.key === id)?.label,
  )
}

function ClassGrantStepBody({
  def,
  mode,
  picks,
  onChange,
  blockedSkillKeys = [],
  blockedToolNames = [],
}: {
  def: ClassGrantDef
  mode: 'start' | 'multiclass'
  picks: ClassGrantPicks
  onChange: (picks: ClassGrantPicks) => void
  /** Already from background — cannot pick again on class. */
  blockedSkillKeys?: string[]
  blockedToolNames?: string[]
}) {
  const pkg = packageForMode(def, mode)
  const skillNeed = pkg.skillChoices?.count ?? 0
  const toolNeed = pkg.toolChoices?.count ?? 0
  const skillOptions = skillOptionsForPackage(pkg)
  const toolOptions = pkg.toolChoices?.from ?? []
  const equipmentLines = mode === 'start' ? equipmentLinesFor(def) : []
  const equipmentPackages = mode === 'start' ? equipmentPackagesFor(def) : []
  const linePicks = picks.equipmentLinePicks ?? {}
  const blockedSkills = new Set(blockedSkillKeys)
  const blockedTools = new Set(
    blockedToolNames.map((name) => name.trim().toLowerCase()),
  )

  function toggleSkill(key: string) {
    if (blockedSkills.has(key)) return
    const skills = picks.skills.includes(key)
      ? picks.skills.filter((item) => item !== key)
      : picks.skills.length >= skillNeed
        ? picks.skills
        : [...picks.skills, key]
    onChange({ ...picks, skills })
  }

  function toggleTool(name: string) {
    if (blockedTools.has(name.trim().toLowerCase())) return
    const tools = picks.tools.includes(name)
      ? picks.tools.filter((item) => item !== name)
      : picks.tools.length >= toolNeed
        ? picks.tools
        : [...picks.tools, name]
    onChange({ ...picks, tools })
  }

  function setLineOption(lineId: string, optionId: string) {
    const line = equipmentLines.find((row) => row.id === lineId)
    const option = line?.options.find((row) => row.id === optionId)
    const need = option ? weaponPickCount(option) : 0
    const nextLines: Record<string, ClassEquipmentLinePick> = {
      ...linePicks,
      [lineId]: {
        optionId,
        weaponName: null,
        weaponNames: need > 1 ? Array.from({ length: need }, () => null) : null,
      },
    }
    onChange({
      ...picks,
      equipmentPackageId: PHB_LINES_PACKAGE_ID,
      equipmentLinePicks: nextLines,
    })
  }

  function setLineWeapon(lineId: string, weaponName: string, slotIndex?: number) {
    const current = linePicks[lineId]
    if (!current) return
    const nextPick =
      typeof slotIndex === 'number'
        ? (() => {
            const nextNames = [...(current.weaponNames ?? [])]
            while (nextNames.length <= slotIndex) nextNames.push(null)
            nextNames[slotIndex] = weaponName
            return { ...current, weaponNames: nextNames }
          })()
        : { ...current, weaponName }
    onChange({
      ...picks,
      equipmentPackageId: PHB_LINES_PACKAGE_ID,
      equipmentLinePicks: {
        ...linePicks,
        [lineId]: nextPick,
      },
    })
  }

  return (
    <Stack gap={14}>
      <Text tone="muted">
        {mode === 'start'
          ? equipmentLines.length > 0
            ? 'Выбери навыки и снаряжение по каждой строке PHB. Серые — уже есть (раса / предыстория).'
            : 'Выбери навыки, инструменты и стартовое снаряжение. Серые — уже есть (раса / предыстория), не дублируй.'
          : 'Мультикласс: только владения из таблицы PHB.'}
      </Text>
      {skillNeed > 0 ? (
        <Field label={`Навыки (${picks.skills.length}/${skillNeed})`}>
          <div className="chip-row">
            {skillOptions.map((key) => {
              const blocked = blockedSkills.has(key)
              const on = !blocked && picks.skills.includes(key)
              return (
                <button
                  key={key}
                  type="button"
                  disabled={blocked}
                  title={blocked ? 'Уже есть (раса / предыстория)' : undefined}
                  className={`sheet-chip${on ? ' is-on' : ''}${blocked ? ' is-blocked' : ''}`}
                  onClick={() => toggleSkill(key)}
                >
                  {skillLabel(key)}
                  {blocked ? ' · уже есть' : ''}
                </button>
              )
            })}
          </div>
        </Field>
      ) : null}
      {toolNeed > 0 ? (
        <Field label={`Инструменты (${picks.tools.length}/${toolNeed})`}>
          <div className="chip-row">
            {toolOptions.map((name) => {
              const blocked = blockedTools.has(name.trim().toLowerCase())
              const on = !blocked && picks.tools.includes(name)
              return (
                <button
                  key={name}
                  type="button"
                  disabled={blocked}
                  title={blocked ? 'Уже есть (раса / предыстория)' : undefined}
                  className={`sheet-chip${on ? ' is-on' : ''}${blocked ? ' is-blocked' : ''}`}
                  onClick={() => toggleTool(name)}
                >
                  {name}
                  {blocked ? ' · уже есть' : ''}
                </button>
              )
            })}
          </div>
        </Field>
      ) : null}
      {mode === 'start' && equipmentLines.length > 0 ? (
        <EquipmentLinesField
          lines={equipmentLines}
          linePicks={linePicks}
          equipmentPackageId={picks.equipmentPackageId}
          packages={equipmentPackages}
          onSelectOption={setLineOption}
          onSelectWeapon={setLineWeapon}
          onSelectPackage={(packageId) =>
            onChange({ ...picks, equipmentPackageId: packageId, equipmentLinePicks: {} })
          }
        />
      ) : null}
      {mode === 'start' && equipmentLines.length === 0 && equipmentPackages.length > 0 ? (
        <Field label="Стартовое снаряжение">
          <Stack gap={8}>
            {equipmentPackages.map((pack) => {
              const on = picks.equipmentPackageId === pack.id
              return (
                <button
                  key={pack.id}
                  type="button"
                  className={`sheet-chip${on ? ' is-on' : ''}`}
                  style={{ display: 'block', width: '100%', textAlign: 'left' }}
                  onClick={() => onChange({ ...picks, equipmentPackageId: pack.id })}
                >
                  <strong>{pack.labelRu}</strong>
                  <div style={{ opacity: 0.85, fontWeight: 400 }}>{pack.summary}</div>
                </button>
              )
            })}
          </Stack>
        </Field>
      ) : null}
    </Stack>
  )
}

function FeatureChoiceStepBody({
  step,
  skills,
  tools,
  featurePicks,
  expertiseKeys,
  onFeaturePicksChange,
  onToast,
  edition = '2014',
}: {
  step: Extract<GuidedWizardStep, { kind: 'feature_choice' }>
  skills: SkillExpertiseState
  tools: string[]
  featurePicks: FeaturePicksState
  expertiseKeys: Array<{ classEntryId: string; featureId: string }>
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  onToast?: (message: string) => void
  edition?: RulesEdition
}) {
  const choice = step.choice
  const [pendingReplicate, setPendingReplicate] = useState(false)
  const [pendingReplicateSlug, setPendingReplicateSlug] = useState('')
  const maxPicks = resolveChoiceMaxPicks(choice, step.classLevel)
  const multi = maxPicks > 1 || Boolean(choice.max_picks_by_level)
  const selectedList = multi
    ? getFeaturePickList(featurePicks, step.classEntryId, step.featureId)
    : []
  const selected = multi
    ? null
    : getFeaturePick(featurePicks, step.classEntryId, step.featureId)
  const replicateChoices = useMemo(
    () => replicateItemsAtLevel(step.classLevel),
    [step.classLevel],
  )
  const replicateKnown = selectedList.filter((id) =>
    id.startsWith(`${REPLICATE_MAGIC_ITEM_ID}:`),
  )

  const options = useMemo(() => {
    if (isExpertiseChoice(choice)) {
      const excluded = collectExpertiseOptionIdsFromPicks({
        featurePicks,
        expertiseKeys,
        except: { classEntryId: step.classEntryId, featureId: step.featureId },
      })
      const allowed = choice.options?.length ? new Set(choice.options) : null
      return listExpertiseOptions({
        skills,
        tools,
        allowTools: choice.options_from !== 'expertise_skills',
        excludeOptionIds: excluded,
      })
        .filter((row) => !allowed || allowed.has(row.id))
        .map((row) => ({
          id: row.id,
          label: row.kind === 'tool' ? row.labelRu : skillLabel(row.id),
        }))
    }
    const takenStyles = fightingStylesTakenElsewhere(featurePicks, {
      classEntryId: step.classEntryId,
      featureId: step.featureId,
    })
    const selectedIds = multi
      ? getFeaturePickList(featurePicks, step.classEntryId, step.featureId)
      : selected
        ? [selected]
        : []
    const ids = filterTceCatalogOptions({
      options: (
        choice.options_from === 'artificer_infusions'
          ? infusionOptionIdsAtLevel(step.classLevel)
          : choiceOptionsAtLevel(choice, step.classLevel, edition)
      ).filter((id) => !takenStyles.has(id)),
      optionsFrom: choice.options_from,
      // Guided create: 2024 Battle Master already excludes Tasha-only three.
      tceAllowed: edition === '2024' && choice.options_from === 'battle_master_maneuvers' ? true : null,
      selectedIds,
    })
    const tceStyles = Boolean(choice.options_from?.includes('fighting_styles'))
    return ids.map((id) => {
      const base = choiceOptionLabel(id, choice)
      const label =
        tceStyles && isTceFightingStyle(id) ? `${base} · ${TCE_OPTIONAL_BADGE_RU}` : base
      return { id, label }
    })
  }, [
    choice,
    skills,
    tools,
    featurePicks,
    expertiseKeys,
    step.classEntryId,
    step.featureId,
    step.classLevel,
    multi,
    selected,
    edition,
  ])

  const selectedDef = fightingStyleById(selected)

  return (
    <Stack gap={14}>
      <Text tone="muted">
        {step.featureNameRu} · {step.className} {step.classLevel}
        {multi ? ` · выбери ${maxPicks}` : ''}
      </Text>
      {isExpertiseChoice(choice) ? (
        <Text tone="muted">
          Только из того, чем уже владеешь (класс, раса, архетип…). Воровские инструменты — если они
          есть на листе.
        </Text>
      ) : null}
      {selectedDef ? <Text tone="muted">{selectedDef.summaryRu}</Text> : null}
      {pendingReplicate ? (
        <Stack gap={10}>
          <Text>
            Копия магического предмета — выбери предмет (таблицы до {step.classLevel}{' '}
            ур.):
          </Text>
          <select
            className="play-select"
            value={pendingReplicateSlug}
            onChange={(e) => setPendingReplicateSlug(e.target.value)}
          >
            <option value="">— выбрать —</option>
            {replicateChoices.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.nameRu}
                {item.sourceBookRu ? ` · ${item.sourceBookRu}` : ''}
                {item.minLevel > 2 ? ` · с ${item.minLevel} ур.` : ''}
                {item.attune ? ' · настройка' : ''}
              </option>
            ))}
          </select>
          {pendingReplicateSlug ? (
            <Text tone="muted">
              {replicateItemBySlug(pendingReplicateSlug)?.abilityRu}
            </Text>
          ) : null}
          <div className="chip-row">
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                const slug = pendingReplicateSlug.trim()
                if (!slug || !replicateItemBySlug(slug)) return
                if (
                  replicateSlugAlreadyKnown(featurePicks, step.classEntryId, slug)
                ) {
                  onToast?.('Этот предмет уже изучен — добавляется ещё одна копия')
                }
                onFeaturePicksChange(
                  learnReplicateMagicItem(
                    featurePicks,
                    step.classEntryId,
                    step.featureId,
                    slug,
                    maxPicks,
                  ),
                )
                setPendingReplicate(false)
                setPendingReplicateSlug('')
              }}
            >
              Выучить копию
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setPendingReplicate(false)
                setPendingReplicateSlug('')
              }}
            >
              Отмена
            </Button>
          </div>
        </Stack>
      ) : null}
      <div className="chip-row" role="group" aria-label={choice.label_ru}>
        {options.map((option) => {
          const replicateLearn = isReplicateLearnOption(option.id)
          const active = multi
            ? replicateLearn
              ? replicateKnown.length > 0
              : selectedList.includes(option.id)
            : selected === option.id
          const fightingStyleKit =
            isV2Enabled() && Boolean(choice.options_from?.includes('fighting_styles'))
          if (fightingStyleKit) {
            return (
              <ToggleChip
                key={option.id}
                main={option.label}
                checked={active}
                disabled={pendingReplicate}
                onChange={() => {
                  onFeaturePicksChange(
                    setFeaturePick(featurePicks, step.classEntryId, step.featureId, option.id),
                  )
                }}
              />
            )
          }
          return (
            <Button
              key={option.id}
              type="button"
              variant={active ? 'primary' : 'ghost'}
              disabled={pendingReplicate}
              onClick={() => {
                if (replicateLearn && multi) {
                  if (selectedList.length >= maxPicks) return
                  setPendingReplicate(true)
                  setPendingReplicateSlug('')
                  return
                }
                if (multi) {
                  onFeaturePicksChange(
                    toggleFeaturePickInList(
                      featurePicks,
                      step.classEntryId,
                      step.featureId,
                      option.id,
                      maxPicks,
                    ),
                  )
                  return
                }
                onFeaturePicksChange(
                  setFeaturePick(featurePicks, step.classEntryId, step.featureId, option.id),
                )
              }}
            >
              {active && multi
                ? replicateLearn
                  ? `✓ ${option.label} ×${replicateKnown.length}`
                  : `✓ ${option.label}`
                : replicateLearn
                  ? `${option.label}…`
                  : option.label}
            </Button>
          )
        })}
        {replicateKnown.map((id) => (
          <Button
            key={id}
            type="button"
            variant="ghost"
            onClick={() =>
              onFeaturePicksChange(
                unlearnInfusionPick(
                  featurePicks,
                  step.classEntryId,
                  step.featureId,
                  id,
                ),
              )
            }
          >
            ✕ {choiceOptionLabel(id, choice)}
          </Button>
        ))}
      </div>
      {options.length === 0 ? (
        <Text tone="muted">Пока нет доступных вариантов — сначала возьми владения.</Text>
      ) : null}
      {multi ? (
        <Text tone="muted">
          Выбрано: {selectedList.length}/{maxPicks}
          {selectedList.length
            ? ` · ${selectedList.map((id) => choiceOptionLabel(id, choice)).join(', ')}`
            : ''}
        </Text>
      ) : null}
    </Stack>
  )
}

function SpellbookPicksStepBody({
  picksNeeded,
  classLevel,
  edition,
  selected,
  onChange,
  maxSpellLevel,
  blockedCatalogIds,
  hasBook,
  classListSlugs,
  subclassSlug,
  savantSchool,
  allowedSources = null,
}: {
  picksNeeded: number
  classLevel: number
  edition: RulesEdition
  selected: CatalogEntry[]
  onChange: (next: CatalogEntry[]) => void
  maxSpellLevel: number
  blockedCatalogIds: string[]
  hasBook: boolean
  classListSlugs: string[]
  subclassSlug?: string | null
  /** Set for 2024 Savant picks: string = school filter, null = no school grant. */
  savantSchool?: string | null
  allowedSources?: string[] | null
}) {
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState<CatalogEntry[]>([])
  const [loading, setLoading] = useState(false)
  const blocked = useMemo(() => new Set(blockedCatalogIds), [blockedCatalogIds])
  const selectedIds = useMemo(() => new Set(selected.map((row) => row.id)), [selected])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    listCatalogEntries({ kind: 'spell', edition })
      .then((rows) => {
        if (!cancelled) setEntries(rows)
      })
      .catch(() => {
        if (!cancelled) setEntries([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [edition])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const slugs = classListSlugs.map((s) => s.toLowerCase()).filter(Boolean)
    return entries
      .filter((entry) => {
        if (blocked.has(entry.id) || selectedIds.has(entry.id)) return false
        if (!spellCatalogEntryAllowed(entry, allowedSources, selectedIds)) return false
        const parsed = parseSpellCatalogData(entry.data ?? {})
        if (parsed.level < 1 || parsed.level > maxSpellLevel) return false
        if (savantSchool && !schoolMatchesSavant(parsed.school, savantSchool)) return false
        if (
          slugs.length > 0 &&
          !slugs.some((slug) =>
            spellAvailableOnClassList({
              classes: parsed.classes,
              subclasses: parsed.subclasses,
              classSlug: slug,
              subclassSlug,
            }) ||
            pack04ExtraClassList({
              catalogClasses: parsed.classes,
              spellSlug: entry.slug,
              shelfSlug: slug,
              subclassSlug,
            }),
          )
        ) {
          return false
        }
        if (!q) return true
        return (
          entry.name_ru.toLowerCase().includes(q) ||
          (entry.name_en ?? '').toLowerCase().includes(q) ||
          entry.slug.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        const la = parseSpellCatalogData(a.data ?? {}).level
        const lb = parseSpellCatalogData(b.data ?? {}).level
        if (la !== lb) return lb - la // highest available circle first (show 3/6 on create-at-N shots)
        return a.name_ru.localeCompare(b.name_ru, 'ru')
      })
      .slice(0, 60)
  }, [
    entries,
    query,
    maxSpellLevel,
    blocked,
    selectedIds,
    classListSlugs,
    subclassSlug,
    savantSchool,
    allowedSources,
  ])

  function toggle(entry: CatalogEntry) {
    if (selectedIds.has(entry.id)) {
      onChange(selected.filter((row) => row.id !== entry.id))
      return
    }
    if (selected.length >= picksNeeded) return
    onChange([...selected, entry])
  }

  return (
    <Stack gap={12}>
      <Text>
        {savantSchool === null
          ? 'У подкласса нет школьного знатока — выбирать нечего.'
          : savantSchool
            ? `Знаток школы: ${picksNeeded} закл. школы бесплатно в книгу (ур. ≤ ${maxSpellLevel}).`
            : classLevel <= 1
              ? `Стартовая книга: выбери ${picksNeeded} заклинания 1 ур. бесплатно.`
              : `Повышение уровня: +${picksNeeded} бесплатно в книгу (ур. ≤ ${maxSpellLevel}).`}
      </Text>
      {!hasBook ? (
        <Text tone="danger">
          Нет активной книги заклинаний — внести нельзя. «Позже» или возьми книгу в инвентаре.
        </Text>
      ) : null}
      <Text tone="muted">
        Выбрано: {selected.length}/{picksNeeded}
        {selected.length
          ? ` · ${selected.map((row) => row.name_ru).join(', ')}`
          : ''}
      </Text>
      {selected.length > 0 ? (
        <div className="chip-row">
          {selected.map((row) => (
            <button
              key={row.id}
              type="button"
              className="sheet-chip is-on"
              onClick={() => toggle(row)}
            >
              {row.name_ru} ×
            </button>
          ))}
        </div>
      ) : null}
      <Field label="Поиск по списку волшебника">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Название заклинания"
          disabled={!hasBook || selected.length >= picksNeeded}
        />
      </Field>
      {loading ? <Text tone="muted">Загрузка…</Text> : null}
      {!loading && hasBook ? (
        <ul className="prepare-list">
          {filtered.map((entry) => {
            const parsed = parseSpellCatalogData(entry.data ?? {})
            const full = selected.length >= picksNeeded
            return (
              <li key={entry.id} className="prepare-row">
                <span>
                  {entry.name_ru}
                  <span className="prepare-meta">
                    {' '}
                    · {levelLabel(parsed.level)}
                    {parsed.ritual ? ' · ритуал' : ''}
                  </span>
                </span>
                <button
                  type="button"
                  className="sheet-chip is-on"
                  disabled={full}
                  onClick={() => toggle(entry)}
                >
                  В книгу
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
      {!loading && hasBook && filtered.length === 0 ? (
        <Text tone="muted">Нет подходящих заклинаний по фильтру.</Text>
      ) : null}
    </Stack>
  )
}

export function GuidedWizardDialog({
  open,
  session,
  edition,
  abilities,
  skills,
  tools,
  featurePicks,
  expertiseKeys,
  backgroundName = '',
  blockedSkillKeys = [],
  blockedToolNames = [],
  onFeaturePicksChange,
  onConfirmClassGrant,
  onConfirmAsi,
  featContext,
  allowFeat = true,
  allowedSources = null,
  allowUa = false,
  knownLanguages = [],
  knownTools: knownToolsProp,
  takenFightingStyles = [],
  knownSpellSlugs = [],
  pactBoon = null,
  ownedInvocationIds = [],
  onConfirmFeat,
  onSelectBackground,
  onAdvance,
  onSkipStep,
  onClose,
  onToast,
  onPickSubclass,
  onSubclassStepAdvance,
  subclassParentCatalogIdByEntryId,
  selectedSubclassNameByEntryId,
  spellbookPicksContext = null,
  onConfirmSpellbookPicks,
  classOptions2024,
  onClassOptions2024Change,
  knownForms,
  onKnownFormsChange,
  knownSpells = [],
}: GuidedWizardDialogProps) {
  const step = session?.steps[session.index] ?? null
  const total = session?.steps.length ?? 0
  const index = session?.index ?? 0

  const lobbyStartForCatalog = useMemo(
    () =>
      allowedSources
        ? normalizeStartRules({ allowed_sources: allowedSources })
        : null,
    [allowedSources],
  )
  const subclassCatalogFilter = useMemo(
    () =>
      lobbyStartForCatalog
        ? (entry: CatalogEntry) =>
            catalogEntryAllowedByStartRules(entry, lobbyStartForCatalog, 'subclass')
        : undefined,
    [lobbyStartForCatalog],
  )

  const [grantPicks, setGrantPicks] = useState<ClassGrantPicks>({
    skills: [],
    tools: [],
    equipmentPackageId: null,
    equipmentLinePicks: {},
  })
  const [asiModeId, setAsiModeId] = useState<ClassAsiModeId>('plus2')
  const [asiUiMode, setAsiUiMode] = useState<'scores' | 'feat'>('scores')
  const [asiKeys, setAsiKeys] = useState<AbilityKey[]>([])
  const [asiError, setAsiError] = useState<string | null>(null)
  const [featOpen, setFeatOpen] = useState(false)
  const [backgroundDraftName, setBackgroundDraftName] = useState('')
  const [spellbookDraft, setSpellbookDraft] = useState<CatalogEntry[]>([])

  useEffect(() => {
    if (!open || !step) return
    if (step.kind === 'class_grant') {
      const def = session?.grant?.def ?? null
      const lines = def && step.mode === 'start' ? equipmentLinesFor(def) : []
      const initialLines: Record<string, ClassEquipmentLinePick> = {}
      for (const line of lines) {
        if (line.options.length === 1) {
          initialLines[line.id] = { optionId: line.options[0]!.id }
        }
      }
      setGrantPicks({
        skills: [],
        tools: [],
        equipmentPackageId: lines.length > 0 ? PHB_LINES_PACKAGE_ID : null,
        equipmentLinePicks: initialLines,
      })
    }
    if (step.kind === 'asi') {
      setAsiModeId('plus2')
      setAsiUiMode('scores')
      setAsiKeys([])
      setAsiError(null)
      setFeatOpen(false)
    }
    if (step.kind === 'feat') {
      setFeatOpen(false)
    }
    if (step.kind === 'background') {
      setBackgroundDraftName(backgroundName)
    }
    if (step.kind === 'spellbook_picks') {
      setSpellbookDraft([])
    }
  }, [open, step?.id, step?.kind, backgroundName])

  const grantDef = session?.grant?.def ?? null
  const grantReady = useMemo(() => {
    if (!step || step.kind !== 'class_grant' || !grantDef) return false
    const pkg = packageForMode(grantDef, step.mode)
    const skillNeed = pkg.skillChoices?.count ?? 0
    const toolNeed = pkg.toolChoices?.count ?? 0
    const lines = step.mode === 'start' ? equipmentLinesFor(grantDef) : []
    const equipmentPackages = step.mode === 'start' ? equipmentPackagesFor(grantDef) : []
    const equipmentOk =
      step.mode !== 'start' ||
      (lines.length === 0 && equipmentPackages.length === 0) ||
      (grantPicks.equipmentPackageId === PHB_LINES_PACKAGE_ID
        ? !validateEquipmentLinePicks({
            lines,
            picks: grantPicks.equipmentLinePicks ?? {},
          })
        : Boolean(grantPicks.equipmentPackageId))
    return (
      grantPicks.skills.length === skillNeed &&
      grantPicks.tools.length === toolNeed &&
      equipmentOk
    )
  }, [step, grantDef, grantPicks])

  const featureChoiceReady = useMemo(() => {
    if (!step || step.kind !== 'feature_choice') return false
    const maxPicks = resolveChoiceMaxPicks(step.choice, step.classLevel)
    const multi = maxPicks > 1 || Boolean(step.choice.max_picks_by_level)
    if (multi) {
      return (
        getFeaturePickList(featurePicks, step.classEntryId, step.featureId).length >= maxPicks
      )
    }
    return Boolean(getFeaturePick(featurePicks, step.classEntryId, step.featureId))
  }, [step, featurePicks])

  const asiPickCount =
    CLASS_ASI_MODE_OPTIONS.find((row) => row.id === asiModeId)?.amounts.length ?? 1
  const asiReady =
    step?.kind === 'asi' &&
    (asiUiMode === 'feat' ||
      (asiKeys.length === asiPickCount &&
        classAsiPicksValid({ modeId: asiModeId, keys: asiKeys, abilities })))

  const backgroundReady = Boolean(backgroundName.trim())
  const subclassSelectedName =
    step?.kind === 'subclass'
      ? selectedSubclassNameByEntryId?.[step.classEntryId]?.trim() || ''
      : ''
  const subclassReady = Boolean(subclassSelectedName)
  const subclassParentId =
    step?.kind === 'subclass'
      ? subclassParentCatalogIdByEntryId?.[step.classEntryId] ?? null
      : null

  const spellbookPicksNeeded =
    step?.kind === 'spellbook_picks'
      ? step.savant && !spellbookPicksContext?.savantSchool
        ? 0
        : step.picksNeeded
      : 0
  const spellbookReady =
    step?.kind === 'spellbook_picks' &&
    (spellbookPicksNeeded === 0 ||
      (Boolean(spellbookPicksContext?.hasBook) &&
        spellbookDraft.length === spellbookPicksNeeded))

  const pactTomeReady =
    step?.kind === 'pact_tome_cantrips' &&
    isPactTomeCantripsComplete(featurePicks, step.classEntryId)

  const clericCantripReady =
    step?.kind === 'cleric_cantrip_gain' &&
    isClericCantripGainComplete(featurePicks, step.classEntryId, step.gainLevel)

  const blessedWarriorReady =
    step?.kind === 'blessed_warrior_cantrips' &&
    blessedWarriorCantripsComplete(featurePicks, step.classEntryId)

  const sorcererLevelUpReady =
    step?.kind === 'sorcerer_cantrip_gain' ||
    step?.kind === 'sorcerer_leveled_known' ||
    step?.kind === 'sorcerer_origin_spell_swap' ||
    step?.kind === 'sorcerer_spell_swap' ||
    step?.kind === 'sorcerous_versatility'
      ? sorcerer2014LevelUpStepReady(step, featurePicks)
      : false

  const druidCantripVersatilityReady =
    step?.kind === 'druid_cantrip_versatility'
      ? druidCantripVersatilityStepComplete(step, featurePicks)
      : false

  const warlockLevelUpReady =
    step?.kind === 'warlock_cantrip_gain' ||
    step?.kind === 'warlock_leveled_known' ||
    step?.kind === 'warlock_invocation_gain' ||
    step?.kind === 'warlock_spell_swap' ||
    step?.kind === 'warlock_invocation_swap' ||
    step?.kind === 'eldritch_versatility'
      ? warlock2014LevelUpStepReady(step, featurePicks)
      : false

  const wizardLevelUpReady =
    step?.kind === 'wizard_cantrip_gain'
      ? wizard2014LevelUpStepReady(step, featurePicks)
      : false

  const artificerLevelUpReady =
    step?.kind === 'artificer_cantrip_gain'
      ? artificer2014CantripStepReady(step, featurePicks)
      : false

  const metamagicLimit =
    step?.kind === 'metamagic_picks'
      ? metamagicKnownLimit2024(step.classLevel)
      : 0
  const metamagicCount =
    step?.kind === 'metamagic_picks' ? (classOptions2024?.metamagic.length ?? 0) : 0
  const metamagicReady =
    step?.kind === 'metamagic_picks' &&
    metamagicCount >= Math.min(step.picksNeeded, metamagicLimit)

  const invocationLimit =
    step?.kind === 'invocation_picks' ? warlockInvocationLimit2024(step.classLevel) : 0
  const invocationCount =
    step?.kind === 'invocation_picks' ? (classOptions2024?.eldritch_invocations.length ?? 0) : 0
  const invocationReady =
    step?.kind === 'invocation_picks' &&
    invocationCount >= Math.min(step.picksNeeded, invocationLimit)

  const replicatePlansLimit =
    step?.kind === 'replicate_plans' ? replicateLimits2024(step.classLevel).plansKnown : 0
  const replicatePlansCount =
    step?.kind === 'replicate_plans' ? (classOptions2024?.replicate_plans.length ?? 0) : 0
  const replicatePlansReady =
    step?.kind === 'replicate_plans' && replicatePlansCount >= replicatePlansLimit

  const spellStoringReady =
    step?.kind === 'spell_storing_spell' &&
    Boolean(String(classOptions2024?.spell_storing_spell || '').trim())

  const knownFormsCount =
    step?.kind === 'known_forms' ? (knownForms ?? []).filter(isCountedKnownForm2024).length : 0
  const knownFormsReady = step?.kind === 'known_forms' && knownFormsCount >= step.budget

  const loreDiscoveriesCount =
    step?.kind === 'lore_discoveries'
      ? getFeaturePickList(
          featurePicks,
          step.classEntryId,
          LORE_DISCOVERIES_FEATURE_ID_2024,
        ).length
      : 0
  const loreDiscoveriesReady =
    step?.kind === 'lore_discoveries' && loreDiscoveriesCount >= LORE_MAGICAL_DISCOVERIES_PICKS_2024

  const primaryDisabled =
    step?.kind === 'class_grant'
      ? !grantReady
      : step?.kind === 'feature_choice'
        ? !featureChoiceReady
        : step?.kind === 'asi'
          ? asiUiMode === 'scores' && !asiReady
          : step?.kind === 'background'
            ? !backgroundReady
            : step?.kind === 'subclass'
              ? !subclassReady
              : step?.kind === 'spellbook_picks'
                ? !spellbookReady
                : step?.kind === 'pact_tome_cantrips'
                  ? !pactTomeReady
                  : step?.kind === 'cleric_cantrip_gain'
                    ? !clericCantripReady
                    : step?.kind === 'blessed_warrior_cantrips'
                      ? !blessedWarriorReady
                      : step?.kind === 'sorcerer_cantrip_gain' ||
                          step?.kind === 'sorcerer_leveled_known' ||
                          step?.kind === 'sorcerer_origin_spell_swap' ||
                          step?.kind === 'sorcerer_spell_swap' ||
                          step?.kind === 'sorcerous_versatility'
                        ? !sorcererLevelUpReady
                        : step?.kind === 'druid_cantrip_versatility'
                          ? !druidCantripVersatilityReady
                        : step?.kind === 'warlock_cantrip_gain' ||
                              step?.kind === 'warlock_leveled_known' ||
                              step?.kind === 'warlock_invocation_gain' ||
                              step?.kind === 'warlock_spell_swap' ||
                              step?.kind === 'warlock_invocation_swap' ||
                              step?.kind === 'eldritch_versatility'
                          ? !warlockLevelUpReady
                          : step?.kind === 'wizard_cantrip_gain'
                            ? !wizardLevelUpReady
                            : step?.kind === 'artificer_cantrip_gain'
                              ? !artificerLevelUpReady
                            : step?.kind === 'metamagic_picks'
                    ? !metamagicReady
                    : step?.kind === 'invocation_picks'
                      ? !invocationReady
                      : step?.kind === 'replicate_plans'
                        ? !replicatePlansReady
                        : step?.kind === 'spell_storing_spell'
                          ? !spellStoringReady
                          : step?.kind === 'known_forms'
                            ? !knownFormsReady
                            : step?.kind === 'lore_discoveries'
                              ? !loreDiscoveriesReady
                              : false

  const title = !step
    ? 'Настройка персонажа'
    : step.kind === 'class_grant'
      ? `${grantDef?.labelRu ?? step.className}: настройка класса`
      : step.kind === 'asi'
        ? `Увеличение характеристик · ${step.className} ${step.classLevel}`
        : step.kind === 'subclass'
          ? `${step.featureNameRu} · ${step.className}`
          : step.kind === 'background'
            ? 'Предыстория'
            : step.kind === 'feat'
              ? 'Черта'
              : step.kind === 'spellbook_picks'
                ? `Книга заклинаний · ${step.className} ${step.classLevel}`
                : step.kind === 'pact_tome_cantrips'
                  ? `Заговоры договора · ${step.className}`
                  : step.kind === 'cleric_cantrip_gain'
                    ? `Новый заговор · ${step.className} ${step.gainLevel} ур.`
                    : step.kind === 'metamagic_picks'
                    ? `Метамагия · ${step.className} ${step.classLevel}`
                    : step.kind === 'invocation_picks'
                      ? `Воззвания · ${step.className} ${step.classLevel}`
                      : step.kind === 'replicate_plans'
                        ? `${PLANS_KNOWN_COLUMN_RU} · ${step.className} ${step.classLevel}`
                        : step.kind === 'spell_storing_spell'
                          ? `${SPELL_STORING_ITEM_NAME_RU} · ${step.className}`
                          : step.kind === 'lore_discoveries'
                            ? `Доп. магические тайны · ${step.className} ${step.classLevel}`
                            : step.kind === 'known_forms'
                              ? `Известные облики · ${step.className} ${step.classLevel}`
                              : step.kind === 'feature_choice'
                                ? `${step.choice.label_ru} · ${step.className}`
                                : 'Настройка персонажа'

  const choosingFeat =
    (step?.kind === 'asi' && asiUiMode === 'feat') || step?.kind === 'feat'

  const primaryLabel = choosingFeat
    ? 'Выбрать черту'
    : step?.kind === 'subclass'
      ? index >= total - 1
        ? 'Готово'
        : 'Далее'
      : index >= total - 1
        ? 'Готово'
        : 'Далее'

  const canSkip = step?.kind !== 'class_grant'

  function goNext() {
    if (!session || !step) return

    if (step.kind === 'class_grant') {
      if (!grantReady) return
      // Parent applies grant (+ optional jump to starting level) and replaces the wizard queue.
      onConfirmClassGrant(grantPicks)
      return
    }

    if (step.kind === 'feature_choice') {
      if (!featureChoiceReady) return
      onToast?.(`${step.choice.label_ru}: готово`)
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'asi') {
      if (asiUiMode === 'feat') {
        if (!allowFeat) {
          setAsiUiMode('scores')
          return
        }
        setFeatOpen(true)
        return
      }
      const check = validateClassAsiPicks({
        modeId: asiModeId,
        keys: asiKeys,
        abilities,
      })
      if (!check.ok) {
        setAsiError(check.reason)
        return
      }
      onConfirmAsi({
        classEntryId: step.classEntryId,
        featureId: step.featureId,
        atClassLevel: step.classLevel,
        resolution: { kind: 'scores', modeId: asiModeId, keys: [...asiKeys] },
        bonuses: check.bonuses,
      })
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'subclass') {
      if (!subclassReady) return
      if (onSubclassStepAdvance && !onSubclassStepAdvance(step.classEntryId)) {
        onToast?.('Архетип ещё не записан — выбери его из списка ещё раз')
        return
      }
      onToast?.(`Архетип «${subclassSelectedName}» выбран`)
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'background') {
      if (!backgroundReady) return
      onToast?.(
        backgroundName.trim()
          ? `Предыстория «${backgroundName.trim()}» записана. Дальше — класс.`
          : 'Предыстория выбрана. Дальше — класс.',
      )
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'feat') {
      setFeatOpen(true)
      return
    }

    if (step.kind === 'spellbook_picks') {
      if (spellbookPicksNeeded === 0) {
        onAdvance(index + 1)
        return
      }
      if (!spellbookPicksContext?.hasBook) {
        onToast?.('Нужна книга заклинаний в инвентаре — иначе нельзя внести бесплатные')
        return
      }
      if (spellbookDraft.length !== spellbookPicksNeeded) {
        onToast?.(`Выбери ${spellbookPicksNeeded} заклинания в книгу`)
        return
      }
      onConfirmSpellbookPicks?.(spellbookDraft)
      onToast?.(
        `В книгу (бесплатно): ${spellbookDraft.map((row) => row.name_ru).join(', ')}`,
      )
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'pact_tome_cantrips') {
      if (!pactTomeReady) {
        onToast?.(`Выбери ${PACT_TOME_CANTRIPS_LIMIT} заговора договора`)
        return
      }
      onToast?.('Заговоры договора: готово')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'cleric_cantrip_gain') {
      if (!clericCantripReady) {
        onToast?.('Выбери заговор жреца')
        return
      }
      onToast?.('Заговор записан на лист')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'blessed_warrior_cantrips') {
      if (!blessedWarriorReady) {
        onToast?.('Выбери два заговора жреца для Благословенного воина')
        return
      }
      onToast?.('Заговоры Благословенного воина: готово')
      onAdvance(index + 1)
      return
    }

    if (
      step.kind === 'sorcerer_cantrip_gain' ||
      step.kind === 'sorcerer_leveled_known' ||
      step.kind === 'sorcerer_origin_spell_swap' ||
      step.kind === 'sorcerer_spell_swap' ||
      step.kind === 'sorcerous_versatility'
    ) {
      if (!sorcererLevelUpReady) {
        onToast?.('Заверши выбор для чародея')
        return
      }
      onToast?.('Чародей: заклинания обновлены')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'wizard_cantrip_gain') {
      if (!wizardLevelUpReady) {
        onToast?.('Выбери заговор волшебника')
        return
      }
      onToast?.('Волшебник: заговор записан')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'artificer_cantrip_gain') {
      if (!artificerLevelUpReady) {
        onToast?.('Выбери заговор изобретателя')
        return
      }
      onToast?.('Изобретатель: заговор записан')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'druid_cantrip_versatility') {
      if (!druidCantripVersatilityReady) {
        onToast?.('Зафиксируй замену заговора или нажми «Пропустить замену»')
        return
      }
      onToast?.('Друид: заговор обновлён')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'metamagic_picks') {
      if (!metamagicReady) {
        onToast?.(`Выбери ещё ${Math.max(0, step.picksNeeded - metamagicCount)} вариант(а) метамагии`)
        return
      }
      onToast?.('Метамагия: готово')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'invocation_picks') {
      if (!invocationReady) {
        onToast?.(`Выбери ещё ${Math.max(0, step.picksNeeded - invocationCount)} воззвание(й)`)
        return
      }
      onToast?.('Воззвания: готово')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'replicate_plans') {
      if (!replicatePlansReady) {
        onToast?.(
          `Выбери схемы: ${replicatePlansCount}/${replicatePlansLimit}`,
        )
        return
      }
      onToast?.(`${PLANS_KNOWN_COLUMN_RU}: готово`)
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'spell_storing_spell') {
      if (!spellStoringReady) {
        onToast?.(`Выбери заклинание для «${SPELL_STORING_ITEM_NAME_RU}»`)
        return
      }
      onToast?.(`${SPELL_STORING_ITEM_NAME_RU}: готово`)
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'lore_discoveries') {
      if (!loreDiscoveriesReady) {
        onToast?.(
          `Выбери ещё ${Math.max(0, LORE_MAGICAL_DISCOVERIES_PICKS_2024 - loreDiscoveriesCount)} тайн(ы)`,
        )
        return
      }
      onToast?.('Доп. магические тайны: готово')
      onAdvance(index + 1)
      return
    }

    if (step.kind === 'known_forms') {
      if (!knownFormsReady) {
        onToast?.(`Выбери ещё ${Math.max(0, step.budget - knownFormsCount)} известных обликов`)
        return
      }
      onToast?.('Известные облики: готово')
      onAdvance(index + 1)
    }
  }

  function confirmAsiFeat(result: FeatSetupResult) {
    if (!step || step.kind !== 'asi') return
    const grantId = newFeatGrantId()
    const featGrant: AppliedFeatGrant = {
      id: grantId,
      featCatalogId: result.entry.id,
      slug: result.entry.slug,
      nameRu: result.entry.name_ru,
      source: {
        kind: 'asi',
        classEntryId: step.classEntryId,
        featureId: step.featureId,
        atClassLevel: step.classLevel,
      },
      applied: result.applied,
      picks: result.picks,
    }
    onConfirmAsi(
      {
        classEntryId: step.classEntryId,
        featureId: step.featureId,
        atClassLevel: step.classLevel,
        resolution: {
          kind: 'feat',
          featCatalogId: result.entry.id,
          featSlug: result.entry.slug,
          featGrantId: grantId,
        },
        bonuses: {},
      },
      featGrant,
    )
    setFeatOpen(false)
    onAdvance(index + 1)
  }

  function confirmListedFeat(result: FeatSetupResult) {
    onConfirmFeat?.(result)
    setFeatOpen(false)
    onToast?.(`Черта «${result.entry.name_ru}»`)
    onAdvance(index + 1)
  }

  if (!session || !step) return null

  const feat = featContext ?? { armor: {}, hasSpellcasting: false }
  const featTitle =
    step?.kind === 'asi'
      ? `Черта · ${step.className} ${step.classLevel}`
      : 'Черта'

  return (
    <>
    <Dialog
      open={open && !featOpen}
      title={title}
      primaryLabel={primaryLabel}
      secondaryLabel={canSkip ? 'Позже' : 'Отмена'}
      size="wide"
      primaryDisabled={primaryDisabled}
      onPrimary={goNext}
      onSecondary={canSkip ? onSkipStep : onClose}
    >
      <Stack gap={14}>
        <Text tone="muted">
          Шаг {index + 1} из {total}
        </Text>
        {step.kind === 'class_grant' && grantDef ? (
          <ClassGrantStepBody
            def={grantDef}
            mode={step.mode}
            picks={grantPicks}
            onChange={setGrantPicks}
            blockedSkillKeys={blockedSkillKeys}
            blockedToolNames={blockedToolNames}
          />
        ) : null}
        {step.kind === 'feature_choice' ? (
          <FeatureChoiceStepBody
            step={step}
            skills={skills}
            tools={tools}
            featurePicks={featurePicks}
            expertiseKeys={expertiseKeys}
            onFeaturePicksChange={onFeaturePicksChange}
            onToast={onToast}
            edition={edition}
          />
        ) : null}
        {step.kind === 'asi' ? (
          <AsiChoiceBody
            uiMode={asiUiMode}
            modeId={asiModeId}
            keys={asiKeys}
            abilities={abilities}
            onModeId={(mode) => {
              setAsiUiMode('scores')
              setAsiModeId(mode)
              setAsiKeys([])
              setAsiError(null)
            }}
            onChooseFeat={() => {
              if (!allowFeat) return
              setAsiUiMode('feat')
              setAsiKeys([])
              setAsiError(null)
            }}
            allowFeat={allowFeat}
            onToggleKey={(key) => {
              setAsiError(null)
              setAsiKeys((prev) => {
                if (prev.includes(key)) return prev.filter((item) => item !== key)
                const limit =
                  CLASS_ASI_MODE_OPTIONS.find((row) => row.id === asiModeId)?.amounts.length ?? 1
                return [...prev, key].slice(-limit)
              })
            }}
            error={asiError}
          />
        ) : null}
        {step.kind === 'subclass' ? (
          <Stack gap={12}>
            <Text>{step.promptRu}</Text>
            {isV2Enabled() ? (
              <V2SubclassCardList
                edition={edition}
                parentId={subclassParentId}
                selectedName={subclassSelectedName}
                disabled={!subclassParentId}
                filterEntry={subclassCatalogFilter}
                onPick={(selected) => onPickSubclass?.(step.classEntryId, selected)}
              />
            ) : (
              <Field label="Архетип из справочника">
                <CatalogCombobox
                  id={`wizard-subclass-${step.classEntryId}`}
                  kind="subclass"
                  edition={edition}
                  parentId={subclassParentId}
                  disabled={!subclassParentId}
                  value={subclassSelectedName}
                  placeholder="Начни вводить: Клятва мести, Школа воплощения…"
                  commitOnSelect
                  optionLabel={subclassCatalogOptionLabel}
                  filterEntry={subclassCatalogFilter}
                  onChange={(_value, selected) => {
                    if (!selected) return
                    onPickSubclass?.(step.classEntryId, selected)
                  }}
                />
              </Field>
            )}
            {!subclassParentId ? (
              <Text tone="muted">Сначала зафиксируй класс из справочника — иначе архетипы не отфильтруются.</Text>
            ) : subclassSelectedName ? (
              <Text>
                Выбрано: <strong>{subclassSelectedName}</strong> — жми «Далее».
              </Text>
            ) : (
              <Text tone="muted">
                Выбор откроет настройки архетипа (если нужны). «Позже» — можно вернуться через
                развилки или сменить архетип отдельным действием.
              </Text>
            )}
          </Stack>
        ) : null}
        {step.kind === 'background' ? (
          <Stack gap={12}>
            <Text>{step.promptRu}</Text>
            <Field label="Предыстория из справочника">
              <CatalogCombobox
                id="wizard-background"
                kind="background"
                edition={edition}
                value={backgroundDraftName || backgroundName}
                placeholder="Начни вводить: преступник, мудрец…"
                filterEntry={(entry) => !entry.parent_id}
                onChange={(value, selected) => {
                  setBackgroundDraftName(value)
                  if (selected) onSelectBackground(selected)
                }}
              />
            </Field>
            {backgroundName.trim() ? (
              <Text>
                Выбрано: <strong>{backgroundName.trim()}</strong> — жми «Далее».
              </Text>
            ) : (
              <Text tone="muted">
                После выбора откроется настройка развилок (навыки, языки, снаряжение). «Позже» —
                можно взять предысторию на листе.
              </Text>
            )}
          </Stack>
        ) : null}
        {step.kind === 'feat' ? (
          <Stack gap={10}>
            <Text>{step.promptRu}</Text>
            {step.noteRu ? <Text tone="muted">{step.noteRu}</Text> : null}
            <Text tone="muted">«Выбрать черту» откроет каталог.</Text>
          </Stack>
        ) : null}
        {step.kind === 'spellbook_picks' ? (
          <SpellbookPicksStepBody
            picksNeeded={spellbookPicksNeeded}
            classLevel={step.classLevel}
            edition={edition}
            selected={spellbookDraft}
            onChange={setSpellbookDraft}
            maxSpellLevel={step.savant?.maxSpellLevel ?? spellbookPicksContext?.maxSpellLevel ?? 1}
            savantSchool={step.savant ? spellbookPicksContext?.savantSchool ?? null : undefined}
            blockedCatalogIds={spellbookPicksContext?.blockedCatalogIds ?? []}
            hasBook={Boolean(spellbookPicksContext?.hasBook)}
            classListSlugs={spellbookPicksContext?.classListSlugs ?? ['wizard']}
            subclassSlug={spellbookPicksContext?.subclassSlug ?? null}
            allowedSources={allowedSources}
          />
        ) : null}
        {step.kind === 'metamagic_picks' ? (
          <Stack gap={12}>
            <Text tone="muted">
              Выбери {step.picksNeeded} вариант(а) метамагии ({metamagicCount}/{metamagicLimit}).
            </Text>
            <div className="sheet-chip-row">
              {METAMAGIC_2024.map((row) => {
                const selected = classOptions2024?.metamagic.includes(row.id) ?? false
                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`sheet-chip${selected ? ' is-on' : ''}`}
                    title={displayDiceNotation(`${row.summaryRu} (−${row.cost})`)}
                    onClick={() => {
                      if (!classOptions2024 || !onClassOptions2024Change) return
                      const cur = new Set(classOptions2024.metamagic)
                      if (cur.has(row.id)) cur.delete(row.id)
                      else {
                        if (cur.size >= metamagicLimit) {
                          onToast?.(`Лимит метамагии: ${metamagicLimit}`)
                          return
                        }
                        cur.add(row.id)
                      }
                      onClassOptions2024Change({
                        ...classOptions2024,
                        metamagic: [...cur],
                      })
                    }}
                  >
                    {row.nameRu}
                  </button>
                )
              })}
            </div>
          </Stack>
        ) : null}
        {step.kind === 'replicate_plans' ? (
          <Stack gap={12}>
            <Text tone="muted">
              {PLANS_KNOWN_COLUMN_RU}: {replicatePlansCount}/{replicatePlansLimit} (нужно ещё{' '}
              {Math.max(0, replicatePlansLimit - replicatePlansCount)}).
            </Text>
            <div className="sheet-chip-row" data-testid="wizard-replicate-plans">
              {ARTIFICER_REPLICATE_PLANS_2024.filter((row) => row.minLevel <= step.classLevel).map(
                (row) => {
                  const selected = classOptions2024?.replicate_plans.includes(row.id) ?? false
                  return (
                    <button
                      key={row.id}
                      type="button"
                      className={`sheet-chip${selected ? ' is-on' : ''}`}
                      title={`${row.rarity} · с ${row.minLevel} ур.`}
                      onClick={() => {
                        if (!classOptions2024 || !onClassOptions2024Change) return
                        const cur = new Set(classOptions2024.replicate_plans)
                        if (cur.has(row.id)) cur.delete(row.id)
                        else {
                          if (cur.size >= replicatePlansLimit) {
                            onToast?.(`Лимит схем: ${replicatePlansLimit}`)
                            return
                          }
                          cur.add(row.id)
                        }
                        onClassOptions2024Change({
                          ...classOptions2024,
                          replicate_plans: [...cur],
                        })
                      }}
                    >
                      {row.nameRu}
                    </button>
                  )
                },
              )}
            </div>
          </Stack>
        ) : null}
        {step.kind === 'spell_storing_spell' ? (
          <Stack gap={12}>
            <Text tone="muted">
              Выбери заклинание артефактора 1–3 круга для «{SPELL_STORING_ITEM_NAME_RU}».
            </Text>
            <div className="sheet-chip-row" data-testid="wizard-spell-storing">
              {SPELL_STORING_OPTIONS_2024.map((row) => {
                const selected = classOptions2024?.spell_storing_spell === row.id
                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`sheet-chip${selected ? ' is-on' : ''}`}
                    onClick={() => {
                      if (!classOptions2024 || !onClassOptions2024Change) return
                      onClassOptions2024Change({
                        ...classOptions2024,
                        spell_storing_spell: row.id,
                      })
                    }}
                  >
                    {row.label}
                  </button>
                )
              })}
            </div>
          </Stack>
        ) : null}
        {step.kind === 'invocation_picks' ? (
          <Stack gap={12}>
            <Text tone="muted">
              Выбери {step.picksNeeded} воззвание(й) ({invocationCount}/{invocationLimit}).
            </Text>
            <div className="sheet-chip-row" data-testid="wizard-invocation-picks">
              {ELDRITCH_INVOCATIONS_2024.map((row) => {
                const known = classOptions2024?.eldritch_invocations ?? []
                const selected = known.includes(row.id)
                const reason = selected
                  ? null
                  : invocationUnavailableReason2024({
                      known,
                      addId: row.id,
                      warlockLevel: step.classLevel,
                    })
                const locked = !selected && reason != null
                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`sheet-chip${selected ? ' is-on' : ''}`}
                    disabled={locked}
                    aria-disabled={locked}
                    style={locked ? { opacity: 0.45 } : undefined}
                    title={displayDiceNotation(locked ? `${row.summaryRu} — ${reason}` : row.summaryRu)}
                    onClick={() => {
                      if (!classOptions2024 || !onClassOptions2024Change) return
                      const cur = new Set(classOptions2024.eldritch_invocations)
                      if (cur.has(row.id)) {
                        const dependents = invocationsDependingOn2024([...cur], row.id)
                        if (dependents.length > 0) {
                          onToast?.(`Сначала убери зависимые воззвания (${dependents.length})`)
                          return
                        }
                        cur.delete(row.id)
                      } else {
                        if (cur.size >= invocationLimit) {
                          onToast?.(`Лимит воззваний: ${invocationLimit}`)
                          return
                        }
                        cur.add(row.id)
                      }
                      onClassOptions2024Change({
                        ...classOptions2024,
                        eldritch_invocations: [...cur],
                      })
                    }}
                  >
                    {row.nameRu}
                    {row.minLevel > 1 ? ` ·${row.minLevel}+` : ''}
                  </button>
                )
              })}
            </div>
          </Stack>
        ) : null}
        {step.kind === 'lore_discoveries' ? (
          <Stack gap={12}>
            <Text tone="muted">
              Коллегия Знаний · {step.className} {step.classLevel}: выбери два заклинания Волшебника,
              Друида или Жреца ({loreDiscoveriesCount}/{LORE_MAGICAL_DISCOVERIES_PICKS_2024}).
            </Text>
            <LoreDiscoveriesPicker
              classEntryId={step.classEntryId}
              bardLevel={step.classLevel}
              featurePicks={featurePicks}
              onFeaturePicksChange={onFeaturePicksChange}
              onToast={onToast}
            />
          </Stack>
        ) : null}
        {step.kind === 'known_forms' ? (
          <Stack gap={12}>
            <Text tone="muted">
              Дикий облик · {step.className} {step.classLevel}: выбери известные облики
              ({knownFormsCount}/{step.budget}).
            </Text>
            <KnownFormsPicker
              druidLevel={step.classLevel}
              subclassSlug={step.subclassSlug}
              budget={step.budget}
              forms={knownForms ?? []}
              onChange={(forms) => onKnownFormsChange?.(forms)}
              onToast={onToast}
            />
          </Stack>
        ) : null}
        {step.kind === 'pact_tome_cantrips' ? (
          <Stack gap={12}>
            <Text tone="muted">
              Гримуар · {step.className} {step.classLevel} · выбери {PACT_TOME_CANTRIPS_LIMIT}
            </Text>
            <PactTomeCantripsPicker
              classEntryId={step.classEntryId}
              edition={edition}
              featurePicks={featurePicks}
              onFeaturePicksChange={onFeaturePicksChange}
              onToast={onToast}
            />
          </Stack>
        ) : null}
        {step.kind === 'cleric_cantrip_gain' ? (
          <ClericCantripGainPicker
            classEntryId={step.classEntryId}
            gainLevel={step.gainLevel}
            edition={edition}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
            knownSpells={knownSpells}
            onToast={onToast}
          />
        ) : null}
        {step.kind === 'blessed_warrior_cantrips' ? (
          <BlessedWarriorCantripPicker
            classEntryId={step.classEntryId}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
          />
        ) : null}
        {step.kind === 'sorcerer_cantrip_gain' ||
        step.kind === 'sorcerer_leveled_known' ||
        step.kind === 'sorcerer_origin_spell_swap' ||
        step.kind === 'sorcerer_spell_swap' ||
        step.kind === 'sorcerous_versatility' ? (
          <Sorcerer2014LevelUpPickers
            step={step}
            edition={edition}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
            knownSpells={knownSpells}
          />
        ) : null}
        {step.kind === 'druid_cantrip_versatility' ? (
          <Druid2014LevelUpPickers
            step={step}
            edition={edition}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
            knownSpells={knownSpells}
          />
        ) : null}
        {step.kind === 'warlock_cantrip_gain' ||
        step.kind === 'warlock_leveled_known' ||
        step.kind === 'warlock_invocation_gain' ||
        step.kind === 'warlock_spell_swap' ||
        step.kind === 'warlock_invocation_swap' ||
        step.kind === 'eldritch_versatility' ? (
          <Warlock2014LevelUpPickers
            step={step}
            edition={edition}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
            knownSpells={knownSpells}
          />
        ) : null}
        {step.kind === 'wizard_cantrip_gain' ? (
          <Wizard2014LevelUpPickers
            step={step}
            edition={edition}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
            knownSpells={knownSpells}
          />
        ) : null}
        {step.kind === 'artificer_cantrip_gain' ? (
          <Artificer2014LevelUpPickers
            step={step}
            edition={edition}
            featurePicks={featurePicks}
            onFeaturePicksChange={onFeaturePicksChange}
          />
        ) : null}
      </Stack>
    </Dialog>
    <FeatSetupDialog
      open={featOpen}
      edition={edition}
      title={featTitle}
      abilities={abilities}
      armor={feat.armor}
      hasSpellcasting={feat.hasSpellcasting}
      hasAnySpellcasting={feat.hasAnySpellcasting}
      hasMartialWeapons={feat.hasMartialWeapons}
      raceSlug={feat.raceSlug}
      raceParentSlug={feat.raceParentSlug}
      size={feat.size}
      characterLevel={
        step.kind === 'asi'
          ? Math.max(step.classLevel, feat.characterLevel ?? 1)
          : feat.characterLevel
      }
      takenSlugs={feat.takenFeatSlugs}
      classSlugs={feat.classSlugs}
      backgroundSlug={feat.backgroundSlug}
      ownedFeatEnums={feat.ownedFeatEnums}
      proficientSkills={feat.proficientSkills}
      allowedSources={feat.allowedSources ?? allowedSources}
      allowUa={feat.allowUa ?? allowUa}
      knownLanguages={feat.knownLanguages ?? knownLanguages}
      knownTools={feat.knownTools ?? knownToolsProp ?? tools}
      takenFightingStyles={feat.takenFightingStyles ?? takenFightingStyles}
      knownSpellSlugs={feat.knownSpellSlugs ?? knownSpellSlugs}
      pactBoon={feat.pactBoon ?? pactBoon}
      ownedInvocationIds={feat.ownedInvocationIds ?? ownedInvocationIds}
      onClose={() => setFeatOpen(false)}
      onConfirm={step.kind === 'asi' ? confirmAsiFeat : confirmListedFeat}
    />
    </>
  )
}
