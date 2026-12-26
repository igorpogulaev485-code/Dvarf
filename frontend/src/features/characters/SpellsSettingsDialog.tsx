import { useEffect, useMemo, useState } from 'react'
import { displayDiceNotation, storageDiceNotation } from '../../shared/dnd/diceNotation'
import { CatalogCombobox } from '../catalog'
import {
  is2024Edition,
  overlayLearnBudget2024,
  overlayLearnBudgets2024,
} from '../../shared/dnd/spellBudgets2024'
import type { CatalogEntry } from '../../shared/api/catalog'
import type { RulesEdition } from '../../shared/api/characters'
import {
  applySpellcastingSuggestion,
  resolveSpellLearnBudget,
  warlockLevels,
  warlockPactForLevel,
  type SpellcastingSuggestion,
  type SubclassCasterOverlay,
} from '../../shared/dnd/casterProgression'
import {
  buildCastProfiles,
  mergeCastProfilesForDisplay,
  resolveSpellLearnBudgets,
} from '../../shared/dnd/castProfiles'
import { pickWizardSpellbookBudget } from '../../shared/dnd/wizardSpellbookUi'
import type { ClassLevelEntry } from '../../shared/dnd/classLevels'
import {
  SPELLCASTING_ABILITIES,
  SPELLCASTING_ABILITY_LABELS,
  clampPactSlots,
  spellAttackBonus,
  spellSaveDc,
  type SpellcastingAbility,
} from '../../shared/dnd/spells'
import {
  formatSpellComponents,
  spellSchoolLabelRu,
} from '../../shared/dnd/spellCatalog'
import type { FormulaVars } from '../../shared/dnd/formulas'
import type { CoinPurse } from '../../shared/dnd/weight'
import { Button, Dialog, Field, Input, NumberInput, Stack, Text } from '../../ui'
import { abilityModifier, formatModifier, type AbilityKey } from './sheetTypes'
import { GrimoireDialog } from './GrimoireDialog'
import {
  type BonusLine,
  withSpellCastBonuses,
} from './modifiers'
import { PrepareSpellsDialog } from './PrepareSpellsDialog'
import { SpellbookManageDialog } from './SpellbookManageDialog'
import { getFeaturePick } from '../../shared/dnd/featurePicks'
import { TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID } from '../../shared/dnd/tceAdditionalWizardSpells'
import { resolveSubclassFeatureSlug } from '../../shared/dnd/classFeatures'
import { wizardSpellbookStatusLabel } from './wizardSpellbookInventory'
import { SpellCastBreakdownDialog } from './SpellCastBreakdownDialog'
import {
  IconFocus,
  IconPouch,
  IconSpellBook,
  IconWizardHat,
} from './spellIcons'
import {
  canRemoveSheetSpell,
  grantCastRemaining,
  groupSpellsByLevel,
  isGrantedSpellHighlight,
  preparedLockChip,
  readCatalogSpellFields,
  setSpellPrepared,
  spellSourceBadge,
  type SheetSpell,
  type SpellsState,
} from './spells'
type SpellsSettingsDialogProps = {
  open: boolean
  edition: RulesEdition
  className: string
  level: number
  classes?: ClassLevelEntry[]
  subclassCasters?: SubclassCasterOverlay[]
  spells: SpellsState
  abilities: Record<AbilityKey, number>
  proficiencyBonus: number
  suggestion: SpellcastingSuggestion | null
  knownCaster: boolean
  /** Purse for wizard paid spellbook copies. */
  coins?: CoinPurse | null
  onCoinsChange?: (coins: CoinPurse) => void
  inventoryItems?: import('./inventory').InventoryItem[]
  onInventoryItemsChange?: (items: import('./inventory').InventoryItem[]) => void
  onChangeInventory?: (next: {
    coins: CoinPurse
    items: import('./inventory').InventoryItem[]
  }) => void
  /** Sheet modifiers + formula vars for spell DC / attack buffs. */
  modifiers?: BonusLine[]
  formulaVars?: FormulaVars
  onModifiersChange?: (next: BonusLine[]) => void
  onChange: (spells: SpellsState) => void
  onClose: () => void
  onToast?: (message: string) => void
  /** Mobile kit M1.1: «Книга заклинаний»; desk keeps default. */
  title?: string
  featurePicks?: import('../../shared/dnd/featurePicks').FeaturePicksState | null
  /** 2024 only: extra cantrips per class slug (Druid Magician +1), same value as the Play Desk budget. */
  extraCantripsBySlug?: Record<string, number>
}

export function SpellsSettingsDialog({
  open,
  edition,
  className,
  level,
  classes,
  subclassCasters,
  spells,
  abilities,
  proficiencyBonus,
  suggestion,
  knownCaster,
  coins = null,
  onCoinsChange,
  inventoryItems = [],
  onInventoryItemsChange,
  onChangeInventory,
  modifiers = [],
  formulaVars = {},
  onModifiersChange,
  onChange,
  onClose,
  onToast,
  title = 'Магия',
  featurePicks = null,
  extraCantripsBySlug,
}: SpellsSettingsDialogProps) {
  const [prepareOpen, setPrepareOpen] = useState(false)
  const [grimoireOpen, setGrimoireOpen] = useState(false)
  const [bookManageOpen, setBookManageOpen] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [castBuffFocus, setCastBuffFocus] = useState<
    'spell_dc' | 'spell_attack' | null
  >(null)

  const classRows = useMemo(
    () =>
      classes?.length
        ? classes
        : [
            {
              id: 'primary',
              name: className,
              catalog_id: null,
              level,
              subclass_name: '',
              subclass_catalog_id: null,
            },
          ],
    [classes, className, level],
  )

  const warlockLvl = useMemo(() => warlockLevels(classRows), [classRows])
  const tablePact = useMemo(() => {
    if (suggestion?.pact_slots) return suggestion.pact_slots
    if (warlockLvl > 0) return warlockPactForLevel(warlockLvl)
    return null
  }, [suggestion, warlockLvl])

  const hasExtraCantrips =
    is2024Edition(edition) &&
    Object.values(extraCantripsBySlug ?? {}).some((count) => count > 0)

  const learnBudget = useMemo(() => {
    const budget = resolveSpellLearnBudget({
      classes: classRows,
      subclassCasters,
      abilityModFor: (ability) => abilityModifier(abilities[ability]),
    })
    return hasExtraCantrips
      ? overlayLearnBudget2024(budget, classRows, extraCantripsBySlug)
      : budget
  }, [classRows, subclassCasters, abilities, hasExtraCantrips, extraCantripsBySlug])

  const learnBudgets = useMemo(() => {
    const budgets = resolveSpellLearnBudgets({
      classes: classRows,
      subclassCasters,
      abilityModFor: (ability) => abilityModifier(abilities[ability]),
      proficiencyBonus,
    })
    return hasExtraCantrips
      ? overlayLearnBudgets2024(budgets, classRows, extraCantripsBySlug)
      : budgets
  }, [classRows, subclassCasters, abilities, proficiencyBonus, hasExtraCantrips, extraCantripsBySlug])

  const abilityKey = spells.casting_ability
  const abilityMod = abilityKey ? abilityModifier(abilities[abilityKey]) : 0
  const baseSaveDc = abilityKey ? spellSaveDc(abilityMod, proficiencyBonus) : null
  const baseAttackBonus = abilityKey
    ? spellAttackBonus(abilityMod, proficiencyBonus)
    : null
  const castProfiles = useMemo(() => {
    if (classRows.length === 0) return []
    return buildCastProfiles({
      classes: classRows,
      subclassCasters,
      proficiencyBonus,
      abilityModFor: (ability) => abilityModifier(abilities[ability]),
    })
  }, [classRows, subclassCasters, proficiencyBonus, abilities])
  const displayProfiles = useMemo(
    () =>
      mergeCastProfilesForDisplay(
        castProfiles.map((row) => {
          const boosted = withSpellCastBonuses({
            baseDc: row.saveDc,
            baseAttack: row.attackBonus,
            modifiers,
            vars: formulaVars,
            classSlug: row.slug,
          })
          return {
            ...row,
            saveDc: boosted.dc ?? row.saveDc,
            attackBonus: boosted.attack ?? row.attackBonus,
          }
        }),
      ),
    [castProfiles, modifiers, formulaVars],
  )
  const headerClass = castProfiles.length === 1 ? castProfiles[0]?.slug ?? null : null
  const castStats = withSpellCastBonuses({
    baseDc: baseSaveDc,
    baseAttack: baseAttackBonus,
    modifiers,
    vars: formulaVars,
    classSlug: headerClass,
  })
  const saveDc = castStats.dc
  const attackBonus = castStats.attack
  const canEditCastBuffs = Boolean(onModifiersChange && abilityKey)
  // Multiclass (incl. same-ability merge like paladin+warlock CHA) — show profile
  // lines, not the single editable casting_ability chips.
  const showMultiProfiles = classRows.length > 1 && displayProfiles.length > 0
  const wizardBookBudget = useMemo(
    () => pickWizardSpellbookBudget(learnBudgets),
    [learnBudgets],
  )
  const showWizardSpellbook = Boolean(wizardBookBudget)

  function patch(next: Partial<SpellsState>) {
    onChange({ ...spells, ...next })
  }

  /** Keep pact slot level locked to the warlock table (PHB 2014). */
  useEffect(() => {
    if (!open || !spells.pact_slots || !tablePact) return
    if (spells.pact_slots.level === tablePact.level) return
    onChange({
      ...spells,
      pact_slots: clampPactSlots({
        ...spells.pact_slots,
        level: tablePact.level,
      }),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tablePact?.level, spells.pact_slots?.level])

  function applyFromClass() {
    if (!suggestion) {
      onToast?.('Класс не в таблице 2014 — ячейки задай вручную')
      return
    }
    onChange({ ...spells, ...applySpellcastingSuggestion(spells, suggestion) })
    const prep =
      suggestion.max_prepared == null
        ? suggestion.progression === 'none'
          ? ''
          : ' · без лимита подготовки'
        : ` · подготовка ${suggestion.max_prepared}`
    onToast?.(`${suggestion.labelRu}: подставлено по таблице ${edition === '2024' ? 'класса' : '2014'}${prep}`)
  }

  function setSlotMax(slotLevel: number, max: number) {
    const key = String(slotLevel)
    const current = spells.slots[key] ?? { max: 0, used: 0 }
    const nextMax = Math.max(0, max)
    patch({
      slots: {
        ...spells.slots,
        [key]: { max: nextMax, used: Math.min(nextMax, current.used) },
      },
    })
  }

  function setCastingAbility(next: SpellcastingAbility) {
    patch({
      casting_ability: spells.casting_ability === next ? null : next,
    })
  }

  function enablePact() {
    const fromTable = tablePact ?? warlockPactForLevel(Math.max(1, warlockLvl))
    patch({
      pact_slots: clampPactSlots({
        max: fromTable.max,
        used: 0,
        level: fromTable.level,
      }),
    })
  }

  function disablePact() {
    patch({ pact_slots: null })
  }

  function patchPact(partial: { max?: number; used?: number }) {
    if (!spells.pact_slots) return
    const levelAuto = tablePact?.level ?? spells.pact_slots.level
    patch({
      pact_slots: clampPactSlots({
        ...spells.pact_slots,
        ...partial,
        level: levelAuto,
      }),
    })
  }

  function updateSpell(id: string, next: Partial<SheetSpell>) {
    patch({
      known: spells.known.map((spell) => {
        if (spell.id !== id) return spell
        const merged = { ...spell, ...next }
        if (merged.level <= 0) merged.prepared = true
        return merged
      }),
    })
  }

  function applyCatalog(id: string, value: string, selected: CatalogEntry | null) {
    if (!selected) {
      updateSpell(id, { name: value, catalog_id: null })
      return
    }
    updateSpell(id, {
      name: selected.name_ru,
      catalog_id: selected.id,
      ...readCatalogSpellFields(selected.data ?? {}),
    })
  }

  const groups = groupSpellsByLevel(spells.known)

  /** UX A4: only circles that exist (or all nine in advanced). */
  const slotLevelsVisible = useMemo(() => {
    const levels = Array.from({ length: 9 }, (_, i) => i + 1)
    if (advancedOpen) return levels
    const withMax = levels.filter((lvl) => (spells.slots[String(lvl)]?.max ?? 0) > 0)
    if (withMax.length > 0) return withMax
    // Suggestion preview: show table circles even before «По таблице».
    if (suggestion?.slots) {
      return levels.filter((lvl) => (suggestion.slots[String(lvl)]?.max ?? 0) > 0)
    }
    return []
  }, [advancedOpen, spells.slots, suggestion])

  const showPactBlock =
    advancedOpen || warlockLvl > 0 || Boolean(spells.pact_slots) || Boolean(tablePact)

  return (
    <>
      <Dialog
        open={open && !prepareOpen && !grimoireOpen}
        title={title}
        size="wide"
        primaryLabel="Готово"
        onPrimary={onClose}
        secondaryLabel="Закрыть"
        onSecondary={onClose}
      >
        <Stack gap={14}>
          <Text tone="muted">
            Выбери заклинания в гримуаре. Каст и потраченные ячейки — на боевом столе.
          </Text>

          <div className="spells-settings-dialog__books">
            <Button
              type="button"
              onClick={() => setGrimoireOpen(true)}
              title="Каталог и подготовка / изучение"
            >
              <IconSpellBook className="spells-btn-icon" />
              Выбрать заклинания
            </Button>
            {showWizardSpellbook ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setPrepareOpen(true)}
                title="Выбрать на сегодня из книги заклинаний"
              >
                <IconWizardHat className="spells-btn-icon" />
                Подготовить
              </Button>
            ) : null}
            {showWizardSpellbook ? (
              <Button
                type="button"
                variant={
                  spells.wizard_spellbook?.bookLost ? 'primary' : 'secondary'
                }
                onClick={() => setBookManageOpen(true)}
                title={
                  spells.wizard_spellbook?.bookLost
                    ? 'Книга утеряна — открыть восстановление / привязку'
                    : 'Утеря / замена книги заклинаний'
                }
              >
                <IconSpellBook className="spells-btn-icon" />
                {wizardSpellbookStatusLabel(spells).label}
              </Button>
            ) : null}
          </div>

          <div className="chip-row spells-focus-chips">
            <span
              className={`sheet-chip spells-focus-chips__chip${
                spells.has_spell_focus ? ' is-on' : ''
              }`}
              title="Магический / друидический фокус в инвентаре"
            >
              <IconFocus className="spells-btn-icon" />
              {spells.has_spell_focus ? 'Фокус ✓' : 'Фокус ✗'}
            </span>
            <span
              className={`sheet-chip spells-focus-chips__chip${
                spells.has_component_pouch ? ' is-on' : ''
              }`}
              title="Мешочек с компонентами в инвентаре"
            >
              <IconPouch className="spells-btn-icon" />
              {spells.has_component_pouch ? 'Мешочек ✓' : 'Мешочек ✗'}
            </span>
          </div>

          <div className="spells-settings">
            <Stack gap={10}>
              <div className="spells-settings__top">
                <div>
                  <Text>Характеристика заклинаний</Text>
                  {showMultiProfiles ? (
                    <div
                      className="spells-settings__profiles"
                      aria-label="Сл. спас. и атака по классам"
                    >
                      {displayProfiles.map((row) => (
                        <div
                          key={row.id}
                          className={`spells-settings__profile-line is-${row.ability}`}
                        >
                          <span>
                            {row.labelRu} · {SPELLCASTING_ABILITY_LABELS[row.ability]} · Сл{' '}
                            {row.saveDc} · {formatModifier(row.attackBonus)}
                          </span>
                        </div>
                      ))}
                      <Text tone="muted" className="spells-settings__derived-hint">
                        Мультикласс: Сл и атака считаются по классу заклинания на листе
                      </Text>
                    </div>
                  ) : (
                    <>
                      <div className="chip-row spells-settings__ability-row">
                        {SPELLCASTING_ABILITIES.map((key) => (
                          <button
                            key={key}
                            type="button"
                            className={`sheet-chip${
                              spells.casting_ability === key ? ' is-on' : ''
                            }`}
                            onClick={() => setCastingAbility(key)}
                          >
                            {SPELLCASTING_ABILITY_LABELS[key]}
                          </button>
                        ))}
                      </div>
                      <div
                        className="spells-settings__derived"
                        aria-label="Сл. спас. и атака заклинаний"
                      >
                        {canEditCastBuffs ? (
                          <button
                            type="button"
                            className="spells-settings__derived-stat spells-settings__derived-stat--btn"
                            title="Разборка сл. спас. — бонусы и формулы"
                            onClick={() => setCastBuffFocus('spell_dc')}
                          >
                            <span>Сл. спас.</span>
                            <strong>{saveDc == null ? '—' : saveDc}</strong>
                          </button>
                        ) : (
                          <div className="spells-settings__derived-stat">
                            <span>Сл. спас.</span>
                            <strong>{saveDc == null ? '—' : saveDc}</strong>
                          </div>
                        )}
                        {canEditCastBuffs ? (
                          <button
                            type="button"
                            className="spells-settings__derived-stat spells-settings__derived-stat--btn"
                            title="Разборка атаки заклинанием — бонусы и формулы"
                            onClick={() => setCastBuffFocus('spell_attack')}
                          >
                            <span>Атака</span>
                            <strong>
                              {attackBonus == null ? '—' : formatModifier(attackBonus)}
                            </strong>
                          </button>
                        ) : (
                          <div className="spells-settings__derived-stat">
                            <span>Атака</span>
                            <strong>
                              {attackBonus == null ? '—' : formatModifier(attackBonus)}
                            </strong>
                          </div>
                        )}
                        <Text tone="muted" className="spells-settings__derived-hint">
                          {canEditCastBuffs
                            ? '8+БМ+мод / БМ+мод · клик — бонусы'
                            : '8+БМ+мод / БМ+мод — считаются сами'}
                        </Text>
                      </div>
                    </>
                  )}
                </div>
                {!showWizardSpellbook && learnBudgets.length <= 1 ? (
                  <div className="spells-settings__prep">
                    <Field
                      label="Подготовка"
                      hint={
                        suggestion?.max_prepared != null
                          ? `табл. ${suggestion.max_prepared}`
                          : suggestion
                            ? 'без лимита'
                            : 'пусто = ∞'
                      }
                    >
                      <NumberInput
                        className="ui-input--prep"
                        min={0}
                        max={50}
                        emptyValue={null}
                        value={spells.max_prepared}
                        onValueChange={(max_prepared) => patch({ max_prepared })}
                      />
                    </Field>
                  </div>
                ) : showWizardSpellbook ? (
                  <Text tone="muted" className="spells-settings__derived-hint">
                    Лимит подготовки волшебника и смена списка — в «Подготовить» / гримуаре;
                    таблица классов задаёт максимум. Ручное поле «Подготовка» отключено (UIZ-04).
                  </Text>
                ) : null}
              </div>
              <div>
                <div className="play-resources-head">
                  <Text>Ячейки (макс.)</Text>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={applyFromClass}
                    disabled={!suggestion}
                    title="Подставить макс. ячеек, договор и лимит подготовки по таблице PHB 2014 для твоих классов/уровней. Потраченные ячейки не сбрасываются."
                  >
                    По таблице
                  </Button>
                </div>
                <Text tone="muted" className="spells-settings__slots-hint">
                  {suggestion
                    ? `«По таблице» → ${suggestion.labelRu}${
                        suggestion.progression === 'pact'
                          ? ` · договор ${suggestion.pact_slots?.level ?? '—'} / ${suggestion.pact_slots?.max ?? 0}`
                          : suggestion.progression === 'none'
                            ? ' · не заклинатель'
                            : edition === '2024'
                              ? ' · слоты по таблице класса'
                              : ' · слоты PHB 2014'
                      }`
                    : 'Класс не распознан — задай ячейки вручную'}
                </Text>
                {slotLevelsVisible.length > 0 ? (
                  <div
                    className={`sheet-grid sheet-grid--slots${
                      slotLevelsVisible.length < 9 ? ' is-applicable' : ''
                    }`}
                    style={
                      slotLevelsVisible.length < 9
                        ? {
                            gridTemplateColumns: `repeat(${slotLevelsVisible.length}, 2.35rem)`,
                          }
                        : undefined
                    }
                  >
                    {slotLevelsVisible.map((slotLevel) => {
                      const key = String(slotLevel)
                      return (
                        <Field key={key} label={`${slotLevel}`}>
                          <NumberInput
                            min={0}
                            max={20}
                            emptyValue={0}
                            value={spells.slots[key]?.max ?? 0}
                            onValueChange={(max) => setSlotMax(slotLevel, max ?? 0)}
                            aria-label={`Ячейки ${slotLevel}-го круга`}
                          />
                        </Field>
                      )
                    })}
                  </div>
                ) : (
                  <Text tone="muted" className="spells-settings__slots-hint">
                    Нет ячеек на листе — нажми «По таблице» или открой «Расширенное», чтобы задать
                    круги вручную.
                  </Text>
                )}
                {!advancedOpen && slotLevelsVisible.length > 0 && slotLevelsVisible.length < 9 ? (
                  <Text tone="muted" className="spells-settings__slots-hint">
                    Показаны только круги с ячейками. Остальные — в «Расширенное».
                  </Text>
                ) : null}
              </div>
              {showPactBlock ? (
                <div className="pact-settings">
                  <div className="play-resources-head">
                    <Text>Ячейки договора</Text>
                    {spells.pact_slots ? (
                      <button type="button" className="linkish" onClick={disablePact}>
                        Выключить
                      </button>
                    ) : (
                      <Button type="button" variant="secondary" onClick={enablePact}>
                        Включить
                      </Button>
                    )}
                  </div>
                  {spells.pact_slots ? (
                    <div className="spells-settings__pact-row">
                      <div
                        className="spells-settings__pact-level"
                        title="Уровень ячеек договора по таблице колдуна (PHB 2014)"
                      >
                        <span className="spells-settings__pact-level-label">Ур. ячеек</span>
                        <strong>
                          {tablePact?.level ?? spells.pact_slots.level}
                        </strong>
                        <span className="spells-settings__pact-level-auto">авто</span>
                      </div>
                      <Field
                        label="Макс."
                        hint={
                          tablePact != null ? `табл. ${tablePact.max}` : undefined
                        }
                      >
                        <NumberInput
                          className="ui-input--slot"
                          min={0}
                          max={10}
                          emptyValue={0}
                          value={spells.pact_slots.max}
                          onValueChange={(max) => patchPact({ max: max ?? 0 })}
                          aria-label="Максимум ячеек договора"
                        />
                      </Field>
                    </div>
                  ) : (
                    <Text tone="muted">
                      {warlockLvl > 0 || tablePact
                        ? 'Уровень ячеек — по уровню колдуна. Каст договора, если круг заклинания ≤ этого уровня.'
                        : 'Нужен колдун (или включи вручную в расширенном).'}
                    </Text>
                  )}
                </div>
              ) : null}
            </Stack>
          </div>

          <div className="spells-settings-dialog__advanced">
            <button
              type="button"
              className="spells-settings-dialog__advanced-toggle"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((open) => !open)}
            >
              {advancedOpen ? 'Скрыть расширенное' : 'Расширенное'}
              <span className="spells-settings-dialog__advanced-hint">
                ручные поля, удаление
              </span>
            </button>
            {advancedOpen ? (
              <Stack gap={12}>
                {groups.length === 0 ? (
                  <Text tone="muted">
                    Пока нет заклинаний — открой гримуар и добавь из справочника.
                  </Text>
                ) : (
                  groups.map((group) => (
                    <div key={group.level} className="spell-level-block">
                      <div className="spell-level-block__header">
                        <strong>
                          {group.level === 0 ? 'Заговоры' : `${group.level}-й круг`}
                        </strong>
                      </div>
                      <Stack gap={10}>
                        {group.spells.map((spell) => (
                          <div
                            key={spell.id}
                            className={`spell-card${
                              isGrantedSpellHighlight(spell) ? ' is-granted' : ''
                            }`}
                          >
                            <div className="spell-card__top">
                              <Field label="Заклинание">
                                <CatalogCombobox
                                  kind="spell"
                                  edition={edition}
                                  value={spell.name}
                                  placeholder="Название или из справочника"
                                  onChange={(value, selected) =>
                                    applyCatalog(spell.id, value, selected)
                                  }
                                />
                              </Field>
                              <Field label="Ур.">
                                <NumberInput
                                  min={0}
                                  max={9}
                                  emptyValue={0}
                                  value={spell.level}
                                  onValueChange={(spellLevel) =>
                                    updateSpell(spell.id, { level: spellLevel ?? 0 })
                                  }
                                />
                              </Field>
                            </div>
                            <div className="spell-card__meta">
                              <Field label="Время">
                                <Input
                                  value={spell.casting_time}
                                  placeholder="1 действие…"
                                  onChange={(event) =>
                                    updateSpell(spell.id, {
                                      casting_time: event.target.value,
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Дистанция">
                                <Input
                                  value={spell.range}
                                  placeholder="60 футов"
                                  onChange={(event) =>
                                    updateSpell(spell.id, { range: event.target.value })
                                  }
                                />
                              </Field>
                              <Field label="Длительность">
                                <Input
                                  value={spell.duration ?? ''}
                                  placeholder="Мгновенная / 1 мин…"
                                  onChange={(event) =>
                                    updateSpell(spell.id, {
                                      duration: event.target.value || undefined,
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Атака / спас">
                                <Input
                                  value={spell.attack_or_save}
                                  placeholder="МУД DC / +N"
                                  onChange={(event) =>
                                    updateSpell(spell.id, {
                                      attack_or_save: event.target.value,
                                    })
                                  }
                                />
                              </Field>
                              <Field label="Эффект">
                                <Input
                                  value={displayDiceNotation(spell.damage)}
                                  placeholder="1к8…"
                                  onChange={(event) =>
                                    updateSpell(spell.id, {
                                      damage: storageDiceNotation(event.target.value),
                                    })
                                  }
                                />
                              </Field>
                            </div>
                            {spell.components ||
                            spell.school ||
                            spell.source_book ||
                            spell.higher_levels ? (
                              <Text tone="muted" className="spell-card__extras">
                                {[
                                  spell.components
                                    ? formatSpellComponents(spell.components)
                                    : '',
                                  spell.school ? spellSchoolLabelRu(spell.school) : '',
                                  spell.source_book ?? '',
                                  spell.higher_levels ? `↑ ${spell.higher_levels}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </Text>
                            ) : null}
                            <div className="spell-card__footer">
                              {spell.level > 0 ? (
                                (() => {
                                  const lock = preparedLockChip(spell)
                                  if (lock) {
                                    return (
                                      <span
                                        className="sheet-chip is-on"
                                        title={lock.title}
                                      >
                                        {lock.label}
                                      </span>
                                    )
                                  }
                                  if (knownCaster) {
                                    return (
                                      <span
                                        className="sheet-chip is-on"
                                        title="Известное заклинание — всегда доступно"
                                      >
                                        Известно
                                      </span>
                                    )
                                  }
                                  return (
                                    <button
                                      type="button"
                                      className={`sheet-chip${
                                        spell.prepared ? ' is-on' : ''
                                      }`}
                                      onClick={() =>
                                        patch({
                                          known: setSpellPrepared(
                                            spells.known,
                                            spell.id,
                                            !spell.prepared,
                                            spells.max_prepared,
                                          ),
                                        })
                                      }
                                    >
                                      {spell.prepared ? 'Подготовлено' : 'Не подготовлено'}
                                    </button>
                                  )
                                })()
                              ) : (
                                <span className="sheet-chip is-on">Заговор</span>
                              )}
                              {(() => {
                                const source = spellSourceBadge(spell)
                                const lock = preparedLockChip(spell)
                                if (!source || lock) return null
                                return (
                                  <span
                                    className="sheet-chip is-on"
                                    title={source.title}
                                  >
                                    {source.label}
                                  </span>
                                )
                              })()}
                              {spell.grant_cast && spell.grant_cast.max > 0 ? (
                                <span
                                  className={`sheet-chip${
                                    grantCastRemaining(spell) > 0 ? ' is-on' : ''
                                  }`}
                                  title={`${spell.grant_cast.label}: бесплатный каст без ячейки`}
                                >
                                  {spell.grant_cast.label} {grantCastRemaining(spell)}/
                                  {spell.grant_cast.max}
                                </span>
                              ) : null}
                              {canRemoveSheetSpell(spell) ? (
                                <Button
                                  variant="ghost"
                                  onClick={() =>
                                    patch({
                                      known: spells.known.filter(
                                        (item) => item.id !== spell.id,
                                      ),
                                    })
                                  }
                                >
                                  Удалить
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </Stack>
                    </div>
                  ))
                )}
                <Text tone="muted">
                  Новые заклинания — только через гримуар (справочник → добавить на лист).
                </Text>
              </Stack>
            ) : null}
          </div>
        </Stack>
      </Dialog>

      <PrepareSpellsDialog
        open={prepareOpen && showWizardSpellbook}
        spells={spells}
        learnMode="spellbook"
        learnBudgets={learnBudgets}
        onChange={onChange}
        onClose={() => setPrepareOpen(false)}
      />
      {showWizardSpellbook && onCoinsChange ? (
        <SpellbookManageDialog
          open={bookManageOpen}
          spells={spells}
          inventoryItems={inventoryItems}
          coins={coins ?? { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }}
          wizardLevel={
            classRows.find((row) => /волшебник|wizard|маг/i.test(row.name))?.level ??
            level
          }
          subclassSlug={(() => {
            const row = classRows.find((item) => /волшебник|wizard|маг/i.test(item.name))
            const raw = row?.subclass_name?.trim() || ''
            if (!raw) return null
            return resolveSubclassFeatureSlug(raw) ?? raw.toLowerCase().replace(/\s+/g, '_')
          })()}
          edition={edition}
          subclassCatalogId={classRows.find((row) => /волшебник|wizard|маг/i.test(row.name))?.subclass_catalog_id ?? null}
          onChangeSpells={onChange}
          onChangeCoins={onCoinsChange}
          onChangeInventoryItems={onInventoryItemsChange}
          onChangeInventory={onChangeInventory}
          onClose={() => setBookManageOpen(false)}
          onToast={onToast}
          intelligenceMod={abilityMod}
          additionalWizardSpellsOn={(() => {
            const row = classRows.find((item) => /волшебник|wizard|маг/i.test(item.name))
            if (!row) return false
            const picks = featurePicks ?? { values: {} }
            return (
              getFeaturePick(picks, row.id, TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID) === 'on'
            )
          })()}
        />
      ) : null}
      <GrimoireDialog
        open={grimoireOpen}
        edition={edition}
        spells={spells}
        knownCaster={knownCaster}
        learnBudget={learnBudget}
        extraCantripsBySlug={extraCantripsBySlug}
        abilityModFor={(ability) => abilityModifier(abilities[ability])}
        classes={classRows}
        subclassCasters={subclassCasters}
        featurePicks={featurePicks}
        coins={coins}
        onCoinsChange={onCoinsChange}
        inventoryItems={inventoryItems}
        onChange={onChange}
        onClose={() => setGrimoireOpen(false)}
        onToast={onToast}
      />
      {onModifiersChange && baseSaveDc != null && baseAttackBonus != null ? (
        <SpellCastBreakdownDialog
          open={castBuffFocus != null}
          focus={castBuffFocus ?? 'spell_dc'}
          baseDc={baseSaveDc}
          baseAttack={baseAttackBonus}
          baseHint={
            abilityKey
              ? `8+БМ+${SPELLCASTING_ABILITY_LABELS[abilityKey]} / БМ+${SPELLCASTING_ABILITY_LABELS[abilityKey]}`
              : '8+БМ+мод / БМ+мод'
          }
          formulaVars={formulaVars}
          modifiers={modifiers}
          onModifiersChange={onModifiersChange}
          onClose={() => setCastBuffFocus(null)}
        />
      ) : null}
    </>
  )
}
