import { useEffect, useMemo, useState } from 'react'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  customBackgroundBlockingReasons,
  equipmentOrChoicesForPicks,
  resolveBackgroundGrantDef,
  skillOptionsForBackground,
  type BackgroundGrantDef,
  type CustomBackgroundChoice,
} from '../../shared/dnd/backgroundGrants'
import { canonicalLanguageName } from '../../shared/dnd/languages'
import {
  ARTISAN_TOOL_CHOICES,
  MUSICAL_INSTRUMENT_CHOICES,
} from '../../shared/dnd/classGrants'
import { GAMING_SET_CHOICES } from '../../shared/dnd/backgroundGrants'
import { LANGUAGE_PRESETS, TOOL_PRESETS } from './languagesTools'
import { SKILL_DEFS } from './sheetTypes'
import { Dialog, Field, Input, Stack, Text } from '../../ui'

export type CustomBackgroundConfirm = CustomBackgroundChoice & {
  featureEntry: CatalogEntry
  featureDef: BackgroundGrantDef
}

type CustomBackgroundDialogProps = {
  open: boolean
  initialName?: string
  catalog: CatalogEntry[]
  blockedLanguageNames?: string[]
  onConfirm: (result: CustomBackgroundConfirm) => void
  onClose: () => void
}

const COMMON_LANGUAGE = 'общий'
const ALL_SKILLS = skillOptionsForBackground({
  slug: 'custom',
  labelRu: '',
  source: 'custom',
  skillProficiencies: [],
  skillChoices: { count: 2, from: 'any' },
  toolProficiencies: [],
  toolChoices: null,
  languages: [],
  languagesChoose: 0,
  languagesChooseNoteRu: null,
  languagesFrom: [],
  languagesFromExotic: [],
  navigatorOrLanguage: false,
  houseAgent: false,
  featureNameRu: null,
  featureTextRu: null,
  featNoteRu: null,
  equipment: [],
  equipmentOrChoices: [],
  equipmentNoteRu: null,
  choiceTables: [],
  personalityTraits: [],
  ideals: [],
  bonds: [],
  flaws: [],
  isVariant: false,
  variantOf: null,
  notesRu: null,
})

function normLang(name: string): string {
  return canonicalLanguageName(name).toLowerCase()
}

function skillLabel(key: string): string {
  return SKILL_DEFS.find((item) => item.key === key)?.label ?? key
}

function uniqueNames(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const name = item.trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out
}

const TOOL_OPTIONS = uniqueNames([
  ...TOOL_PRESETS,
  ...ARTISAN_TOOL_CHOICES,
  ...MUSICAL_INSTRUMENT_CHOICES,
  ...GAMING_SET_CHOICES,
])

function defFor(entry: CatalogEntry): BackgroundGrantDef | null {
  return resolveBackgroundGrantDef({
    backgroundName: entry.name_ru,
    catalogSlug: entry.slug,
    catalogData: entry.data,
    nameRu: entry.name_ru,
  })
}

export function CustomBackgroundDialog({
  open,
  initialName = '',
  catalog,
  blockedLanguageNames = [],
  onConfirm,
  onClose,
}: CustomBackgroundDialogProps) {
  const featureOptions = useMemo(() => {
    return catalog
      .filter((entry) => entry.is_active !== false)
      .map((entry) => ({ entry, def: defFor(entry) }))
      .filter((row) => Boolean(row.def?.featureNameRu))
      .sort((a, b) => a.entry.name_ru.localeCompare(b.entry.name_ru, 'ru'))
  }, [catalog])

  const [name, setName] = useState(initialName)
  const [skills, setSkills] = useState<string[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [languages, setLanguages] = useState<string[]>([])
  const [featureId, setFeatureId] = useState<string | null>(null)
  const [equipmentPackageId, setEquipmentPackageId] = useState<string | null>(null)
  const [equipmentOrPicks, setEquipmentOrPicks] = useState<Record<string, string>>({})
  const [personalityTraits, setPersonalityTraits] = useState<string[]>([])
  const [ideal, setIdeal] = useState<string | null>(null)
  const [bond, setBond] = useState<string | null>(null)
  const [flaw, setFlaw] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(initialName)
    setSkills([])
    setTools([])
    setLanguages([])
    setFeatureId(null)
    setEquipmentPackageId(null)
    setEquipmentOrPicks({})
    setPersonalityTraits([])
    setIdeal(null)
    setBond(null)
    setFlaw(null)
  }, [open, initialName])

  const featureRow = featureOptions.find((row) => row.entry.id === featureId) ?? null
  const featureDef = featureRow?.def ?? null
  const blocked = useMemo(() => {
    const set = new Set<string>()
    for (const item of blockedLanguageNames) {
      const key = normLang(item)
      if (key && key !== COMMON_LANGUAGE) set.add(key)
    }
    return set
  }, [blockedLanguageNames])

  const choice: CustomBackgroundChoice = {
    name,
    skills,
    tools,
    languages,
    featureSlug: featureRow?.entry.slug ?? '',
    equipmentPackageId,
    equipmentOrPicks,
    personalityTraits,
    ideal,
    bond,
    flaw,
  }
  const reasons = customBackgroundBlockingReasons(choice, featureDef)
  const canConfirm = reasons.length === 0 && Boolean(featureRow && featureDef)
  const profCount = tools.length + languages.length

  function toggleLimited(list: string[], value: string, limitLeft: number): string[] {
    if (list.includes(value)) return list.filter((item) => item !== value)
    if (limitLeft <= 0) return list
    return [...list, value]
  }

  return (
    <Dialog
      open={open}
      title="Своя предыстория"
      primaryLabel="Применить"
      secondaryLabel="Отмена"
      size="wide"
      primaryDisabled={!canConfirm}
      onPrimary={() => {
        if (!canConfirm || !featureRow || !featureDef) return
        onConfirm({
          ...choice,
          name: name.trim(),
          featureEntry: featureRow.entry,
          featureDef,
        })
      }}
      onSecondary={onClose}
    >
      <Stack gap={12}>
        <Text tone="muted">
          По PHB: название, 2 навыка, 2 пункта в любом сочетании инструментов и языков,
          умение любой предыстории. Снаряжение и золото — пакет выбранной предыстории
          (у образцов PHB обычно 5–25 зм) или без снаряжения.
        </Text>
        <Field label="Название на листе">
          <Input
            value={name}
            placeholder="Название предыстории"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label={`Навыки (${skills.length}/2)`}>
          <div className="chip-row">
            {ALL_SKILLS.map((key) => {
              const on = skills.includes(key)
              return (
                <button
                  key={key}
                  type="button"
                  className={`sheet-chip${on ? ' is-on' : ''}`}
                  onClick={() =>
                    setSkills((prev) => toggleLimited(prev, key, 2 - prev.length))
                  }
                >
                  {skillLabel(key)}
                </button>
              )
            })}
          </div>
        </Field>
        <Field
          label={`Инструменты и языки (${profCount}/2)`}
          hint="Любое сочетание: два инструмента, два языка или по одному."
        >
          <Text tone="muted">Инструменты</Text>
          <div className="chip-row">
            {TOOL_OPTIONS.map((item) => {
              const on = tools.includes(item)
              return (
                <button
                  key={item}
                  type="button"
                  className={`sheet-chip${on ? ' is-on' : ''}`}
                  onClick={() =>
                    setTools((prev) =>
                      toggleLimited(prev, item, 2 - (prev.length + languages.length)),
                    )
                  }
                >
                  {item}
                </button>
              )
            })}
          </div>
          <Text tone="muted">Языки</Text>
          <div className="chip-row">
            {LANGUAGE_PRESETS.filter((item) => normLang(item) !== COMMON_LANGUAGE).map(
              (item) => {
                const isBlocked = blocked.has(normLang(item))
                const on = !isBlocked && languages.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    disabled={isBlocked}
                    title={isBlocked ? 'Уже есть с расы' : undefined}
                    className={`sheet-chip${on ? ' is-on' : ''}`}
                    onClick={() => {
                      if (isBlocked) return
                      setLanguages((prev) =>
                        toggleLimited(prev, item, 2 - (tools.length + prev.length)),
                      )
                    }}
                  >
                    {isBlocked ? `${item} · уже есть` : item}
                  </button>
                )
              },
            )}
          </div>
        </Field>
        <Field label="Умение" hint="Скопировать умение любой предыстории каталога.">
          <div className="chip-row">
            {featureOptions.map((row) => (
              <button
                key={row.entry.id}
                type="button"
                className={`sheet-chip${featureId === row.entry.id ? ' is-on' : ''}`}
                onClick={() => {
                  setFeatureId(row.entry.id)
                  setEquipmentPackageId(null)
                  setEquipmentOrPicks({})
                  setPersonalityTraits([])
                  setIdeal(null)
                  setBond(null)
                  setFlaw(null)
                }}
              >
                {row.entry.name_ru}: {row.def?.featureNameRu}
              </button>
            ))}
          </div>
          {featureDef?.featureTextRu ? (
            <Text tone="muted">{featureDef.featureTextRu}</Text>
          ) : null}
        </Field>
        {featureDef ? (
          <Field label="Снаряжение">
            <div className="chip-row">
              {featureDef.equipment.map((pack) => (
                <button
                  key={pack.id}
                  type="button"
                  className={`sheet-chip${equipmentPackageId === pack.id ? ' is-on' : ''}`}
                  onClick={() => setEquipmentPackageId(pack.id)}
                >
                  {pack.labelRu}
                  {pack.coinsGp ? ` · ${pack.coinsGp} зм` : ''}
                  {pack.coinsSp ? ` · ${pack.coinsSp} см` : ''}
                  {pack.coinsPp ? ` · ${pack.coinsPp} пм` : ''}
                </button>
              ))}
              <button
                type="button"
                className={`sheet-chip${equipmentPackageId === 'skip' ? ' is-on' : ''}`}
                onClick={() => setEquipmentPackageId('skip')}
              >
                Без снаряжения
              </button>
            </div>
            {equipmentPackageId && equipmentPackageId !== 'skip'
              ? equipmentOrChoicesForPicks(featureDef, { equipmentOrPicks }).map((fork) => (
                  <Field key={fork.id} label={fork.labelRu}>
                    <div className="chip-row">
                      {fork.options.map((option) => (
                        <button
                          key={option}
                          type="button"
                          className={`sheet-chip${
                            equipmentOrPicks[fork.id] === option ? ' is-on' : ''
                          }`}
                          onClick={() =>
                            setEquipmentOrPicks((prev) => ({ ...prev, [fork.id]: option }))
                          }
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </Field>
                ))
              : null}
          </Field>
        ) : null}
        {featureDef && featureDef.personalityTraits.length > 0 ? (
          <Field label="Черты характера" hint="Можно пропустить и заполнить позже.">
            <div className="chip-row">
              {featureDef.personalityTraits.map((item) => {
                const on = personalityTraits.includes(item)
                return (
                  <button
                    key={item}
                    type="button"
                    className={`sheet-chip${on ? ' is-on' : ''}`}
                    onClick={() =>
                      setPersonalityTraits((prev) => toggleLimited(prev, item, 2 - prev.length))
                    }
                  >
                    {item}
                  </button>
                )
              })}
            </div>
          </Field>
        ) : null}
        {reasons.length > 0 ? (
          <Stack gap={4}>
            {reasons.map((reason) => (
              <Text key={reason} tone="danger">
                {reason}
              </Text>
            ))}
          </Stack>
        ) : null}
      </Stack>
    </Dialog>
  )
}
