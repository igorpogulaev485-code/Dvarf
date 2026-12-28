import { useEffect, useMemo, useRef, useState } from 'react'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  EXTRA_LANGUAGE,
  HOUSE_AGENT_ROWS,
  HOUSE_CHOICE_TABLE_ID,
  NAVIGATOR_OR_LANGUAGE_ID,
  NAVIGATOR_TOOLS,
  backgroundHasRoleplayTables,
  backgroundSetupBlockingReasons,
  effectiveLanguageNeed,
  effectiveToolNeed,
  emptyBackgroundPicks,
  equipmentOrChoicesForPicks,
  houseAgentRow,
  languageOptionsForBackground,
  personalityPickCount,
  resolveBackgroundGrantDef,
  skillOptionsForBackground,
  toolOptionsForBackground,
  type BackgroundGrantDef,
  type BackgroundGrantPicks,
} from '../../shared/dnd/backgroundGrants'
import { canonicalLanguageName } from '../../shared/dnd/languages'
import { compareRu, sortStringsRu } from '../../shared/localeSortRu'
import { LANGUAGE_PRESETS } from './languagesTools'
import { SKILL_DEFS } from './sheetTypes'
import { Button, Dialog, Field, Input, Stack, Text } from '../../ui'
import { ToggleChip } from '../../ui/ToggleChip'
import { isV2Enabled } from '../v2shell/v2Flag'
import { resetCreateDetailScroll } from '../createPipeline/resetCreateDetailScroll'

export type BackgroundSetupConfirm = {
  entry: CatalogEntry
  def: BackgroundGrantDef
  picks: BackgroundGrantPicks
}

type BackgroundSetupDialogProps = {
  open: boolean
  root: CatalogEntry | null
  /** Catalog children / PHB variants (spy, gladiator, …). */
  variants: CatalogEntry[]
  /**
   * Languages already granted (race fixed + race picks). Shown as blocked chips
   * («· уже есть»), same pattern as class skill/tool chips.
   */
  blockedLanguageNames?: string[]
  onConfirm: (result: BackgroundSetupConfirm) => void
  onClose: () => void
  /** v2 desktop: picks sit in the right panel, as in Figma 300:15. */
  inline?: boolean
}

const KEEP_ROOT = '__root__'
/** Common is baseline for virtually all PHB races — never a background choice. */
const COMMON_LANGUAGE = 'общий'

function normLang(name: string): string {
  return canonicalLanguageName(name).toLowerCase()
}

function skillLabel(key: string): string {
  return SKILL_DEFS.find((item) => item.key === key)?.label ?? key
}

function ChipList({
  options,
  selected,
  onToggle,
  block,
}: {
  options: string[]
  selected: string[]
  onToggle: (value: string) => void
  block?: boolean
}) {
  return (
    <div className="chip-row">
      {options.map((name) => {
        const on = selected.includes(name)
        if (typeof document !== 'undefined' && isV2Enabled()) {
          return (
            <ToggleChip
              key={name}
              main={name}
              checked={on}
              onChange={() => onToggle(name)}
            />
          )
        }
        return (
          <button
            key={name}
            type="button"
            className={`sheet-chip${on ? ' is-on' : ''}`}
            style={block ? { display: 'block', width: '100%', textAlign: 'left' } : undefined}
            onClick={() => onToggle(name)}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}

function defFor(entry: CatalogEntry): BackgroundGrantDef | null {
  return resolveBackgroundGrantDef({
    backgroundName: entry.name_ru,
    catalogSlug: entry.slug,
    catalogData: entry.data,
    nameRu: entry.name_ru,
  })
}

export function BackgroundSetupDialog({
  open,
  root,
  variants,
  blockedLanguageNames = [],
  onConfirm,
  onClose,
  inline = false,
}: BackgroundSetupDialogProps) {
  const hasVariantFork = variants.length > 0
  const [variantKey, setVariantKey] = useState<string | null>(null)

  const effectiveEntry = useMemo(() => {
    if (!root) return null
    if (!hasVariantFork) return root
    if (variantKey === KEEP_ROOT) return root
    if (!variantKey) return null
    return variants.find((row) => row.id === variantKey) ?? null
  }, [root, hasVariantFork, variantKey, variants])

  const def = useMemo(
    () => (effectiveEntry ? defFor(effectiveEntry) : null),
    [effectiveEntry],
  )

  const blockedLanguages = useMemo(() => {
    const set = new Set<string>()
    for (const name of blockedLanguageNames) {
      const key = normLang(name)
      if (key && key !== COMMON_LANGUAGE) set.add(key)
    }
    return set
  }, [blockedLanguageNames])

  const skillNeed = def?.skillChoices?.count ?? 0
  const traitNeed = def ? personalityPickCount(def) : 0
  const skillOptions = useMemo(() => {
    if (!def) return []
    const keys = skillOptionsForBackground(def)
    return [...keys].sort((a, b) => compareRu(skillLabel(a), skillLabel(b)))
  }, [def])
  const languageOptions = useMemo(() => {
    if (!def) return []
    return sortStringsRu(
      languageOptionsForBackground(def, LANGUAGE_PRESETS, blockedLanguageNames),
    )
  }, [def, blockedLanguageNames])
  const equipmentPackages = def?.equipment ?? []
  const hasRp = def ? backgroundHasRoleplayTables(def) : false
  const choiceTables = def?.choiceTables ?? []

  const [skills, setSkills] = useState<string[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [languages, setLanguages] = useState<string[]>([])
  const [equipmentPackageId, setEquipmentPackageId] = useState<string | null>(null)
  const [equipmentOrPicks, setEquipmentOrPicks] = useState<Record<string, string>>(
    {},
  )
  const [choiceTablePicks, setChoiceTablePicks] = useState<Record<string, string[]>>(
    {},
  )
  const [personalityTraits, setPersonalityTraits] = useState<string[]>([])
  const [ideal, setIdeal] = useState<string | null>(null)
  const [bond, setBond] = useState<string | null>(null)
  const [flaw, setFlaw] = useState<string | null>(null)

  const picksDraft: BackgroundGrantPicks = {
    skills,
    tools,
    languages,
    equipmentPackageId:
      equipmentPackages.length > 0 ? equipmentPackageId : null,
    equipmentOrPicks,
    choiceTablePicks,
    personalityTraits,
    ideal,
    bond,
    flaw,
  }
  const toolNeed = def ? effectiveToolNeed(def, picksDraft) : 0
  const langNeed = def ? effectiveLanguageNeed(def, picksDraft) : 0
  const toolOptions = sortStringsRu(
    def ? toolOptionsForBackground(def, picksDraft) : [],
  )
  const houseLabel = choiceTablePicks[HOUSE_CHOICE_TABLE_ID]?.[0] ?? null
  const house = houseAgentRow(houseLabel)
  const navigatorFork = choiceTablePicks[NAVIGATOR_OR_LANGUAGE_ID]?.[0] ?? null

  useEffect(() => {
    if (!open) return
    setVariantKey(hasVariantFork ? null : KEEP_ROOT)
  }, [open, root?.id, hasVariantFork])

  useEffect(() => {
    if (!open) return
    setSkills([])
    setTools([])
    setLanguages([])
    setEquipmentPackageId(null)
    setEquipmentOrPicks({})
    setChoiceTablePicks({})
    setPersonalityTraits([])
    setIdeal(null)
    setBond(null)
    setFlaw(null)
  }, [open, effectiveEntry?.id])

  useEffect(() => {
    if (!open || !def || def.slug !== 'clan-crafter') return
    if (languageOptions.length !== 1) return
    const only = languageOptions[0]
    if (!only) return
    if (blockedLanguages.has(normLang(only))) return
    setLanguages((prev) => (prev.length === 1 && prev[0] === only ? prev : [only]))
  }, [open, def, languageOptions, blockedLanguages])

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

  function toggleLanguage(name: string) {
    if (blockedLanguages.has(normLang(name))) return
    if (normLang(name) === COMMON_LANGUAGE) return
    setLanguages((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= langNeed) return prev
      return [...prev, name]
    })
  }

  function toggleTrait(name: string) {
    setPersonalityTraits((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= traitNeed) return prev
      return [...prev, name]
    })
  }

  function toggleChoice(tableId: string, option: string, need: number) {
    setChoiceTablePicks((prev) => {
      const current = prev[tableId] ?? []
      if (current.includes(option)) {
        return { ...prev, [tableId]: current.filter((item) => item !== option) }
      }
      if (need <= 1) return { ...prev, [tableId]: [option] }
      if (current.length >= need) return prev
      return { ...prev, [tableId]: [...current, option] }
    })
  }

  const variantOk = !hasVariantFork || Boolean(variantKey)
  const orNeed =
    def && equipmentPackageId && equipmentPackageId !== 'skip'
      ? equipmentOrChoicesForPicks(def, { equipmentOrPicks })
      : []

  const picksForValidation = picksDraft

  const blockingReasons = backgroundSetupBlockingReasons({
    def: variantOk ? def : null,
    picks: picksForValidation,
    variantPending: hasVariantFork && !variantKey,
    knownLanguages: blockedLanguageNames,
  })
  // When variant not yet chosen, helper returns only the variant line (def is null).
  // After variant, list every open fork (languages + gear + OR + partial traits…).
  const canConfirm = Boolean(effectiveEntry) && blockingReasons.length === 0
  const v2Inline = inline && typeof document !== 'undefined' && isV2Enabled()
  const confirmKey = `${effectiveEntry?.id ?? ''}|${variantKey ?? ''}|${JSON.stringify(picksDraft)}`
  const lastConfirmKey = useRef('')

  const confirmBackground = () => {
    if (!canConfirm || !def || !effectiveEntry) return
    onConfirm({
      entry: effectiveEntry,
      def,
      picks: picksForValidation,
    })
  }

  useEffect(() => {
    if (!v2Inline || !canConfirm) return
    if (lastConfirmKey.current === confirmKey) return
    lastConfirmKey.current = confirmKey
    confirmBackground()
    resetCreateDetailScroll()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-apply complete background picks in the v2 panel
  }, [v2Inline, canConfirm, confirmKey])

  if (!root) return null

  const fixedSkills = (def?.skillProficiencies ?? [])
    .map((key) => skillLabel(key))
    .join(', ')
  const fixedTools = (def?.toolProficiencies ?? []).join(', ')
  const fixedLangs = (def?.languages ?? []).join(', ')

  const body = (
      <Stack gap={14}>
        <Text tone="muted">
          Сначала вариант (если есть), затем механика и таблицы из книги. Черты/идеалы можно
          пропустить. Смена предыстории отзовёт пакет.
        </Text>

        {hasVariantFork ? (
          <Field label="Вариант предыстории" hint="Как подраса у расы — выбираешь в попапе">
            <div className="chip-row">
              <button
                type="button"
                className={`sheet-chip${variantKey === KEEP_ROOT ? ' is-on' : ''}`}
                onClick={() => setVariantKey(KEEP_ROOT)}
              >
                {root.name_ru} (базовый)
              </button>
              {variants.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`sheet-chip${variantKey === row.id ? ' is-on' : ''}`}
                  onClick={() => setVariantKey(row.id)}
                >
                  {row.name_ru}
                </button>
              ))}
            </div>
          </Field>
        ) : null}

        {def && effectiveEntry ? (
          <>
            {def.notesRu ? <Text tone="muted">{def.notesRu}</Text> : null}

            {(fixedSkills || fixedTools || fixedLangs) && (
              <Text>
                {[
                  fixedSkills ? `Навыки: ${fixedSkills}` : null,
                  fixedTools ? `Инструменты: ${fixedTools}` : null,
                  fixedLangs ? `Языки: ${fixedLangs}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            )}

            {def.featureNameRu ? (
              <Field label={`Умение: ${def.featureNameRu}`}>
                <Text tone="muted">{def.featureTextRu || '—'}</Text>
                {def.featNoteRu ? <Text tone="muted">{def.featNoteRu}</Text> : null}
              </Field>
            ) : null}

            {choiceTables.map((table) => {
              const picked = choiceTablePicks[table.id] ?? []
              return (
                <Field
                  key={table.id}
                  label={`${table.labelRu} (${picked.length}/${table.count})`}
                >
                  <ChipList
                    options={table.options}
                    selected={picked}
                    block={table.options.some((row) => row.length > 48)}
                    onToggle={(option) => toggleChoice(table.id, option, table.count)}
                  />
                </Field>
              )
            })}

            {skillNeed > 0 ? (
              <Field label={`Навыки на выбор (${skills.length}/${skillNeed})`}>
                <div className="chip-row">
                  {skillOptions.map((key) => {
                    const on = skills.includes(key)
                    if (inline && typeof document !== 'undefined' && isV2Enabled()) {
                      return (
                        <ToggleChip
                          key={key}
                          main={skillLabel(key)}
                          checked={on}
                          onChange={() => toggleSkill(key)}
                        />
                      )
                    }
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

            {def.houseAgent ? (
              <Field label="Дом" hint="Сначала дом, затем инструменты этой строки таблицы.">
                <div className="chip-row">
                  {HOUSE_AGENT_ROWS.map((row) => {
                    const on = houseLabel === row.labelRu
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => {
                          setChoiceTablePicks((prev) => ({
                            ...prev,
                            [HOUSE_CHOICE_TABLE_ID]: [row.labelRu],
                          }))
                          setTools([...row.fixed])
                        }}
                      >
                        {row.labelRu}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {def.houseAgent && house ? (
              <Text>
                Инструменты дома {house.labelRu}: {house.fixed.join(', ')}
                {house.chooseFrom ? ' и один на выбор' : ''}
              </Text>
            ) : null}

            {def.navigatorOrLanguage ? (
              <Field
                label="Владение купца"
                hint="Инструменты навигатора или ещё один язык вместо них."
              >
                <div className="chip-row">
                  {[NAVIGATOR_TOOLS, EXTRA_LANGUAGE].map((option) => {
                    const on = navigatorFork === option
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() => {
                          setChoiceTablePicks((prev) => ({
                            ...prev,
                            [NAVIGATOR_OR_LANGUAGE_ID]: [option],
                          }))
                          setTools(option === NAVIGATOR_TOOLS ? [NAVIGATOR_TOOLS] : [])
                          setLanguages([])
                        }}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {toolNeed > 0 && toolOptions.length > 0 ? (
              <Field label={`Инструменты на выбор (${Math.min(tools.length, toolNeed)}/${toolNeed})`}>
                <div className="chip-row">
                  {toolOptions.map((name) => {
                    const on = tools.includes(name)
                    if (inline && typeof document !== 'undefined' && isV2Enabled()) {
                      return (
                        <ToggleChip
                          key={name}
                          main={name}
                          checked={on}
                          onChange={() => toggleTool(name)}
                        />
                      )
                    }
                    return (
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

            {langNeed > 0 ? (
              <Field
                label={`Языки на выбор (${languages.length}/${langNeed})`}
                hint={
                  def.languagesChooseNoteRu ??
                  (blockedLanguages.size > 0
                    ? 'Серые — уже с расы. Общий не в списке: он есть у всех.'
                    : 'Общий не в списке: он есть у всех.')
                }
              >
                <div className="chip-row">
                  {languageOptions.map((name) => {
                    const blocked = blockedLanguages.has(normLang(name))
                    const on = !blocked && languages.includes(name)
                    if (inline && typeof document !== 'undefined' && isV2Enabled()) {
                      return (
                        <ToggleChip
                          key={name}
                          main={`${name}${blocked ? ' · уже есть' : ''}`}
                          checked={on}
                          disabled={blocked}
                          title={blocked ? 'Уже есть с расы' : undefined}
                          onChange={() => toggleLanguage(name)}
                        />
                      )
                    }
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={blocked}
                        title={blocked ? 'Уже есть с расы' : undefined}
                        className={`sheet-chip${on ? ' is-on' : ''}${blocked ? ' is-blocked' : ''}`}
                        onClick={() => toggleLanguage(name)}
                      >
                        {name}
                        {blocked ? ' · уже есть' : ''}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ) : null}

            {equipmentPackages.length > 0 ? (
              <Field
                label="Снаряжение предыстории"
                hint={def.equipmentNoteRu ?? undefined}
              >
                <Stack gap={8}>
                  {equipmentPackages.map((pack) => {
                    const on = equipmentPackageId === pack.id
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        style={{ display: 'block', width: '100%', textAlign: 'left' }}
                        onClick={() => setEquipmentPackageId(pack.id)}
                      >
                        <strong>{pack.labelRu}</strong>
                        <div style={{ opacity: 0.85, fontWeight: 400 }}>{pack.summary}</div>
                      </button>
                    )
                  })}
                  <button
                    type="button"
                    className={`sheet-chip${equipmentPackageId === 'skip' ? ' is-on' : ''}`}
                    style={{ display: 'block', width: '100%', textAlign: 'left' }}
                    onClick={() => {
                      setEquipmentPackageId('skip')
                      setEquipmentOrPicks({})
                    }}
                  >
                    <strong>Без снаряжения</strong>
                    <div style={{ opacity: 0.85, fontWeight: 400 }}>
                      Куплю снаряжение за золото / заполню сам
                    </div>
                  </button>
                </Stack>
              </Field>
            ) : null}

            {orNeed.map((choice) => (
              <Field key={choice.id} label={`Снаряжение: ${choice.labelRu}`}>
                <div className="chip-row">
                  {choice.options.map((option) => {
                    const on = equipmentOrPicks[choice.id] === option
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`sheet-chip${on ? ' is-on' : ''}`}
                        onClick={() =>
                          setEquipmentOrPicks((prev) => ({
                            ...prev,
                            [choice.id]: option,
                          }))
                        }
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              </Field>
            ))}

            {hasRp ? (
              <Stack gap={12}>
                <Text>
                  <strong>Персонализация</strong>
                  <span style={{ opacity: 0.8 }}> — по желанию</span>
                </Text>

                {traitNeed > 0 ? (
                  <Field
                    label={`Черты характера (${personalityTraits.length}/${traitNeed})`}
                  >
                    <ChipList
                      options={def.personalityTraits}
                      selected={personalityTraits}
                      onToggle={toggleTrait}
                      block
                    />
                  </Field>
                ) : null}

                {def.ideals.length > 0 ? (
                  <Field label="Идеал">
                    <ChipList
                      options={def.ideals}
                      selected={ideal ? [ideal] : []}
                      onToggle={(value) =>
                        setIdeal((prev) => (prev === value ? null : value))
                      }
                      block
                    />
                  </Field>
                ) : null}

                {def.bonds.length > 0 ? (
                  <Field label="Привязанность">
                    <ChipList
                      options={def.bonds}
                      selected={bond ? [bond] : []}
                      onToggle={(value) =>
                        setBond((prev) => (prev === value ? null : value))
                      }
                      block
                    />
                  </Field>
                ) : null}

                {def.flaws.length > 0 ? (
                  <Field label="Слабость">
                    <ChipList
                      options={def.flaws}
                      selected={flaw ? [flaw] : []}
                      onToggle={(value) =>
                        setFlaw((prev) => (prev === value ? null : value))
                      }
                      block
                    />
                  </Field>
                ) : null}
              </Stack>
            ) : null}
          </>
        ) : null}

        {blockingReasons.length > 0 ? (
          <Stack gap={4}>
            {blockingReasons.map((reason) => (
              <Text key={reason} tone="danger">
                {reason}
              </Text>
            ))}
          </Stack>
        ) : null}
        {inline && !v2Inline ? (
          <Button disabled={!canConfirm} onClick={confirmBackground}>
            Применить
          </Button>
        ) : null}
      </Stack>
  )

  if (inline) {
    if (!open) return null
    return body
  }

  return (
    <Dialog
      open={open}
      title={`${(effectiveEntry ?? root).name_ru}: настройка предыстории`}
      primaryLabel="Применить"
      secondaryLabel="Отмена"
      size="wide"
      primaryDisabled={!canConfirm}
      onPrimary={confirmBackground}
      onSecondary={onClose}
    >
      {body}
    </Dialog>
  )
}

type HomebrewBackgroundDialogProps = {
  open: boolean
  initialName?: string
  onConfirm: (name: string) => void
  onClose: () => void
}

export function HomebrewBackgroundDialog({
  open,
  initialName = '',
  onConfirm,
  onClose,
}: HomebrewBackgroundDialogProps) {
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
      title="Хомбрю-предыстория"
      primaryLabel="Применить"
      secondaryLabel="Отмена"
      primaryDisabled={!canConfirm}
      onPrimary={() => {
        if (!canConfirm) return
        onConfirm(trimmed)
      }}
      onSecondary={onClose}
    >
      <Stack gap={12}>
        <Text tone="muted">
          Своя предыстория: только название на листе. Владения и таблицы задаёшь сам.
        </Text>
        <Field label="Название на листе">
          <Input
            value={name}
            placeholder="Название предыстории"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        {!canConfirm ? <Text tone="muted">Введи название предыстории.</Text> : null}
      </Stack>
    </Dialog>
  )
}

export { emptyBackgroundPicks }
