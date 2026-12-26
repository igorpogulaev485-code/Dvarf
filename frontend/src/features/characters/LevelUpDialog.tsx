import { useCallback, useEffect, useMemo, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import type { CatalogEntry } from '../../shared/api/catalog'
import type { ClassLevelEntry } from '../../shared/dnd/classLevels'
import {
  averageHpGain,
  canTakeMulticlassLevel,
  hitDieForClass,
  multiclassAlreadyOnSheetReason,
  multiclassNewClassEligible,
  sheetAlreadyHasClassSlug,
  type AbilityScores,
} from '../../shared/dnd/multiclassRules'
import type { HitDie } from '../../shared/dnd/hitDice'
import {
  checkMulticlassPrerequisites2024,
  classCatalog2024,
  normalizeClassSlug2024,
} from '../../shared/dnd/edition2024Classes'
import { SUBCLASS_CATALOG_2024 } from '../../shared/dnd/edition2024Subclasses'
import { draconicResilienceHpDelta2024 } from '../../shared/dnd/sorcerer2024Features'
import {
  DWARVEN_TOUGHNESS_NAME_RU,
  dwarvenToughnessHpDelta2024,
  hasDwarvenToughness2024,
} from '../../shared/dnd/speciesHpBonus2024'
import { CatalogCombobox } from '../catalog'
import { Dialog, Field, NumberInput, Stack, Text } from '../../ui'

/** Class / subclass feature names the character gains when landing on `newClassLevel`. */
function upcomingFeatureNames2024(input: {
  classSlug: string | null
  newClassLevel: number
  subclassSlug: string | null
}): string[] {
  const slug = input.classSlug
  if (!slug) return []
  const lv = Math.max(1, Math.floor(input.newClassLevel) || 1)
  const cat = classCatalog2024()[slug]
  const levelRows = Array.isArray(cat?.data?.levels)
    ? (cat!.data.levels as Array<{ level?: number; features?: unknown[] }>)
    : []
  const levelRow = levelRows.find((r) => Number(r?.level) === lv)
  const levelFeatures = Array.isArray(levelRow?.features) ? levelRow!.features! : []
  const skip = new Set([
    'ability-score-improvement',
    'epic-boon',
    `${slug}-subclass`,
    'monk-subclass',
  ])
  const out: string[] = []
  for (const raw of levelFeatures) {
    if (!raw || typeof raw !== 'object') continue
    const feat = raw as { id?: string; name_ru?: string }
    const id = String(feat.id || '')
    if (!id || skip.has(id) || id.endsWith('-subclass')) continue
    if (id === 'subclass-feature') {
      const subSlug = input.subclassSlug
      if (!subSlug) {
        out.push(`Умение подкласса (${lv} ур.)`)
        continue
      }
      const sub = SUBCLASS_CATALOG_2024[subSlug]
      const blocks =
        (sub?.data?.features as Array<{
          level?: number
          features?: Array<{ id?: string; name_ru?: string }>
        }>) || []
      const block = blocks.find((b) => Number(b?.level) === lv)
      const subFeats = Array.isArray(block?.features) ? block!.features! : []
      if (subFeats.length) {
        for (const sf of subFeats) {
          const name = String(sf?.name_ru || sf?.id || '').trim()
          if (name) out.push(name)
        }
      } else {
        out.push(`Умение подкласса (${lv} ур.)`)
      }
      continue
    }
    const name = String(feat.name_ru || id).trim()
    if (name) out.push(name)
  }
  return out
}

export type LevelUpChoice =
  | {
      type: 'same'
      classId: string
      hpGain: number
      hitDie: HitDie | null
    }
  | {
      type: 'multiclass'
      name: string
      catalog_id: string | null
      catalog_slug: string | null
      catalog_data: Record<string, unknown> | null
      hpGain: number
      hitDie: HitDie | null
    }

type HpMode = 'average' | 'manual'

type LevelUpDialogProps = {
  open: boolean
  edition: RulesEdition
  classes: ClassLevelEntry[]
  abilities: AbilityScores
  constitutionMod: number
  /** B-05: +1 HP per sorcerer level (Draconic Resilience). */
  draconicResilience?: boolean
  /** Hill/Gold Dwarf Dwarven Toughness +1 HP per level (2014 / main #498). */
  dwarvenToughness?: boolean
  /** 2024 species slug for Dwarven Toughness (+1 HP / character level). */
  speciesSlug?: string | null
  /** L-08: разрешить мультикласс (дефолт true). */
  allowMulticlass?: boolean
  /** L-08: среднее | бросок — стартовый режим хитов кампании. */
  defaultHpMode?: 'average' | 'roll'
  onConfirm: (choice: LevelUpChoice) => void
  onClose: () => void
}

export function LevelUpDialog({
  open,
  edition,
  classes,
  abilities,
  constitutionMod,
  draconicResilience = false,
  dwarvenToughness = false,
  speciesSlug = null,
  allowMulticlass = true,
  defaultHpMode = 'average',
  onConfirm,
  onClose,
}: LevelUpDialogProps) {
  const [mode, setMode] = useState<'same' | 'multiclass'>('same')
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [newClassName, setNewClassName] = useState('')
  const [newCatalogId, setNewCatalogId] = useState<string | null>(null)
  const [newCatalogSlug, setNewCatalogSlug] = useState<string | null>(null)
  const [newCatalogData, setNewCatalogData] = useState<Record<string, unknown> | null>(
    null,
  )
  const [hpMode, setHpMode] = useState<HpMode>(
    defaultHpMode === 'roll' ? 'manual' : 'average',
  )
  const [manualHp, setManualHp] = useState<number | null>(null)

  const currentClassNames = useMemo(
    () => classes.map((row) => row.name).filter((name) => name.trim()),
    [classes],
  )

  useEffect(() => {
    if (!open) return
    setMode('same')
    setClassId(classes[0]?.id ?? '')
    setNewClassName('')
    setNewCatalogId(null)
    setNewCatalogSlug(null)
    setNewCatalogData(null)
    setHpMode(defaultHpMode === 'roll' ? 'manual' : 'average')
    setManualHp(null)
  }, [open, classes, defaultHpMode])

  const targetClass = useMemo(() => {
    if (mode === 'same') {
      const row = classes.find((item) => item.id === classId) ?? classes[0]
      return {
        name: row?.name ?? '',
        catalogData: null as Record<string, unknown> | null,
      }
    }
    return {
      name: newClassName,
      catalogData: newCatalogData,
    }
  }, [mode, classes, classId, newClassName, newCatalogData])

  const hitDie = useMemo(
    () =>
      hitDieForClass({
        className: targetClass.name,
        catalogData: targetClass.catalogData,
      }),
    [targetClass],
  )

  const sameClassRow = mode === 'same' ? classes.find((c) => c.id === classId) ?? classes[0] : null
  const oldCharacterLevel = classes.reduce(
    (sum, row) => sum + Math.max(0, Math.floor(row.level || 0)),
    0,
  )
  const toughnessDelta =
    edition === '2024'
      ? dwarvenToughnessHpDelta2024({
          oldCharacterLevel,
          newCharacterLevel: oldCharacterLevel + 1,
          speciesSlug,
        })
      : 0
  const showToughnessNote =
    edition === '2024' && hasDwarvenToughness2024(speciesSlug) && toughnessDelta > 0

  const upcomingFeatures = useMemo(() => {
    if (edition !== '2024' || mode !== 'same' || !sameClassRow) return [] as string[]
    const classSlug =
      normalizeClassSlug2024(sameClassRow.catalog_id) ||
      normalizeClassSlug2024(sameClassRow.name)
    const newClassLevel = Math.max(0, Math.floor(sameClassRow.level || 0)) + 1
    return upcomingFeatureNames2024({
      classSlug,
      newClassLevel,
      subclassSlug: sameClassRow.subclass_catalog_id,
    })
  }, [edition, mode, sameClassRow])

  const averageGain = hitDie
    ? (() => {
        const isSorcerer = /чародей|sorcerer/i.test(targetClass.name)
        // 2014 path unchanged: +1 per sorcerer level when Draconic Resilience is on.
        if (edition !== '2024') {
          return averageHpGain(hitDie, constitutionMod, {
            draconicResilience: draconicResilience && isSorcerer,
            dwarvenToughness,
          })
        }
        // 2024: +3 at sorcerer 3 (when subclass is already/will be draconic), then +1.
        const base = averageHpGain(hitDie, constitutionMod)
        if (!isSorcerer) return base + toughnessDelta
        const oldLv = sameClassRow?.level ?? 0
        const newLv = oldLv + 1
        const subclassSlug =
          sameClassRow?.subclass_catalog_id ||
          sameClassRow?.subclass_name ||
          (draconicResilience ? 'draconic' : null)
        return (
          base +
          toughnessDelta +
          draconicResilienceHpDelta2024({
            oldLevel: oldLv,
            newLevel: newLv,
            subclassSlug,
          })
        )
      })()
    : null

  const multiclassGate = useMemo(() => {
    if (mode !== 'multiclass') return null
    if (!newClassName.trim()) return null
    if (sheetAlreadyHasClassSlug(newClassName, currentClassNames)) {
      return {
        ok: false as const,
        reason: multiclassAlreadyOnSheetReason(newClassName),
        slug: null,
      }
    }
    if (edition === '2024') {
      const check = checkMulticlassPrerequisites2024({
        currentClasses: currentClassNames,
        newClass: newCatalogSlug || newClassName,
        abilities,
      })
      return check.ok
        ? { ok: true as const, slug: newCatalogSlug ?? '' }
        : { ok: false as const, reason: check.reasonRu, slug: null }
    }
    return canTakeMulticlassLevel({
      newClassName,
      currentClassNames,
      abilities,
    })
  }, [edition, mode, newClassName, newCatalogSlug, currentClassNames, abilities])

  const hpGain =
    hpMode === 'average'
      ? averageGain
      : manualHp == null
        ? null
        : Math.floor(manualHp)

  const canConfirm = (() => {
    if (hpGain == null || !Number.isFinite(hpGain)) return false
    if (mode === 'same') {
      return Boolean(classId && classes.some((row) => row.id === classId))
    }
    if (!newCatalogId || !newClassName.trim()) return false
    return multiclassGate?.ok === true
  })()

  const filterEligibleClassStable = useCallback(
    (entry: CatalogEntry) => {
      if (sheetAlreadyHasClassSlug(entry.name_ru, currentClassNames)) return false
      return edition === '2024'
        ? checkMulticlassPrerequisites2024({
            currentClasses: currentClassNames,
            newClass: entry.slug || entry.name_ru,
            abilities,
          }).ok
        : multiclassNewClassEligible({
            className: entry.name_ru,
            currentClassNames,
            abilities,
          })
    },
    [edition, currentClassNames, abilities],
  )

  return (
    <Dialog
      open={open}
      title="Повышение уровня"
      primaryLabel="Повысить"
      secondaryLabel="Отмена"
      onPrimary={() => {
        if (!canConfirm || hpGain == null) return
        if (mode === 'same') {
          onConfirm({ type: 'same', classId, hpGain, hitDie })
          return
        }
        onConfirm({
          type: 'multiclass',
          name: newClassName.trim(),
          catalog_id: newCatalogId,
          catalog_slug: newCatalogSlug,
          catalog_data: newCatalogData,
          hpGain,
          hitDie,
        })
      }}
      onSecondary={onClose}
      primaryDisabled={!canConfirm}
    >
      <Stack gap={12}>
        <Text tone="muted">
          Куда идёт новый уровень персонажа? Можно прокачать уже взятый класс или взять 1 уровень
          другого (мультикласс).{' '}
          {edition === '2024'
            ? 'Характеристики должны удовлетворять требованиям мультикласса 2024 (редакция 2024).'
            : 'Характеристики должны удовлетворять требованиям PHB 2014.'}
        </Text>

        <div className="chip-row">
          <button
            type="button"
            className={`sheet-chip${mode === 'same' ? ' is-on' : ''}`}
            onClick={() => setMode('same')}
          >
            Этот класс
          </button>
          {allowMulticlass ? (
            <button
              type="button"
              className={`sheet-chip${mode === 'multiclass' ? ' is-on' : ''}`}
              onClick={() => setMode('multiclass')}
            >
              Мультикласс
            </button>
          ) : null}
        </div>
        {!allowMulticlass ? (
          <Text tone="muted">Мультикласс выключен правилами кампании.</Text>
        ) : null}

        {mode === 'same' ? (
          <Field label="Класс для +1">
            <select
              className="play-select"
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
            >
              {classes.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name || 'Без названия'} · сейчас {row.level}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Stack gap={8}>
            <Field
              label="Новый класс"
              hint="Только из справочника. В списке — классы, которым хватает характеристик (новый + уже взятые)."
            >
              <CatalogCombobox
                kind="class"
                edition={edition}
                value={newClassName}
                placeholder="Начните вводить класс"
                filterEntry={filterEligibleClassStable}
                onChange={(value, selected) => {
                  setNewClassName(value)
                  setNewCatalogId(selected?.id ?? null)
                  setNewCatalogSlug(selected?.slug ?? null)
                  setNewCatalogData(selected?.data ?? null)
                }}
              />
            </Field>
            {multiclassGate && !multiclassGate.ok ? (
              <Text tone="danger">{multiclassGate.reason}</Text>
            ) : null}
            <Text tone="muted">
              {edition === '2024'
                ? 'Как на create: основные характеристики 13+ у нового класса и у уже взятых (у части классов достаточно одной из двух). Не хватает — класс не выбрать, пока не поднимешь характеристики.'
                : 'Как на create: пороги PHB на новый класс и на уже взятые. Не хватает характеристик — класс не выбрать, пока не поднимешь Увеличение характеристик / не перераспределишь.'}
            </Text>
          </Stack>
        )}

        <Field label="Хиты за уровень">
          <div className="chip-row">
            <button
              type="button"
              className={`sheet-chip${hpMode === 'average' ? ' is-on' : ''}`}
              onClick={() => setHpMode('average')}
            >
              Среднее
            </button>
            <button
              type="button"
              className={`sheet-chip${hpMode === 'manual' ? ' is-on' : ''}`}
              onClick={() => setHpMode('manual')}
            >
              Вручную
            </button>
          </div>
        </Field>

        {hpMode === 'average' ? (
          <Stack gap={4}>
            <Text tone="muted">
              {hitDie && averageGain != null
                ? `Среднее по ${hitDie}: ⌊${hitDie.slice(1)}/2⌋+1 + ТЕЛ (${constitutionMod >= 0 ? '+' : ''}${constitutionMod}) = +${averageGain} к макс. хитам`
                : 'Не удалось определить кость хитов класса — выбери класс из справочника или введи хиты вручную.'}
            </Text>
            {showToughnessNote ? (
              <div data-testid="level-up-dwarven-toughness">
                <Text tone="muted">
                  В том числе +{toughnessDelta} от «{DWARVEN_TOUGHNESS_NAME_RU}».
                </Text>
              </div>
            ) : null}
          </Stack>
        ) : (
          <Field label="Прибавка к макс. хитам" hint="Бросок кости + модификатор ТЕЛ">
            <NumberInput
              min={1}
              emptyValue={null}
              value={manualHp}
              onValueChange={setManualHp}
            />
          </Field>
        )}

        {upcomingFeatures.length ? (
          <div data-testid="level-up-features">
            <Text>
              На {(sameClassRow?.level ?? 0) + 1} ур. появятся:
            </Text>
            <ul className="create-2024__list">
              {upcomingFeatures.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {!canConfirm ? (
          <Text tone="muted">
            {mode === 'same'
              ? hitDie == null && hpMode === 'average'
                ? 'Нужна кость хитов класса или ручной ввод хитов.'
                : hpMode === 'manual' && manualHp == null
                  ? 'Укажи прибавку к хитам.'
                  : 'Выбери класс, в который идёт уровень.'
              : multiclassGate && !multiclassGate.ok
                ? multiclassGate.reason
                : !newCatalogId
                  ? 'Выбери класс из справочника (не свободный текст).'
                  : hpMode === 'manual' && manualHp == null
                    ? 'Укажи прибавку к хитам.'
                    : hitDie == null && hpMode === 'average'
                      ? 'Нужна кость хитов или ручной ввод хитов.'
                      : 'Укажи новый класс из справочника.'}
          </Text>
        ) : null}
      </Stack>
    </Dialog>
  )
}
