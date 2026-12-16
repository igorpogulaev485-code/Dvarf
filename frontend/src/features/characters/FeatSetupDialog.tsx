import { useCallback, useEffect, useMemo, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import { listCatalogEntries, type CatalogEntry } from '../../shared/api/catalog'
import {
  buildAppliedFeatPackage,
  commonLanguageOptions,
  emptyFeatPicks,
  featGrantDefFromCatalog,
  featPrerequisitesUnmet,
  resolveEnumMultiCount,
  spellOneOptionsForPicks,
  validateFeatGrantPicks,
  type AbilityKey,
  type ArmorProfKey,
  type FeatGrantDef,
  type FeatGrantPicks,
  type FeatGrantsPackage,
  type FeatSpellCatalogRow,
  type OwnedFeatEnumSnapshot,
} from '../../shared/dnd/featGrants'
import { CatalogCombobox } from '../catalog'
import {
  featAllowedByLobby,
  featComboboxLabel,
} from '../../shared/dnd/featPickerFilter'
import {
  artisanToolChoices,
  eldritchAdeptInvocationOptions,
  fightingInitiateStyleOptions,
  skillToolQuota,
  toolAlreadyKnown,
  visibleLanguageChoices,
  visibleSkillChoices,
  type FeatChoiceListContext,
} from '../../shared/dnd/featChoiceLists'
import { ABILITY_LABELS, SKILL_DEFS } from './sheetTypes'
import { Button, Dialog, Field, Stack, Text } from '../../ui'

const SPELL_CATALOG_TIMEOUT_MS = 8000

let bundledSpells2014: Promise<CatalogEntry[]> | null = null

function loadBundledSpells2014(): Promise<CatalogEntry[]> {
  if (!bundledSpells2014) {
    bundledSpells2014 = fetch('/spells-2014.json')
      .then(async (response) => {
        const contentType = response.headers.get('content-type') || ''
        if (!response.ok || contentType.includes('text/html')) {
          throw new Error('bundled spells missing')
        }
        const data = (await response.json()) as unknown
        if (!Array.isArray(data)) throw new Error('bundled spells shape')
        return data as CatalogEntry[]
      })
      .catch((err: unknown) => {
        bundledSpells2014 = null
        throw err
      })
  }
  return bundledSpells2014
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (err: unknown) => {
        window.clearTimeout(timer)
        reject(err)
      },
    )
  })
}

export type FeatSetupResult = {
  entry: CatalogEntry
  def: FeatGrantDef
  picks: FeatGrantPicks
  applied: FeatGrantsPackage
}

type FeatSetupDialogProps = {
  open: boolean
  edition: RulesEdition
  title?: string
  abilities: Record<AbilityKey, number>
  armor: Partial<Record<ArmorProfKey, boolean>>
  hasSpellcasting: boolean
  /** Race or feat spells. Class-only feats still use hasSpellcasting. */
  hasAnySpellcasting?: boolean
  hasMartialWeapons?: boolean
  raceSlug?: string | null
  raceParentSlug?: string | null
  size?: string | null
  characterLevel?: number
  /** Already taken feat slugs (optional soft filter + prereq checks). */
  takenSlugs?: string[]
  classSlugs?: string[]
  backgroundSlug?: string | null
  ownedFeatEnums?: OwnedFeatEnumSnapshot[]
  /** Skill keys the character is already proficient in (expertise picker). */
  proficientSkills?: string[]
  /** Lock picker to one feat (background / race grant). */
  forcedSlug?: string | null
  /** Limit the picker to these slugs (background feat choice). */
  allowedSlugs?: string[] | null
  /** Prefill enum choices after the feat is selected (e.g. Strixhaven college). */
  presetEnumIds?: Record<string, string> | null
  /** Prefill selection when opening from a catalog card (create pipeline). */
  initialEntry?: CatalogEntry | null
  /** Lobby books. Null or omitted: no book cut (character outside a lobby). */
  allowedSources?: string[] | null
  /** UA feats. Hidden unless a lobby switch allows them. */
  allowUa?: boolean
  knownLanguages?: string[]
  knownTools?: string[]
  takenFightingStyles?: string[]
  knownSpellSlugs?: string[]
  pactBoon?: string | null
  ownedInvocationIds?: string[]
  onConfirm: (result: FeatSetupResult) => void
  onClose: () => void
}

export function FeatSetupDialog({
  open,
  edition,
  title = 'Выбор черты',
  abilities,
  armor,
  hasSpellcasting,
  hasAnySpellcasting,
  hasMartialWeapons = false,
  raceSlug = null,
  raceParentSlug = null,
  size = null,
  characterLevel = 1,
  takenSlugs = [],
  classSlugs = [],
  backgroundSlug = null,
  ownedFeatEnums = [],
  proficientSkills = [],
  forcedSlug = null,
  allowedSlugs = null,
  presetEnumIds = null,
  initialEntry = null,
  allowedSources = null,
  allowUa = false,
  knownLanguages = [],
  knownTools = [],
  takenFightingStyles = [],
  knownSpellSlugs = [],
  pactBoon = null,
  ownedInvocationIds = [],
  onConfirm,
  onClose,
}: FeatSetupDialogProps) {
  const [selected, setSelected] = useState<CatalogEntry | null>(null)
  const [value, setValue] = useState('')
  const [picks, setPicks] = useState<FeatGrantPicks>(emptyFeatPicks())
  const [customTool, setCustomTool] = useState('')
  const [customWeapon, setCustomWeapon] = useState('')
  const [customLanguage, setCustomLanguage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [spellCatalog, setSpellCatalog] = useState<FeatSpellCatalogRow[]>([])
  const [spellQueryByChoice, setSpellQueryByChoice] = useState<
    Record<string, string>
  >({})
  const [choiceFeats, setChoiceFeats] = useState<CatalogEntry[]>([])

  const def = useMemo(
    () =>
      selected
        ? featGrantDefFromCatalog({
            slug: selected.slug,
            nameRu: selected.name_ru,
            data: selected.data,
          })
        : null,
    [selected],
  )

  const needsSpellCatalog = useMemo(
    () =>
      Boolean(
        def?.choices.some(
          (choice) =>
            choice.type === 'spell_one' && Boolean(choice.optionsFrom),
        ),
      ),
    [def],
  )

  useEffect(() => {
    if (!open || !needsSpellCatalog) return
    let cancelled = false
    ;(async () => {
      try {
        const rows = await withTimeout(
          listCatalogEntries({ kind: 'spell', edition }),
          SPELL_CATALOG_TIMEOUT_MS,
        )
        if (cancelled) return
        if (rows.length) {
          setSpellCatalog(
            rows.map((row) => ({
              slug: row.slug,
              name_ru: row.name_ru,
              data: row.data,
            })),
          )
          return
        }
      } catch {
        /* fall through to bundled */
      }
      try {
        const bundled = await loadBundledSpells2014()
        if (cancelled) return
        setSpellCatalog(
          bundled.map((row) => ({
            slug: row.slug,
            name_ru: row.name_ru,
            data: row.data,
          })),
        )
      } catch {
        if (!cancelled) setSpellCatalog([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, needsSpellCatalog, edition])

  const prereqContext = useMemo(
    () => ({
      abilities,
      armor,
      hasSpellcasting,
      hasAnySpellcasting,
      hasMartialWeapons,
      raceSlug,
      raceParentSlug,
      size,
      characterLevel,
      ownedFeatSlugs: takenSlugs,
      classSlugs,
      backgroundSlug,
      ownedFeatEnums,
    }),
    [
      abilities,
      armor,
      hasSpellcasting,
      hasAnySpellcasting,
      hasMartialWeapons,
      raceSlug,
      raceParentSlug,
      size,
      characterLevel,
      takenSlugs,
      classSlugs,
      backgroundSlug,
      ownedFeatEnums,
    ],
  )

  const allowedSlugSet = useMemo(() => {
    if (!allowedSlugs?.length) return null
    return new Set(allowedSlugs.map((slug) => slug.trim()).filter(Boolean))
  }, [allowedSlugs])

  const filterEligibleFeat = useCallback(
    (entry: CatalogEntry) => {
      if (forcedSlug) return entry.slug === forcedSlug
      if (allowedSlugSet && !allowedSlugSet.has(entry.slug)) return false
      if (!featAllowedByLobby(entry.source, { allowedSources, allowUa })) return false
      if (takenSlugs.includes(entry.slug)) return false
      if (allowedSlugSet) return true
      const entryDef = featGrantDefFromCatalog({
        slug: entry.slug,
        nameRu: entry.name_ru,
        data: entry.data,
      })
      if (!entryDef) return false
      return featPrerequisitesUnmet(entryDef, prereqContext) == null
    },
    [forcedSlug, allowedSlugSet, takenSlugs, prereqContext, allowedSources, allowUa],
  )

  useEffect(() => {
    if (!open) return
    const seed =
      initialEntry &&
      (!forcedSlug || initialEntry.slug === forcedSlug)
        ? initialEntry
        : null
    setSelected(seed)
    setValue(seed?.name_ru ?? '')
    setPicks(emptyFeatPicks())
    setCustomTool('')
    setCustomWeapon('')
    setCustomLanguage('')
    setError(null)
    setChoiceFeats([])
  }, [open, initialEntry, forcedSlug])

  useEffect(() => {
    if (!open) return
    const lockSlug =
      forcedSlug?.trim() ||
      (allowedSlugs?.length === 1 ? allowedSlugs[0]?.trim() : '') ||
      ''
    if (!lockSlug && !(allowedSlugs && allowedSlugs.length > 1)) return
    let cancelled = false
    listCatalogEntries({ kind: 'feat', edition })
      .then((rows) => {
        if (cancelled) return
        if (allowedSlugs && allowedSlugs.length > 1) {
          const wanted = new Set(allowedSlugs)
          setChoiceFeats(
            [...rows]
              .filter(
                (row) => wanted.has(row.slug) && !takenSlugs.includes(row.slug),
              )
              .sort((a, b) => a.name_ru.localeCompare(b.name_ru, 'ru')),
          )
        }
        if (!lockSlug) return
        const hit = rows.find((row) => row.slug === lockSlug) ?? null
        if (!hit) return
        setSelected((prev) => (prev?.slug === lockSlug ? prev : hit))
        setValue(hit.name_ru)
      })
      .catch(() => {
        if (!cancelled) setChoiceFeats([])
      })
    return () => {
      cancelled = true
    }
  }, [open, forcedSlug, allowedSlugs, edition, takenSlugs.join('|')])

  useEffect(() => {
    const next = emptyFeatPicks()
    if (presetEnumIds) {
      next.enumIds = { ...presetEnumIds }
    }
    setPicks(next)
    setError(null)
  }, [selected?.id, presetEnumIds])

  const languageNeed =
    def?.choices.find((choice) => choice.type === 'languages')?.count ?? 0
  const skillToolChoice = def?.choices.find((choice) => choice.type === 'skill_or_tool')
  const skillToolNeed = skillToolChoice?.type === 'skill_or_tool' ? skillToolChoice.count : 0
  const skillToolQuotaNow =
    skillToolChoice?.type === 'skill_or_tool' ? skillToolQuota(skillToolChoice) : null
  const weaponNeed =
    def?.choices.find((choice) => choice.type === 'weapons')?.count ?? 0
  const choiceListContext: FeatChoiceListContext = {
    proficientSkills,
    knownLanguages,
    knownTools,
    takenFightingStyles,
    classSlugs,
    characterLevel,
    knownSpellSlugs,
    pactBoon,
    ownedInvocationIds,
    allowedSources,
  }

  function setAbilityPick(choiceId: string, key: AbilityKey) {
    setError(null)
    setPicks((prev) => ({
      ...prev,
      abilityKeys: { ...prev.abilityKeys, [choiceId]: key },
    }))
  }

  function setEnumPick(choiceId: string, optionId: string) {
    setError(null)
    setPicks((prev) => ({
      ...prev,
      enumIds: { ...prev.enumIds, [choiceId]: optionId },
    }))
  }

  function toggleEnumList(choiceId: string, optionId: string, need: number) {
    setError(null)
    setPicks((prev) => {
      const current = prev.enumLists[choiceId] ?? []
      if (current.includes(optionId)) {
        return {
          ...prev,
          enumLists: {
            ...prev.enumLists,
            [choiceId]: current.filter((id) => id !== optionId),
          },
        }
      }
      if (current.length >= need) {
        // Full multi-select: ignore new pick until user deselects one.
        return prev
      }
      return {
        ...prev,
        enumLists: {
          ...prev.enumLists,
          [choiceId]: [...current, optionId],
        },
      }
    })
  }

  function toggleExpertise(skillKey: string, need: number) {
    setError(null)
    setPicks((prev) => {
      if (prev.expertiseSkills.includes(skillKey)) {
        return {
          ...prev,
          expertiseSkills: prev.expertiseSkills.filter((key) => key !== skillKey),
        }
      }
      if (prev.expertiseSkills.length >= need) {
        return prev
      }
      return { ...prev, expertiseSkills: [...prev.expertiseSkills, skillKey] }
    })
  }

  function toggleLanguage(name: string) {
    setError(null)
    setPicks((prev) => {
      if (prev.languages.includes(name)) {
        return { ...prev, languages: prev.languages.filter((row) => row !== name) }
      }
      if (knownLanguages.some((known) => known.trim().toLowerCase() === name.trim().toLowerCase())) {
        return prev
      }
      if (prev.languages.length >= languageNeed) {
        return prev
      }
      return { ...prev, languages: [...prev.languages, name] }
    })
  }

  function toggleSkill(key: string) {
    setError(null)
    setPicks((prev) => {
      if (prev.skills.includes(key)) {
        return { ...prev, skills: prev.skills.filter((row) => row !== key) }
      }
      if (skillToolQuotaNow?.skillCount != null) {
        if (prev.skills.length >= skillToolQuotaNow.skillCount) return prev
      } else {
        const total = prev.skills.length + prev.tools.length
        if (total >= skillToolNeed) return prev
      }
      return { ...prev, skills: [...prev.skills, key] }
    })
  }

  function addTool() {
    const name = customTool.trim()
    if (!name) return
    setError(null)
    setPicks((prev) => {
      if (prev.tools.some((row) => row.toLowerCase() === name.toLowerCase())) {
        return prev
      }
      if (toolAlreadyKnown(name, knownTools)) return prev
      if (skillToolQuotaNow?.toolCount != null) {
        if (prev.tools.length >= skillToolQuotaNow.toolCount) return prev
      } else {
        const total = prev.skills.length + prev.tools.length
        if (total >= skillToolNeed) return prev
      }
      return { ...prev, tools: [...prev.tools, name] }
    })
    setCustomTool('')
  }

  function addWeapon() {
    const name = customWeapon.trim()
    if (!name) return
    setError(null)
    setPicks((prev) => {
      if (prev.weapons.some((row) => row.toLowerCase() === name.toLowerCase())) {
        return prev
      }
      if (prev.weapons.length >= weaponNeed) {
        return prev
      }
      return { ...prev, weapons: [...prev.weapons, name] }
    })
    setCustomWeapon('')
  }

  function addLanguageCustom() {
    const name = customLanguage.trim()
    if (!name) return
    toggleLanguage(name)
    setCustomLanguage('')
  }

  function confirm() {
    if (!selected || !def) return
    const check = validateFeatGrantPicks({
      def,
      picks,
      abilities,
      armor,
      hasSpellcasting,
      hasAnySpellcasting,
      hasMartialWeapons,
      raceSlug,
      raceParentSlug,
      size,
      characterLevel,
      ownedFeatSlugs: takenSlugs,
      classSlugs,
      backgroundSlug,
      ownedFeatEnums,
      proficientSkills,
      spellCatalog,
      knownLanguages,
      knownTools,
      takenFightingStyles,
      knownSpellSlugs,
      pactBoon,
      ownedInvocationIds,
      allowedSources,
    })
    if (check) {
      setError(check)
      return
    }
    onConfirm({
      entry: selected,
      def,
      picks,
      applied: buildAppliedFeatPackage({
        def,
        picks,
        characterLevel,
        proficientSkills,
        spellCatalog,
      }),
    })
  }

  return (
    <Dialog
      open={open}
      title={title}
      primaryLabel="Взять черту"
      secondaryLabel="Отмена"
      size="wide"
      onPrimary={confirm}
      onSecondary={onClose}
      primaryDisabled={!selected || !def}
    >
      <Stack gap={14}>
        <Text tone="muted">
          {forcedSlug
            ? title === 'Черта предыстории'
              ? 'Черта предыстории выдаётся сразу. Если у черты есть выбор — заполни его.'
              : 'Черта зафиксирована. Если у неё есть выбор — заполни его.'
            : allowedSlugSet
              ? 'Выбери одну черту из списка предыстории, затем её внутренние опции.'
              : 'Только доступные тебе черты (требования уже отфильтрованы). Гранты — на лист.'}
        </Text>

        {forcedSlug ? (
          <Text>
            {selected ? selected.name_ru : 'Загружаю черту предыстории…'}
          </Text>
        ) : allowedSlugSet && allowedSlugs && allowedSlugs.length > 1 ? (
          <Field label="Черта">
            <div className="chip-row" role="group">
              {(choiceFeats.length
                ? choiceFeats
                : allowedSlugs.map((slug) => ({ slug, name_ru: slug }))
              ).map((row) => (
                <Button
                  key={row.slug}
                  type="button"
                  variant={selected?.slug === row.slug ? 'primary' : 'ghost'}
                  onClick={() => {
                    const entry =
                      choiceFeats.find((item) => item.slug === row.slug) ?? null
                    if (!entry) return
                    setSelected(entry)
                    setValue(entry.name_ru)
                    setError(null)
                  }}
                >
                  {row.name_ru}
                </Button>
              ))}
            </div>
          </Field>
        ) : (
          <Field label="Черта">
            <CatalogCombobox
              kind="feat"
              edition={edition}
              value={value}
              placeholder="Начни вводить название…"
              filterEntry={filterEligibleFeat}
            optionLabel={(entry) => featComboboxLabel(entry.name_ru, entry.source)}
              onChange={(next, entry) => {
                setValue(next)
                setSelected(entry)
              }}
            />
          </Field>
        )}
        {forcedSlug && !selected ? (
          <Text tone="muted">Черта ещё не найдена в справочнике.</Text>
        ) : null}

        {def ? (
          <>
            {def.prerequisitesRu ? (
              <Text tone="muted">Требования: {def.prerequisitesRu}</Text>
            ) : null}
            {def.fixedGrants.summaryRu ? (
              <Text>{def.fixedGrants.summaryRu}</Text>
            ) : null}
            {def.fixedGrants.benefitsRu ? (
              <Text tone="muted">{def.fixedGrants.benefitsRu}</Text>
            ) : null}

            {def.choices.map((choice) => {
              if (choice.type === 'ability_one') {
                const current = picks.abilityKeys[choice.id]
                return (
                  <Field key={choice.id} label={choice.label_ru}>
                    <div className="chip-row" role="group">
                      {choice.from.map((key) => (
                        <Button
                          key={key}
                          type="button"
                          variant={current === key ? 'primary' : 'ghost'}
                          onClick={() => setAbilityPick(choice.id, key)}
                        >
                          {ABILITY_LABELS[key]} {abilities[key]}
                          {choice.amount ? ` (+${choice.amount})` : ''}
                        </Button>
                      ))}
                    </div>
                  </Field>
                )
              }
              if (choice.type === 'enum') {
                const current = picks.enumIds[choice.id]
                const options =
                  def.slug === 'fighting_initiate' && choice.id === 'style'
                    ? fightingInitiateStyleOptions(choiceListContext)
                    : choice.options
                return (
                  <Field key={choice.id} label={choice.label_ru}>
                    <div className="chip-row" role="group">
                      {options.map((opt) => (
                        <Button
                          key={opt.id}
                          type="button"
                          variant={current === opt.id ? 'primary' : 'ghost'}
                          onClick={() => {
                            setError(null)
                            // Clear dependent spell_one picks when list/college changes.
                            setPicks((prev) => {
                              const nextEnum = { ...prev.enumIds, [choice.id]: opt.id }
                              const clearedSpellIds: string[] = []
                              for (const row of def.choices) {
                                if (
                                  row.type === 'spell_one' &&
                                  row.filterEnum === choice.id
                                ) {
                                  delete nextEnum[row.id]
                                  clearedSpellIds.push(row.id)
                                }
                              }
                              if (clearedSpellIds.length) {
                                setSpellQueryByChoice((qPrev) => {
                                  const next = { ...qPrev }
                                  for (const id of clearedSpellIds) delete next[id]
                                  return next
                                })
                              }
                              return { ...prev, enumIds: nextEnum }
                            })
                          }}
                        >
                          {opt.label_ru}
                        </Button>
                      ))}
                    </div>
                  </Field>
                )
              }
              if (choice.type === 'spell_one') {
                const options = spellOneOptionsForPicks(
                  choice,
                  picks.enumIds,
                  spellCatalog,
                )
                const current = picks.enumIds[choice.id]
                if (choice.filterEnum && !picks.enumIds[choice.filterEnum]) {
                  return (
                    <Text key={choice.id} tone="muted">
                      {choice.label_ru}: сначала выбери список / колледж выше.
                    </Text>
                  )
                }
                if (
                  choice.optionsFrom &&
                  !spellCatalog.length &&
                  !choice.options.length
                ) {
                  return (
                    <Text key={choice.id} tone="muted">
                      {choice.label_ru}: загружаю список заклинаний…
                    </Text>
                  )
                }
                const query = (spellQueryByChoice[choice.id] ?? '')
                  .trim()
                  .toLowerCase()
                const visible = query
                  ? options.filter(
                      (opt) =>
                        opt.label_ru.toLowerCase().includes(query) ||
                        opt.id.toLowerCase().includes(query),
                    )
                  : options
                return (
                  <Field key={choice.id} label={choice.label_ru}>
                    {options.length > 12 ? (
                      <input
                        value={spellQueryByChoice[choice.id] ?? ''}
                        onChange={(event) =>
                          setSpellQueryByChoice((prev) => ({
                            ...prev,
                            [choice.id]: event.target.value,
                          }))
                        }
                        placeholder="Поиск заклинания…"
                        style={{ marginBottom: 8, width: '100%' }}
                      />
                    ) : null}
                    <div className="chip-row" role="group">
                      {visible.map((opt) => (
                        <Button
                          key={opt.id}
                          type="button"
                          variant={current === opt.id ? 'primary' : 'ghost'}
                          onClick={() => setEnumPick(choice.id, opt.id)}
                        >
                          {opt.label_ru}
                        </Button>
                      ))}
                    </div>
                    {options.length > 12 ? (
                      <Text tone="muted">
                        {visible.length}/{options.length}
                        {current
                          ? ` · выбрано: ${
                              options.find((o) => o.id === current)?.label_ru ??
                              current
                            }`
                          : ''}
                      </Text>
                    ) : null}
                  </Field>
                )
              }
              if (choice.type === 'enum_multi') {
                const need = resolveEnumMultiCount(choice, characterLevel)
                const selectedIds = picks.enumLists[choice.id] ?? []
                const options =
                  def.slug === 'eldritch_adept' && choice.id === 'invocation'
                    ? eldritchAdeptInvocationOptions(choiceListContext)
                    : choice.options
                return (
                  <Field
                    key={choice.id}
                    label={`${choice.label_ru} (${selectedIds.length}/${need})`}
                  >
                    <div className="chip-row" role="group">
                      {options.map((opt) => (
                        <Button
                          key={opt.id}
                          type="button"
                          variant={selectedIds.includes(opt.id) ? 'primary' : 'ghost'}
                          onClick={() => toggleEnumList(choice.id, opt.id, need)}
                        >
                          {opt.label_ru}
                        </Button>
                      ))}
                    </div>
                  </Field>
                )
              }
              if (choice.type === 'expertise') {
                const owned = new Set([...proficientSkills, ...picks.skills])
                const options = SKILL_DEFS.filter((skill) => owned.has(skill.key))
                return (
                  <Field
                    key={choice.id}
                    label={`${choice.label_ru} (${picks.expertiseSkills.length}/${choice.count})`}
                  >
                    {options.length ? (
                      <div className="chip-row" role="group">
                        {options.map((skill) => (
                          <Button
                            key={skill.key}
                            type="button"
                            variant={
                              picks.expertiseSkills.includes(skill.key)
                                ? 'primary'
                                : 'ghost'
                            }
                            onClick={() => toggleExpertise(skill.key, choice.count)}
                          >
                            {skill.label}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <Text tone="muted">
                        Сначала возьми владение навыком (выше) или отметь навыки на листе.
                      </Text>
                    )}
                  </Field>
                )
              }
              if (choice.type === 'languages') {
                return (
                  <Field
                    key={choice.id}
                    label={`${choice.label_ru} (${picks.languages.length}/${choice.count})`}
                  >
                    <div className="chip-row" role="group">
                      {visibleLanguageChoices(commonLanguageOptions(), knownLanguages).map((name) => (
                        <Button
                          key={name}
                          type="button"
                          variant={picks.languages.includes(name) ? 'primary' : 'ghost'}
                          onClick={() => toggleLanguage(name)}
                        >
                          {name}
                        </Button>
                      ))}
                    </div>
                    <div className="chip-row" style={{ marginTop: 8 }}>
                      <input
                        value={customLanguage}
                        onChange={(event) => setCustomLanguage(event.target.value)}
                        placeholder="Свой язык"
                      />
                      <Button type="button" variant="ghost" onClick={addLanguageCustom}>
                        Добавить
                      </Button>
                    </div>
                  </Field>
                )
              }
              if (choice.type === 'skill_or_tool') {
                const quota = skillToolQuota(choice)
                const skillsOnly = quota.skillCount != null && (quota.toolCount ?? 0) === 0
                const toolsOnly = quota.toolCount != null && (quota.skillCount ?? 0) === 0
                const skillChoices = visibleSkillChoices(proficientSkills)
                const artisanChoices = toolsOnly ? artisanToolChoices(knownTools) : []
                const picked = skillsOnly
                  ? picks.skills.length
                  : toolsOnly
                    ? picks.tools.length
                    : picks.skills.length + picks.tools.length
                const need = skillsOnly
                  ? quota.skillCount ?? choice.count
                  : toolsOnly
                    ? quota.toolCount ?? choice.count
                    : choice.count
                return (
                  <Field
                    key={choice.id}
                    label={`${choice.label_ru} (${picked}/${need})`}
                  >
                    {toolsOnly ? null : (
                      <div className="chip-row" role="group">
                        {skillChoices.map((skill) => (
                          <Button
                            key={skill.key}
                            type="button"
                            variant={picks.skills.includes(skill.key) ? 'primary' : 'ghost'}
                            onClick={() => toggleSkill(skill.key)}
                          >
                            {skill.label}
                          </Button>
                        ))}
                      </div>
                    )}
                    {skillsOnly ? null : (
                      <div className="chip-row" style={{ marginTop: toolsOnly ? 0 : 8 }}>
                        {artisanChoices.map((tool) => (
                          <Button
                            key={tool}
                            type="button"
                            variant={picks.tools.includes(tool) ? 'primary' : 'ghost'}
                            onClick={() => {
                              setError(null)
                              setPicks((prev) => {
                                if (prev.tools.includes(tool)) {
                                  return { ...prev, tools: prev.tools.filter((row) => row !== tool) }
                                }
                                if ((quota.toolCount ?? choice.count) <= prev.tools.length) return prev
                                return { ...prev, tools: [...prev.tools, tool] }
                              })
                            }}
                          >
                            {tool}
                          </Button>
                        ))}
                        {picks.tools
                          .filter((tool) => !artisanChoices.includes(tool))
                          .map((tool) => (
                            <Button
                              key={tool}
                              type="button"
                              variant="primary"
                              onClick={() =>
                                setPicks((prev) => ({
                                  ...prev,
                                  tools: prev.tools.filter((row) => row !== tool),
                                }))
                              }
                            >
                              {tool} ×
                            </Button>
                          ))}
                        <input
                          value={customTool}
                          onChange={(event) => setCustomTool(event.target.value)}
                          placeholder="Инструмент"
                        />
                        <Button type="button" variant="ghost" onClick={addTool}>
                          + инструмент
                        </Button>
                      </div>
                    )}
                  </Field>
                )
              }
              if (choice.type === 'weapons') {
                return (
                  <Field
                    key={choice.id}
                    label={`${choice.label_ru} (${picks.weapons.length}/${choice.count})`}
                  >
                    <div className="chip-row">
                      {picks.weapons.map((weapon) => (
                        <Button
                          key={weapon}
                          type="button"
                          variant="primary"
                          onClick={() =>
                            setPicks((prev) => ({
                              ...prev,
                              weapons: prev.weapons.filter((row) => row !== weapon),
                            }))
                          }
                        >
                          {weapon} ×
                        </Button>
                      ))}
                      <input
                        value={customWeapon}
                        onChange={(event) => setCustomWeapon(event.target.value)}
                        placeholder="Название оружия"
                      />
                      <Button type="button" variant="ghost" onClick={addWeapon}>
                        Добавить
                      </Button>
                    </div>
                  </Field>
                )
              }
              return (
                <Text key={choice.id} tone="muted">
                  {choice.label_ru}: {choice.text_ru}
                </Text>
              )
            })}
          </>
        ) : null}

        {error ? <Text tone="danger">{error}</Text> : null}
      </Stack>
    </Dialog>
  )
}
