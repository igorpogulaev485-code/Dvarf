import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildItemsFromEquipmentLines,
  equipmentLineBlockingReasons,
  equipmentLinesFor,
  equipmentPackagesFor,
  grantNeedsSetupDialog,
  packageForMode,
  PHB_LINES_PACKAGE_ID,
  skillOptionsForPackage,
  validateEquipmentLinePicks,
  weaponPickCount,
  type ClassEquipmentFocusPick,
  type ClassEquipmentLinePick,
  type ClassGrantDef,
  type ClassGrantPicks,
} from '../../shared/dnd/classGrants'
import type { RulesEdition } from '../../shared/api/characters'
import { compareRu, sortStringsRu } from '../../shared/localeSortRu'
import { SKILL_DEFS } from './sheetTypes'
import { Dialog, Field, Input, Stack, Text } from '../../ui'
import { ToggleChip } from '../../ui/ToggleChip'
import { isV2Enabled } from '../v2shell/v2Flag'
import { resetCreateDetailScroll } from '../createPipeline/resetCreateDetailScroll'
import { EquipmentLinesField } from './EquipmentLinesField'
import { FocusCatalogSelect } from './FocusCatalogSelect'
import {
  detectFocusPlaceholder,
  type FocusSelection,
} from './focusCatalog'
import type { FocusKind } from './spellFocus'

type ClassSetupDialogProps = {
  open: boolean
  def: ClassGrantDef | null
  mode: 'start' | 'multiclass'
  /** Already from background — cannot pick again. */
  blockedSkillKeys?: string[]
  blockedToolNames?: string[]
  edition: RulesEdition
  onConfirm: (picks: ClassGrantPicks) => void
  onClose: () => void
  /** L-16: принудительный стартовый набор (снаряжение / золото). */
  forcedStartingKit?: 'class_equipment' | 'class_gold' | 'fixed_gold' | null
  /** v2 desktop: picks sit in the right panel, as in Figma 300:15. */
  inline?: boolean
}

function skillLabel(key: string): string {
  return SKILL_DEFS.find((item) => item.key === key)?.label ?? key
}

function toPick(selection: FocusSelection): ClassEquipmentFocusPick {
  return {
    name: selection.name,
    catalog_id: selection.catalog_id,
    cost_gp: selection.cost_gp,
    weight_lb: selection.weight_lb,
    focus_kind: selection.focus_kind,
    custom: selection.custom,
  }
}

export function ClassSetupDialog({
  open,
  def,
  mode,
  blockedSkillKeys = [],
  blockedToolNames = [],
  edition,
  onConfirm,
  onClose,
  forcedStartingKit = null,
  inline = false,
}: ClassSetupDialogProps) {
  const pkg = def ? packageForMode(def, mode) : null
  const skillNeed = pkg?.skillChoices?.count ?? 0
  const toolNeed = pkg?.toolChoices?.count ?? 0
  const skillOptions = useMemo(() => {
    if (!def) return []
    const keys = skillOptionsForPackage(packageForMode(def, mode))
    return [...keys].sort((a, b) => compareRu(skillLabel(a), skillLabel(b)))
  }, [def, mode])
  const toolOptions = useMemo(() => {
    if (!def) return []
    const list = packageForMode(def, mode).toolChoices?.from ?? []
    return sortStringsRu(list)
  }, [def, mode])
  const equipmentLines = def && mode === 'start' ? equipmentLinesFor(def) : []
  const allEquipmentPackages = def && mode === 'start' ? equipmentPackagesFor(def) : []
  const equipmentPackages = useMemo(() => {
    if (!forcedStartingKit) return allEquipmentPackages
    if (forcedStartingKit === 'class_equipment') {
      return allEquipmentPackages.filter((row) => row.id === PHB_LINES_PACKAGE_ID)
    }
    return allEquipmentPackages.filter((row) => row.id === 'gold')
  }, [allEquipmentPackages, forcedStartingKit])
  const blockedSkills = useMemo(() => new Set(blockedSkillKeys), [blockedSkillKeys])
  const blockedTools = useMemo(
    () => new Set(blockedToolNames.map((name) => name.trim().toLowerCase())),
    [blockedToolNames],
  )

  const [skills, setSkills] = useState<string[]>([])
  const [tools, setTools] = useState<string[]>([])
  const [equipmentPackageId, setEquipmentPackageId] = useState<string | null>(null)
  const [linePicks, setLinePicks] = useState<Record<string, ClassEquipmentLinePick>>({})
  const [focusSelection, setFocusSelection] = useState<FocusSelection | null>(null)

  useEffect(() => {
    if (!open || !def) return
    const lines = mode === 'start' ? equipmentLinesFor(def) : []
    setSkills([])
    setTools([])
    let initialPkg: string | null = lines.length > 0 ? PHB_LINES_PACKAGE_ID : null
    if (forcedStartingKit === 'class_gold' || forcedStartingKit === 'fixed_gold') {
      initialPkg = 'gold'
    } else if (forcedStartingKit === 'class_equipment' && lines.length > 0) {
      initialPkg = PHB_LINES_PACKAGE_ID
    }
    setEquipmentPackageId(initialPkg)
    const initial: Record<string, ClassEquipmentLinePick> = {}
    for (const line of lines) {
      if (line.options.length === 1) {
        initial[line.id] = { optionId: line.options[0]!.id }
      }
    }
    setLinePicks(initial)
    setFocusSelection(null)
  }, [open, def, mode, forcedStartingKit])

  // Multiclass with only fixed armor/weapons (друид, колдун…): nothing to pick —
  // apply empty picks immediately so the dialog does not sit waiting for «Отмена».
  useEffect(() => {
    if (!open || !def || mode !== 'multiclass') return
    if (grantNeedsSetupDialog(def, mode)) return
    onConfirm({
      skills: [],
      tools: [],
      equipmentPackageId: null,
      equipmentFocusPick: null,
      equipmentLinePicks: {},
    })
    // Intentionally omit onConfirm: parent often passes an inline function.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open/def/mode gate the auto-apply
  }, [open, def, mode])

  const selectedPack = useMemo(
    () => equipmentPackages.find((row) => row.id === equipmentPackageId) ?? null,
    [equipmentPackages, equipmentPackageId],
  )

  const lineItems = useMemo(() => {
    if (equipmentPackageId !== PHB_LINES_PACKAGE_ID || equipmentLines.length === 0) {
      return null
    }
    if (validateEquipmentLinePicks({ lines: equipmentLines, picks: linePicks })) {
      return null
    }
    return buildItemsFromEquipmentLines({ lines: equipmentLines, picks: linePicks })
  }, [equipmentPackageId, equipmentLines, linePicks])

  const focusPlaceholder = useMemo(() => {
    const items =
      equipmentPackageId === PHB_LINES_PACKAGE_ID
        ? lineItems ?? []
        : selectedPack?.items ?? []
    for (const row of items) {
      const kind = detectFocusPlaceholder(row.name)
      if (kind) return { name: row.name, kind }
    }
    return null
  }, [equipmentPackageId, lineItems, selectedPack])

  useEffect(() => {
    setFocusSelection(null)
  }, [equipmentPackageId, linePicks])

  function toggleSkill(key: string) {
    if (blockedSkills.has(key)) return
    setSkills((prev) => {
      if (prev.includes(key)) return prev.filter((item) => item !== key)
      if (prev.length >= skillNeed) return prev
      return [...prev, key]
    })
  }

  function toggleTool(name: string) {
    if (blockedTools.has(name.trim().toLowerCase())) return
    setTools((prev) => {
      if (prev.includes(name)) return prev.filter((item) => item !== name)
      if (prev.length >= toolNeed) return prev
      return [...prev, name]
    })
  }

  function setLineOption(lineId: string, optionId: string) {
    setEquipmentPackageId(PHB_LINES_PACKAGE_ID)
    const line = equipmentLines.find((row) => row.id === lineId)
    const option = line?.options.find((row) => row.id === optionId)
    const need = option ? weaponPickCount(option) : 0
    setLinePicks((prev) => ({
      ...prev,
      [lineId]: {
        optionId,
        weaponName: null,
        weaponNames: need > 1 ? Array.from({ length: need }, () => null) : null,
      },
    }))
  }

  function setLineWeapon(lineId: string, weaponName: string, slotIndex?: number) {
    setLinePicks((prev) => {
      const current = prev[lineId]
      if (!current) return prev
      if (typeof slotIndex === 'number') {
        const nextNames = [...(current.weaponNames ?? [])]
        while (nextNames.length <= slotIndex) nextNames.push(null)
        nextNames[slotIndex] = weaponName
        return { ...prev, [lineId]: { ...current, weaponNames: nextNames } }
      }
      return { ...prev, [lineId]: { ...current, weaponName } }
    })
  }

  const blockingReasons = ((): string[] => {
    const reasons: string[] = []
    if (!def || !pkg) {
      reasons.push(
        'Для этого класса пока нет пакета эффектов — закрой и заполни вручную.',
      )
      return reasons
    }
    if (skills.length !== skillNeed) {
      reasons.push(
        `Выбери навыки: нужно ${skillNeed}, сейчас ${skills.length}.`,
      )
    }
    if (tools.length !== toolNeed) {
      reasons.push(
        `Выбери инструменты: нужно ${toolNeed}, сейчас ${tools.length}.`,
      )
    }
    if (mode === 'start') {
      if (equipmentPackageId === PHB_LINES_PACKAGE_ID) {
        reasons.push(
          ...equipmentLineBlockingReasons({
            lines: equipmentLines,
            picks: linePicks,
          }),
        )
      } else if (equipmentPackages.length > 0 && !equipmentPackageId) {
        reasons.push('Выбери стартовое снаряжение.')
      }
    }
    if (focusPlaceholder && focusSelection == null) {
      reasons.push('Выбери фокус / символ.')
    }
    return reasons
  })()

  const canConfirm = blockingReasons.length === 0
  const lastConfirmKey = useRef('')
  const confirmKey = `${skills.join(',')}|${tools.join(',')}|${equipmentPackageId ?? ''}|${JSON.stringify(linePicks)}|${focusSelection?.name ?? ''}`

  const confirmPicks = () => {
    if (!canConfirm) return
    onConfirm({
      skills,
      tools,
      equipmentPackageId: mode === 'start' ? equipmentPackageId : null,
      equipmentFocusPick: focusSelection ? toPick(focusSelection) : null,
      equipmentLinePicks:
        mode === 'start' && equipmentPackageId === PHB_LINES_PACKAGE_ID
          ? linePicks
          : {},
    })
  }

  useEffect(() => {
    if (!inline || !canConfirm) return
    if (lastConfirmKey.current === confirmKey) return
    lastConfirmKey.current = confirmKey
    confirmPicks()
    resetCreateDetailScroll()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auto-apply complete class picks in the v2 panel
  }, [inline, canConfirm, confirmKey])

  if (!def || !pkg) return null

  const body = (
      <Stack gap={14}>
        <Text tone="muted">
          {mode === 'start'
            ? equipmentLines.length > 0
              ? 'Выбери навыки и снаряжение по каждой строке PHB. Серые навыки — уже есть (раса / предыстория).'
              : 'Выбери навыки, инструменты и снаряжение. Серые — уже есть (раса / предыстория).'
            : 'Мультикласс: только владения из таблицы PHB (без стартового снаряжения).'}
        </Text>

        {skillNeed > 0 ? (
          <Field label={`Навыки (${skills.length}/${skillNeed})`}>
            <div className="chip-row">
              {skillOptions.map((key) => {
                const blocked = blockedSkills.has(key)
                const on = !blocked && skills.includes(key)
                if (inline && typeof document !== 'undefined' && isV2Enabled()) {
                  return (
                    <ToggleChip
                      key={key}
                      main={`${skillLabel(key)}${blocked ? ' · уже есть' : ''}`}
                      checked={on}
                      disabled={blocked}
                      title={blocked ? 'Уже есть (раса / предыстория)' : undefined}
                      onChange={() => toggleSkill(key)}
                    />
                  )
                }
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
          <Field label={`Инструменты (${tools.length}/${toolNeed})`}>
            <div className="chip-row">
              {toolOptions.map((name) => {
                const blocked = blockedTools.has(name.trim().toLowerCase())
                const on = !blocked && tools.includes(name)
                if (inline && typeof document !== 'undefined' && isV2Enabled()) {
                  return (
                    <ToggleChip
                      key={name}
                      main={`${name}${blocked ? ' · уже есть' : ''}`}
                      checked={on}
                      disabled={blocked}
                      title={blocked ? 'Уже есть (раса / предыстория)' : undefined}
                      onChange={() => toggleTool(name)}
                    />
                  )
                }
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
            equipmentPackageId={equipmentPackageId}
            packages={equipmentPackages}
            onSelectOption={setLineOption}
            onSelectWeapon={setLineWeapon}
            onSelectPackage={setEquipmentPackageId}
            compactWeapons={inline && typeof document !== 'undefined' && isV2Enabled()}
          />
        ) : null}

        {mode === 'start' && equipmentLines.length === 0 && equipmentPackages.length > 0 ? (
          <Field label="Стартовое снаряжение">
            <Stack gap={8}>
              {equipmentPackages.map((pack) => {
                const on = equipmentPackageId === pack.id
                return (
                  <button
                    key={pack.id}
                    type="button"
                    className={`sheet-chip sheet-chip--block${on ? ' is-on' : ''}`}
                    aria-pressed={on}
                    onClick={() => setEquipmentPackageId(pack.id)}
                  >
                    <strong className="sheet-chip__title">{pack.labelRu}</strong>
                    <div className="sheet-chip__meta">{pack.summary}</div>
                  </button>
                )
              })}
            </Stack>
          </Field>
        ) : null}

        {focusPlaceholder ? (
          <Stack gap={8}>
            <Text>
              В пакете «{focusPlaceholder.name}» — выбери конкретный предмет из справочника
              или своё название.
            </Text>
            <FocusCatalogSelect
              edition={edition}
              family={focusPlaceholder.kind as FocusKind}
              value={focusSelection}
              onChange={setFocusSelection}
              label="Фокус / символ"
              allowFamilyPick={focusPlaceholder.kind === 'any'}
              phbStartingOnly
            />
          </Stack>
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
      </Stack>
  )

  if (inline) {
    if (!open) return null
    return body
  }

  return (
    <Dialog
      open={open}
      title={`${def.labelRu}: настройка класса`}
      primaryLabel="Применить"
      secondaryLabel="Отмена"
      size="wide"
      primaryDisabled={!canConfirm}
      onPrimary={confirmPicks}
      onSecondary={onClose}
    >
      {body}
    </Dialog>
  )
}

type HomebrewClassDialogProps = {
  open: boolean
  initialName?: string
  onConfirm: (name: string) => void
  onClose: () => void
}

export function HomebrewClassDialog({
  open,
  initialName = '',
  onConfirm,
  onClose,
}: HomebrewClassDialogProps) {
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
      title="Хомбрю-класс"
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
        <Field label="Название класса">
          <Input
            value={name}
            placeholder="Например: Ведьмак"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </Stack>
    </Dialog>
  )
}
