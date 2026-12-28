import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import {
  is2024Edition,
  overlayLearnBudgets2024,
} from '../../shared/dnd/spellBudgets2024'
import { listCatalogEntries, type CatalogEntry } from '../../shared/api/catalog'
import type { RulesEdition } from '../../shared/api/characters'
import {
  buildCastProfiles,
  buildGrimoireShelfSources,
  catalogSpellMatchesAnyShelf,
  catalogSpellMatchesShelf,
  describeGrimoireShelves,
  formatNamedCantripBudgets,
  resolveSpellAcquisitionSlug,
  resolveSpellLearnBudgets,
  spellOnShelfExtraLists,
  totalCantripsBudget,
  type GrimoireShelfSource,
} from '../../shared/dnd/castProfiles'
import {
  characterSpellListSlugs,
  countThirdCasterAnySchoolSpells,
  highestSpellSlotLevel,
  resolveClassCasterSlug,
  resolveSpellLearnBudget,
  suggestSpellcastingFromClasses,
  thirdCasterAnySchoolSlots,
  thirdCasterSchoolAllows,
  thirdCasterSchoolGate,
  type SpellLearnBudget,
  type SubclassCasterOverlay,
} from '../../shared/dnd/casterProgression'
import type { ClassLevelEntry } from '../../shared/dnd/classLevels'
import { getFeaturePick, type FeaturePicksState } from '../../shared/dnd/featurePicks'
import {
  BARD_PREPARED_SWAP_PICK_ID_2024,
  bardSwapAvailable2024,
  isBardPreparedBudgetRow2024,
  magicalSecretsOffListCap2024,
  magicalSecretsOffListHintRu2024,
} from '../../shared/dnd/bard2024Features'
import { ensureBardSpells2024, isOffBardList2024 } from './bardSpellCatalog2024'
import {
  TCE_ADDITIONAL_CLERIC_SPELLS_FEATURE_ID,
  cleric2014SpellOnClassList,
  isTceAdditionalClericSpellSlug2014,
} from '../../shared/dnd/tceAdditionalClericSpells'
import {
  TCE_ADDITIONAL_PALADIN_SPELLS_FEATURE_ID,
  isTceAdditionalPaladinSpellSlug2014,
  paladin2014SpellOnClassList,
} from '../../shared/dnd/tceAdditionalPaladinSpells'
import {
  TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID,
  isTceAdditionalSorcererSpellSlug2014,
  sorcerer2014SpellOnClassList,
} from '../../shared/dnd/tceAdditionalSorcererSpells'
import {
  druid2014SpellOnClassList,
  isTceAdditionalDruidSpellSlug2014,
  TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID,
} from '../../shared/dnd/tceAdditionalDruidSpells'
import {
  isTceAdditionalWarlockSpellSlug2014,
  TCE_ADDITIONAL_WARLOCK_SPELLS_FEATURE_ID,
  warlock2014SpellOnClassList,
} from '../../shared/dnd/tceAdditionalWarlockSpells'
import {
  isTceAdditionalWizardSpellSlug2014,
  TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID,
  wizard2014SpellOnClassList,
} from '../../shared/dnd/tceAdditionalWizardSpells'
import { grimoireWizardMaxSpellLevel } from '../../shared/dnd/wizardSpellbookUi'
import {
  catalogEntryClasses,
  catalogEntryLevel,
} from '../../shared/dnd/prepareAvailability'
import {
  parseSpellCatalogData,
  spellAvailableOnClassList,
} from '../../shared/dnd/spellCatalog'
import { levelLabel, type RacialSpellAbility } from '../../shared/dnd/spells'
import {
  formatGpTotal,
  type CoinPurse,
} from '../../shared/dnd/weight'
import {
  multiclassSpellAccessHint,
  spellAccessUiCopy,
  spellLearnModeLabelRu,
  type SpellAccessContext,
} from '../../shared/dnd/spellAccessUi'
import {
  previewSpellbookAddGp,
  remainingFreeSpellbookSlots,
  removeLeveledSpellFromWizardBook,
  resolveSpellbookAddPayment,
  resolveWizardCopyMods,
} from '../../shared/dnd/wizardSpellbook'
import {
  pickWizardSavantSlug,
  resolveWizardCopyMods2024,
} from '../../shared/dnd/wizardSpellbook2024'
import {
  resolveClassFeatureSlug,
  resolveSubclassSlugFromClassRow,
  resolveSubclassFeatureSlug,
} from '../../shared/dnd/classFeatures'
import {
  pack04ExtraClassList,
  spellOnWarlockExpandedList,
} from '../../shared/dnd/pack04SorcererWarlock'
import {
  sorcerer2014GrimoireAddBlocked,
  sorcerer2014GrimoireManualBlocked,
} from './sorcerer2014Grimoire'
import { Chip, Dialog, Field, Input, Stack, Text } from '../../ui'
import { isV2Enabled } from '../v2shell/v2Flag'
import {
  syncWizardSpellbookWithInventory,
  wizardHasUsableSpellbook,
  wizardSpellbookStatusLabel,
} from './wizardSpellbookInventory'
import { spellCatalogEntryAllowed } from '../lobby/catalogStartRulesFilter'
import { CustomSpellDialog } from './CustomSpellDialog'
import { SpellCatalogDetails } from './SpellCatalogDetails'
import type { InventoryItem } from './inventory'
import {
  addCatalogSpellToKnown,
  addCustomSpellToKnown,
  canRemoveSheetSpell,
  countLearnedCantrips,
  countLearnedCantripsBySlug,
  countLearnedCantripsForSlug,
  countLearnedLeveled,
  countLearnedLeveledForSlug,
  countLockedFeatureCantrips,
  countPreparedLeveled,
  countPreparedLeveledBySlug,
  groupSpellsByLevel,
  isCustomSheetSpell,
  knownHasCatalogIdForSlug,
  otherClassBindingsForCatalog,
  prepareCapForSpell,
  setSpellPrepared,
  spellSourceBadge,
  updateCustomSheetSpell,
  type CustomSheetSpellInput,
  type SheetSpell,
  type SpellsState,
} from './spells'

const CLASS_LABELS: Record<string, string> = {
  bard: 'Бард',
  cleric: 'Жрец',
  druid: 'Друид',
  paladin: 'Паладин',
  ranger: 'Следопыт',
  sorcerer: 'Чародей',
  warlock: 'Колдун',
  wizard: 'Волшебник',
  artificer: 'Изобретатель',
}

type GrimoireDialogProps = {
  open: boolean
  edition: RulesEdition
  spells: SpellsState
  /** Known casters: one «Добавить» that also marks ready; no prepare step. */
  knownCaster?: boolean
  /** Override learn budget (create pipeline passes fresh compute). */
  learnBudget?: SpellLearnBudget | null
  /** 2024 only: extra cantrips per class slug (Druid Magician +1), same value as the Play Desk budget. */
  extraCantripsBySlug?: Record<string, number>
  abilityModFor?: (ability: RacialSpellAbility) => number
  /** Character classes — restrict list to their spell lists + slot level. */
  classes?: ClassLevelEntry[]
  subclassCasters?: SubclassCasterOverlay[]
  /** Character purse — required to auto-debit paid spellbook copies. */
  coins?: CoinPurse | null
  /** Persist purse after a successful paid copy. */
  onCoinsChange?: (coins: CoinPurse) => void
  /** Inventory — bind/detect physical spellbook for wizard mode. */
  inventoryItems?: InventoryItem[]
  /** Prefocus class chip (create per-class accordion). */
  initialClassFilter?: string | null
  /** M4 §2.5 verbs: create / level-up / sheet. */
  accessContext?: SpellAccessContext
  /** Genie kind and other feature picks that widen a class list. */
  featurePicks?: FeaturePicksState | null
  /** Lobby start books — hides catalog spells outside allowed_sources (known rows stay). */
  allowedSources?: string[] | null
  onChange: (spells: SpellsState) => void
  onClose: () => void
  onToast?: (message: string) => void
}

function entryLevel(entry: CatalogEntry): number {
  return parseSpellCatalogData(entry.data).level
}

const SPELL_CATALOG_TIMEOUT_MS = 8_000

let bundledSpells2014: Promise<CatalogEntry[]> | null = null

/** Official 2014 list shipped with the app. Used when /catalog?kind=spell fails. */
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

export function GrimoireDialog({
  open,
  edition,
  spells,
  knownCaster = false,
  learnBudget: learnBudgetProp = null,
  extraCantripsBySlug,
  abilityModFor,
  classes = [],
  subclassCasters = [],
  coins = null,
  onCoinsChange,
  inventoryItems = [],
  initialClassFilter = null,
  accessContext = 'sheet',
  featurePicks = null,
  allowedSources = null,
  onChange,
  onClose,
  onToast,
}: GrimoireDialogProps) {
  const [entries, setEntries] = useState<CatalogEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [levelFilter, setLevelFilter] = useState<'all' | number>('all')
  const [bookFilter, setBookFilter] = useState('all')
  /** Status chips: replace the old Prepare «Все доступные / Подготовленные» split. */
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'prepared' | 'unprepared' | 'in_book'
  >('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null)

  const customOnSheet = useMemo(
    () => spells.known.filter((spell) => isCustomSheetSpell(spell)),
    [spells.known],
  )

  const knownCatalogIds = useMemo(() => {
    const ids = new Set<string>()
    for (const spell of spells.known) {
      if (spell.catalog_id) ids.add(spell.catalog_id)
    }
    return ids
  }, [spells.known])
  const editingCustom =
    editingCustomId == null
      ? null
      : (customOnSheet.find((spell) => spell.id === editingCustomId) ?? null)

  const hasExtraCantrips =
    is2024Edition(edition) &&
    Object.values(extraCantripsBySlug ?? {}).some((count) => count > 0)
  const access = useMemo(() => {
    const activeClasses = classes.filter((row) => row.name.trim() && row.level > 0)
    const classSlugs = characterSpellListSlugs(activeClasses, subclassCasters)
    const modFor = abilityModFor ?? (() => 0)
    const suggestion =
      activeClasses.length > 0
        ? suggestSpellcastingFromClasses({
            classes: activeClasses,
            subclassCasters,
            abilityModFor: modFor,
          })
        : null
    const budget =
      learnBudgetProp ??
      (activeClasses.length > 0
        ? resolveSpellLearnBudget({
            classes: activeClasses,
            subclassCasters,
            abilityModFor: modFor,
          })
        : null)
    const profiles =
      activeClasses.length > 0
        ? buildCastProfiles({
            classes: activeClasses,
            subclassCasters,
            abilityModFor: modFor,
            proficiencyBonus: 0,
          })
        : []
    const baseBudgets =
      activeClasses.length > 0
        ? resolveSpellLearnBudgets({
            classes: activeClasses,
            subclassCasters,
            abilityModFor: modFor,
            proficiencyBonus: 0,
          })
        : []
    const budgets = hasExtraCantrips
      ? overlayLearnBudgets2024(baseBudgets, activeClasses, extraCantripsBySlug)
      : baseBudgets
    // Access circle from character rules — sheet slots must not open higher circles.
    const maxSpellLevel = grimoireWizardMaxSpellLevel({
      profiles,
      fallbackFromSlots: suggestion
        ? highestSpellSlotLevel(suggestion.slots, suggestion.pact_slots)
        : 0,
    })
    const schoolGate = thirdCasterSchoolGate(activeClasses, subclassCasters, edition)
    return {
      classSlugs,
      maxSpellLevel,
      schoolGate,
      hasCaster: classSlugs.length > 0,
      budget,
      budgets,
      profiles,
      suggestion,
    }
  }, [classes, subclassCasters, learnBudgetProp, abilityModFor, hasExtraCantrips, extraCantripsBySlug])

  const mode = access.budget?.mode ?? (knownCaster ? 'known' : 'prepared_list')
  const maxPrepared = access.budget?.maxPrepared ?? spells.max_prepared
  const learnedCantrips = countLearnedCantrips(spells.known)
  const learnedLeveled = countLearnedLeveled(spells.known)
  const preparedCount = countPreparedLeveled(spells.known)
  const cantripsBySlug = countLearnedCantripsBySlug(spells.known)
  const tomeCantrips = countLockedFeatureCantrips(spells.known)
  const namedCantripMeta = formatNamedCantripBudgets(access.budgets, cantripsBySlug, {
    tomeExtra: tomeCantrips,
  })

  /** M5: one shelf per caster profile (alone-max, not shared slots). */
  const baseShelves: GrimoireShelfSource[] = useMemo(() => {
    const built = buildGrimoireShelfSources(access.profiles)
    return built.map((shelf) => {
      const enrichSubclass = (row: ClassLevelEntry | undefined): GrimoireShelfSource => {
        if (!row) return shelf
        const subclassSlug =
          shelf.subclassSlug || resolveSubclassSlugFromClassRow(row) || null
        return subclassSlug ? { ...shelf, subclassSlug } : shelf
      }
      if (shelf.slug === 'sorcerer' || shelf.listSlug === 'sorcerer') {
        const sorcerer = classes.find((row) => /чародей|sorcerer/i.test(row.name))
        return enrichSubclass(sorcerer)
      }
      if (shelf.slug !== 'warlock' && shelf.listSlug !== 'warlock') return shelf
      const warlock = classes.find((row) => /колдун|warlock/i.test(row.name))
      if (!warlock) return shelf
      const subclassSlug =
        shelf.subclassSlug || resolveSubclassSlugFromClassRow(warlock) || null
      const pickKey = `${warlock.id}:genies_vessel`
      const kind =
        shelf.genieKind ??
        (featurePicks && typeof featurePicks.values[pickKey] === 'string'
          ? (featurePicks.values[pickKey] as string)
          : null)
      return {
        ...shelf,
        ...(subclassSlug ? { subclassSlug } : {}),
        ...(kind ? { genieKind: kind } : {}),
      }
    })
  }, [access.profiles, classes, featurePicks])
  const [bardSpellsTick, setBardSpellsTick] = useState(0)
  const bardRow2024 = useMemo(() => {
    if (!is2024Edition(edition)) return null
    return (
      classes.find((row) => row.level > 0 && resolveClassFeatureSlug(row.name) === 'bard') ?? null
    )
  }, [classes, edition])
  useLayoutEffect(() => {
    if (!open) return
    if (!document.documentElement.hasAttribute('data-v2')) return
    if (!document.querySelector('.v2-shell--create')) return

    const fitWholeSpellRows = () => {
      const dialog = document.querySelector('[role=dialog]')
      const body = dialog?.querySelector('.ui-dialog__body')
      if (!(dialog instanceof HTMLElement) || !(body instanceof HTMLElement)) return
      body.style.maxHeight = ''
      const bodyBox = body.getBoundingClientRect()
      const actions = dialog.querySelector('.ui-dialog__actions')
      const clipBottom = Math.min(
        bodyBox.bottom,
        actions instanceof HTMLElement ? actions.getBoundingClientRect().top : bodyBox.bottom,
      )
      const available = clipBottom - bodyBox.top
      const rows = [...body.querySelectorAll('.prepare-row--spell')]
      if (!rows.length || available <= 0) return
      const bodyTop = bodyBox.top
      let lastWhole = 0
      for (const row of rows) {
        if (!(row instanceof HTMLElement)) continue
        const bottom = row.getBoundingClientRect().bottom - bodyTop + body.scrollTop
        if (bottom <= available + 0.5) lastWhole = bottom
        else break
      }
      if (lastWhole > 0 && lastWhole + 0.5 < available) {
        body.style.maxHeight = `${Math.ceil(lastWhole)}px`
      }
    }

    fitWholeSpellRows()
    const frame = requestAnimationFrame(fitWholeSpellRows)
    const timer = window.setTimeout(fitWholeSpellRows, 80)
    const later = window.setTimeout(fitWholeSpellRows, 240)
    const dialog = document.querySelector('[role=dialog]')
    const body = dialog?.querySelector('.ui-dialog__body')
    const observer = new ResizeObserver(() => fitWholeSpellRows())
    const mutations = new MutationObserver(() => fitWholeSpellRows())
    if (body instanceof HTMLElement) {
      observer.observe(body)
      mutations.observe(body, { childList: true, subtree: true })
    }
    window.addEventListener('resize', fitWholeSpellRows)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      window.clearTimeout(later)
      observer.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', fitWholeSpellRows)
      const nextBody = document.querySelector('.ui-dialog__body')
      if (nextBody instanceof HTMLElement) nextBody.style.maxHeight = ''
    }
  }, [open])

  useEffect(() => {
    if (!open || !bardRow2024) return undefined
    let alive = true
    void ensureBardSpells2024().then(() => {
      if (alive) setBardSpellsTick((tick) => tick + 1)
    })
    return () => {
      alive = false
    }
  }, [open, bardRow2024])
  const bardSecrets = useMemo(() => {
    if (!bardRow2024) return null
    const bardLevel = Math.max(1, Math.floor(bardRow2024.level) || 1)
    const cap = magicalSecretsOffListCap2024(bardLevel)
    const used = spells.known.filter(
      (spell) => isBardPreparedBudgetRow2024(spell, 'bard') && isOffBardList2024(spell),
    ).length
    const swapRaw = featurePicks
      ? getFeaturePick(featurePicks, bardRow2024.id, BARD_PREPARED_SWAP_PICK_ID_2024)
      : null
    return {
      bardLevel,
      cap,
      used,
      open: cap > 0 && used < cap,
      swapAvailable: bardSwapAvailable2024(swapRaw, bardLevel),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bardRow2024, spells.known, featurePicks, bardSpellsTick])
  /** Magical Secrets: 2024 bard sees Wizard / Druid / Cleric leveled spells from level 10. */
  const shelves: GrimoireShelfSource[] = useMemo(() => {
    if (!bardSecrets || bardSecrets.cap <= 0) return baseShelves
    return baseShelves.map((shelf) =>
      shelf.slug === 'bard' && !shelf.extraListSlugs
        ? { ...shelf, extraListSlugs: ['wizard', 'druid', 'cleric'] }
        : shelf,
    )
  }, [baseShelves, bardSecrets])
  const wizardRow = useMemo(() => {
    return (
      classes.find((item) => {
        const name = item.name.trim().toLowerCase()
        return name === 'волшебник' || name === 'wizard' || name === 'маг'
      }) ?? null
    )
  }, [classes])
  const wizardLevel = useMemo(() => {
    if (wizardRow) return Math.max(1, Math.floor(wizardRow.level) || 1)
    if (access.budget?.slug === 'wizard') {
      const leveled = classes.find((item) => item.level > 0)
      return Math.max(1, Math.floor(leveled?.level ?? 1) || 1)
    }
    return 1
  }, [wizardRow, classes, access.budget?.slug])
  const wizardSubclassSlug = useMemo(() => {
    const raw = wizardRow?.subclass_name?.trim() || ''
    if (!raw) return null
    return resolveSubclassFeatureSlug(raw) ?? raw.toLowerCase().replace(/\s+/g, '_')
  }, [wizardRow?.subclass_name])
  const wizardSubclassSlug2024 = useMemo(() => {
    if (edition !== '2024') return null
    return pickWizardSavantSlug(wizardRow?.subclass_catalog_id, wizardSubclassSlug)
  }, [edition, wizardRow?.subclass_catalog_id, wizardSubclassSlug])
  const copyMods = useMemo(
    () =>
      edition === '2024'
        ? resolveWizardCopyMods2024({
            subclassSlug: wizardSubclassSlug2024,
            wizardLevel,
          })
        : resolveWizardCopyMods({
            subclassSlug: wizardSubclassSlug,
            wizardLevel,
          }),
    [edition, wizardSubclassSlug, wizardSubclassSlug2024, wizardLevel],
  )
  const thirdCasterLevel = useMemo(() => {
    if (!access.schoolGate) return 0
    const host = classes.find((row) => row.level > 0 && row.name.trim())
    return Math.max(0, Math.floor(host?.level ?? 0))
  }, [access.schoolGate, classes])
  const anySchoolSlots = access.schoolGate ? thirdCasterAnySchoolSlots(thirdCasterLevel) : 0
  const anySchoolUsed = access.schoolGate
    ? countThirdCasterAnySchoolSpells(spells.known, access.schoolGate)
    : 0

  function schoolBudgetBlock(level: number, school: string): string | null {
    if (!access.schoolGate || level <= 0) return null
    if (
      thirdCasterSchoolAllows({
        level,
        school,
        restrictedSchools: access.schoolGate,
        anySchoolUsed,
        anySchoolSlots,
      })
    ) {
      return null
    }
    const pair =
      access.schoolGate.includes('abjuration')
        ? 'ограждение или воплощение'
        : 'очарование или иллюзия'
    return `Лимит любой школы ${anySchoolUsed}/${anySchoolSlots}. Остальные известные — ${pair}.`
  }

  const freeBookLeft =
    mode === 'spellbook' ? remainingFreeSpellbookSlots(spells.known, wizardLevel) : 0
  const uiCopy = spellAccessUiCopy(mode, accessContext)
  const unpreparedOnSheet = spells.known.filter((s) => s.level > 0 && !s.prepared).length

  // Slice 2: keep physical book binding fresh when dialog opens.
  useEffect(() => {
    if (!open || mode !== 'spellbook') return
    const synced = syncWizardSpellbookWithInventory({
      isWizard: true,
      spells,
      items: inventoryItems,
    })
    if (synced.changed) {
      onChange(synced.spells)
      if (synced.message) onToast?.(synced.message)
    }
    // Only on open / inventory id set — avoid loops on every spells change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, inventoryItems.map((item) => item.id).join('|')])

  const bookStatus = mode === 'spellbook' ? wizardSpellbookStatusLabel(spells) : null
  const canWriteToBook =
    mode !== 'spellbook' || wizardHasUsableSpellbook(spells)

  const classFilters = useMemo(() => {
    if (!access.hasCaster) return []
    const chips = access.classSlugs.map((id) => ({
      id,
      label: CLASS_LABELS[id] ?? id,
    }))
    if (chips.length > 1) {
      return [{ id: 'all', label: 'Мои классы' }, ...chips]
    }
    return chips
  }, [access.classSlugs, access.hasCaster])

  useEffect(() => {
    if (!open) return
    const focus = initialClassFilter?.trim().toLowerCase() || null
    if (focus && access.classSlugs.includes(focus)) {
      setClassFilter(focus)
      return
    }
    // Default filter to the character's lists (not the full catalog).
    if (access.classSlugs.length === 1) {
      setClassFilter(access.classSlugs[0]!)
    } else {
      setClassFilter('all')
    }
  }, [open, access.classSlugs.join('|'), initialClassFilter])

  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setError(null)

    const apply = (items: CatalogEntry[]) => {
      if (!active) return
      if (!Array.isArray(items) || items.length === 0) {
        setEntries([])
        setError('Не удалось загрузить гримуар')
        return
      }
      // Bundled JSON may still list SRD aliases; API already hides is_active=false.
      const visible = items.filter((entry) => entry.is_active !== false)
      setEntries(visible)
      setError(null)
    }

    withTimeout(listCatalogEntries({ kind: 'spell', edition }), SPELL_CATALOG_TIMEOUT_MS)
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) return items
        if (edition !== '2014') return []
        return loadBundledSpells2014()
      })
      .catch(() => (edition === '2014' ? loadBundledSpells2014() : []))
      .then((items) => {
        apply(items)
      })
      .catch(() => {
        apply([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [open, edition])

  const bookOptions = useMemo(() => {
    const books = new Set<string>()
    for (const entry of entries) {
      const book = parseSpellCatalogData(entry.data).source_book?.trim()
      if (book) books.add(book)
    }
    const preferred = ['PHB', 'XGE', 'TCE', 'EEPC', 'EGW', 'FTD', 'SCC', 'AI']
    const rest = [...books].filter((b) => !preferred.includes(b)).sort()
    return ['all', ...preferred.filter((b) => books.has(b)), ...rest]
  }, [entries])

  const available = useMemo(() => {
    if (!access.hasCaster) return []
    const shelfList = shelves.length > 0 ? shelves : []
    return entries.filter((entry) => {
      const parsed = parseSpellCatalogData(entry.data)
      const classSlugs = catalogEntryClasses(entry)
      const level = catalogEntryLevel(entry)

      if (shelfList.length > 0) {
        // Union of all caster shelves with per-class alone-max (M5).
        if (
          !catalogSpellMatchesAnyShelf(
            classSlugs,
            level,
            shelfList,
            parsed.subclasses,
            entry.slug,
          )
        ) {
          return false
        }
        if (
          bardSecrets &&
          !bardSecrets.open &&
          level > 0 &&
          !spells.known.some((spell) => spell.catalog_id === entry.id) &&
          !catalogSpellMatchesAnyShelf(
            classSlugs,
            level,
            baseShelves,
            parsed.subclasses,
            entry.slug,
          )
        ) {
          return false
        }
        if (isTceAdditionalClericSpellSlug2014(entry.slug)) {
          const clericEntry = (classes ?? []).find(
            (row) => resolveClassCasterSlug(row.name) === 'cleric',
          )
          if (clericEntry) {
            const picks = featurePicks ?? { values: {} }
            const additionalOn =
              getFeaturePick(picks, clericEntry.id, TCE_ADDITIONAL_CLERIC_SPELLS_FEATURE_ID) === 'on'
            if (
              !cleric2014SpellOnClassList({
                spellSlug: entry.slug,
                classes: parsed.classes,
                tceAdditionalClasses: parsed.tce_additional_classes,
                additionalClericSpellsOn: additionalOn,
              })
            ) {
              return false
            }
          }
        }
        if (isTceAdditionalPaladinSpellSlug2014(entry.slug)) {
          const paladinEntry = (classes ?? []).find(
            (row) => resolveClassCasterSlug(row.name) === 'paladin',
          )
          if (paladinEntry) {
            const picks = featurePicks ?? { values: {} }
            const additionalOn =
              getFeaturePick(picks, paladinEntry.id, TCE_ADDITIONAL_PALADIN_SPELLS_FEATURE_ID) ===
              'on'
            if (
              !paladin2014SpellOnClassList({
                spellSlug: entry.slug,
                classes: parsed.classes,
                tceAdditionalClasses: parsed.tce_additional_classes,
                additionalPaladinSpellsOn: additionalOn,
              })
            ) {
              return false
            }
          }
        }
        if (isTceAdditionalSorcererSpellSlug2014(entry.slug)) {
          const sorcererEntry = (classes ?? []).find(
            (row) => resolveClassCasterSlug(row.name) === 'sorcerer',
          )
          if (sorcererEntry) {
            const picks = featurePicks ?? { values: {} }
            const additionalOn =
              getFeaturePick(picks, sorcererEntry.id, TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID) ===
              'on'
            if (
              !sorcerer2014SpellOnClassList({
                spellSlug: entry.slug,
                classes: parsed.classes,
                tceAdditionalClasses: parsed.tce_additional_classes,
                additionalSorcererSpellsOn: additionalOn,
              })
            ) {
              return false
            }
          }
        }
        if (isTceAdditionalDruidSpellSlug2014(entry.slug)) {
          const druidEntry = (classes ?? []).find(
            (row) => resolveClassCasterSlug(row.name) === 'druid',
          )
          if (druidEntry) {
            const picks = featurePicks ?? { values: {} }
            const additionalOn =
              getFeaturePick(picks, druidEntry.id, TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID) === 'on'
            if (
              !druid2014SpellOnClassList({
                spellSlug: entry.slug,
                classes: parsed.classes,
                tceAdditionalClasses: parsed.tce_additional_classes,
                additionalDruidSpellsOn: additionalOn,
              })
            ) {
              return false
            }
          }
        }
        if (isTceAdditionalWarlockSpellSlug2014(entry.slug)) {
          const warlockEntry = (classes ?? []).find(
            (row) => resolveClassCasterSlug(row.name) === 'warlock',
          )
          if (warlockEntry) {
            const picks = featurePicks ?? { values: {} }
            const additionalOn =
              getFeaturePick(picks, warlockEntry.id, TCE_ADDITIONAL_WARLOCK_SPELLS_FEATURE_ID) ===
              'on'
            if (
              !warlock2014SpellOnClassList({
                spellSlug: entry.slug,
                classes: parsed.classes,
                tceAdditionalClasses: parsed.tce_additional_classes,
                additionalWarlockSpellsOn: additionalOn,
              })
            ) {
              return false
            }
          }
        }
        if (isTceAdditionalWizardSpellSlug2014(entry.slug)) {
          const wizardEntry = (classes ?? []).find(
            (row) => resolveClassCasterSlug(row.name) === 'wizard',
          )
          if (wizardEntry) {
            const picks = featurePicks ?? { values: {} }
            const additionalOn =
              getFeaturePick(picks, wizardEntry.id, TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID) ===
              'on'
            if (
              !wizard2014SpellOnClassList({
                spellSlug: entry.slug,
                classes: parsed.classes,
                tceAdditionalClasses: parsed.tce_additional_classes,
                additionalWizardSpellsOn: additionalOn,
              })
            ) {
              return false
            }
          }
        }
      } else {
        const onList = access.classSlugs.some((slug) => {
          const shelf = shelves.find((row) => row.slug === slug)
          return (
            spellAvailableOnClassList({
              classes: parsed.classes,
              subclasses: parsed.subclasses,
              classSlug: slug,
              subclassSlug:
                shelf?.subclassSlug ??
                (slug === 'wizard' ? wizardSubclassSlug : null),
            }) ||
            pack04ExtraClassList({
              catalogClasses: parsed.classes,
              spellSlug: entry.slug,
              shelfSlug: slug,
              subclassSlug:
                shelf?.subclassSlug ??
                (slug === 'wizard' ? wizardSubclassSlug : null),
              genieKind: shelf?.genieKind,
            })
          )
        })
        if (!onList) return false
        if (parsed.level > 0 && parsed.level > access.maxSpellLevel) return false
      }

      if (!spellCatalogEntryAllowed(entry, allowedSources, knownCatalogIds)) return false

      return true
    })
  }, [
    entries,
    access,
    shelves,
    baseShelves,
    bardSecrets,
    spells.known,
    wizardSubclassSlug,
    allowedSources,
    knownCatalogIds,
    featurePicks,
    classes,
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return available.filter((entry) => {
      const parsed = parseSpellCatalogData(entry.data)
      if (levelFilter !== 'all' && parsed.level !== levelFilter) return false
      if (classFilter !== 'all' && !parsed.classes.includes(classFilter)) return false
      if (bookFilter !== 'all' && parsed.source_book !== bookFilter) return false

      if (statusFilter !== 'all') {
        const sheet = spells.known.find((spell) => spell.catalog_id === entry.id)
        if (statusFilter === 'prepared') {
          if (!(sheet && sheet.level > 0 && sheet.prepared)) return false
        } else if (statusFilter === 'unprepared') {
          // Class-list / book rows not in today's set (includes not yet on sheet).
          if (parsed.level <= 0) return false
          if (sheet?.prepared) return false
          if (mode === 'spellbook' && sheet && sheet.in_spellbook === false) return false
        } else if (statusFilter === 'in_book') {
          if (!(sheet && sheet.level > 0 && sheet.in_spellbook !== false)) return false
        }
      }

      if (!q) return true
      const hay = `${entry.name_ru} ${entry.name_en ?? ''} ${entry.slug} ${parsed.source_book}`.toLowerCase()
      return hay.includes(q)
    })
  }, [
    available,
    query,
    classFilter,
    levelFilter,
    bookFilter,
    statusFilter,
    spells.known,
    mode,
  ])

  function entriesToLevelGroups(list: CatalogEntry[]) {
    const asSpells = list.map((entry) => {
      const parsed = parseSpellCatalogData(entry.data)
      return {
        id: entry.id,
        name: entry.name_ru,
        catalog_id: entry.id,
        level: parsed.level,
        prepared: false,
        notes: '',
        casting_time: parsed.casting_time_label,
        range: parsed.range,
        attack_or_save: parsed.attack_or_save,
        damage: parsed.damage,
        concentration: parsed.concentration,
        ritual: parsed.ritual,
        duration: parsed.duration,
        school: parsed.school,
        source_book: parsed.source_book,
      }
    })
    return groupSpellsByLevel(asSpells)
  }

  /**
   * M5: when viewing all classes with ≥2 shelves, group by shelf (полка),
   * then by level. Single class / mono → level groups only.
   */
  const shelfSections = useMemo(() => {
    const showShelves = classFilter === 'all' && shelves.length > 1
    if (!showShelves) {
      const shelf =
        classFilter !== 'all'
          ? shelves.find((row) => row.slug === classFilter) ?? null
          : shelves[0] ?? null
      return [
        {
          shelf,
          groups: entriesToLevelGroups(filtered),
        },
      ]
    }
    return shelves.map((shelf) => {
      const list = filtered.filter((entry) => {
        const parsed = parseSpellCatalogData(entry.data)
        return catalogSpellMatchesShelf(
          catalogEntryClasses(entry),
          catalogEntryLevel(entry),
          shelf,
          parsed.subclasses,
          entry.slug,
        )
      })
      return { shelf, groups: entriesToLevelGroups(list) }
    })
  }, [filtered, shelves, classFilter])

  const levelOptions = useMemo(() => {
    const levels = new Set(available.map(entryLevel))
    return [...levels].sort((a, b) => a - b)
  }, [available])

  function acquisitionSlugForEntry(
    entry: CatalogEntry,
    shelfSlug?: string | null,
  ): string | null {
    if (shelfSlug) return shelfSlug
    const parsed = parseSpellCatalogData(entry.data)
    return resolveSpellAcquisitionSlug({
      catalogClassSlugs: parsed.classes,
      profiles: access.profiles,
      classFilter,
    })
  }

  function shelfModeLabel(shelf: GrimoireShelfSource | null): string {
    if (!shelf?.mode) return ''
    if (shelf.mode === 'known') return 'известные'
    if (shelf.mode === 'spellbook') return 'книга'
    return 'подготовка'
  }

  function cantripCapReached(forSlug?: string | null): boolean {
    if (access.budgets.length > 1) {
      const slug =
        forSlug ??
        (classFilter !== 'all' ? classFilter : null)
      if (slug) {
        const budget = access.budgets.find((row) => row.slug === slug)
        if (!budget) return false
        return countLearnedCantripsForSlug(spells.known, slug) >= budget.cantrips
      }
      const totalCap = totalCantripsBudget(access.budgets)
      return learnedCantrips >= totalCap
    }
    const cap = access.budget?.cantrips
    if (cap == null) return false
    return learnedCantrips >= cap
  }

  function leveledLearnCapReached(forSlug?: string | null): boolean {
    if (access.budgets.length > 1) {
      const slug =
        forSlug ??
        (classFilter !== 'all' ? classFilter : null)
      if (slug) {
        const budget = access.budgets.find((row) => row.slug === slug)
        const cap = budget?.leveledKnown
        if (cap == null) return false
        if (budget?.mode === 'spellbook') {
          if (freeBookLeft > 0) return false
          if (onCoinsChange) return false
          return countLearnedLeveledForSlug(spells.known, slug) >= cap
        }
        return countLearnedLeveledForSlug(spells.known, slug) >= cap
      }
    }
    const cap = access.budget?.leveledKnown
    if (cap == null) return false
    if (mode === 'spellbook') {
      // Soft free budget: paid copies may exceed. Block only when no free
      // slots left AND we cannot attempt a paid copy (no purse wiring).
      if (freeBookLeft > 0) return false
      if (onCoinsChange) return false
      return learnedLeveled >= cap
    }
    return learnedLeveled >= cap
  }

  function spellbookCopyGp(entry: CatalogEntry): number {
    if (mode !== 'spellbook') return 0
    const parsed = parseSpellCatalogData(entry.data)
    if (parsed.level <= 0) return 0
    return previewSpellbookAddGp({
      spellLevel: parsed.level,
      spellSchool: parsed.school,
      known: spells.known,
      wizardLevel,
      mods: copyMods,
    })
  }

  /** MAG-01: per-class prepare cap — warlock known must not block paladin. */
  function prepareCapReached(spell?: SheetSpell | null, shelfSlug?: string | null): boolean {
    if (spell) {
      const scoped = prepareCapForSpell(spell, access.budgets, maxPrepared)
      if (scoped.maxPrepared == null) return false
      if (scoped.scopeSlug) {
        return (countPreparedLeveledBySlug(spells.known)[scoped.scopeSlug] ?? 0) >= scoped.maxPrepared
      }
      return countPreparedLeveled(spells.known) >= scoped.maxPrepared
    }
    if (shelfSlug) {
      const budget = access.budgets.find((row) => row.slug === shelfSlug)
      const cap = budget?.maxPrepared ?? maxPrepared
      if (cap == null) return false
      if (access.budgets.filter((row) => (row.maxPrepared ?? 0) > 0).length > 1) {
        return (countPreparedLeveledBySlug(spells.known)[shelfSlug] ?? 0) >= cap
      }
      return preparedCount >= cap
    }
    if (maxPrepared == null) return false
    return preparedCount >= maxPrepared
  }

  function addSpell(
    entry: CatalogEntry,
    prepare: boolean,
    shelfSlug?: string | null,
  ) {
    const parsed = parseSpellCatalogData(entry.data)
    const level = parsed.level
    if (!access.hasCaster) {
      onToast?.('Нет класса с заклинаниями')
      return
    }
    const divineSoul = shelves.some(
      (shelf) =>
        (shelf.slug === 'sorcerer' || shelf.listSlug === 'sorcerer') &&
        shelf.subclassSlug === 'divine_soul',
    )
    const acquireClasses =
      divineSoul && parsed.classes.includes('cleric')
        ? [...parsed.classes, 'sorcerer']
        : parsed.classes
    const acquisitionSlugPreview = resolveSpellAcquisitionSlug({
      catalogClassSlugs: acquireClasses,
      profiles: access.profiles,
      classFilter: shelfSlug?.trim() || classFilter,
    })
    if (
      sorcerer2014GrimoireAddBlocked({
        edition,
        classes,
        acquisitionClassSlug: acquisitionSlugPreview,
      })
    ) {
      onToast?.('Заклинания чародея 2014 — только при повышении уровня на листе')
      return
    }
    if (knownHasCatalogIdForSlug(spells.known, entry.id, acquisitionSlugPreview)) {
      onToast?.('Уже есть в списке этого класса')
      return
    }
    const onList = access.classSlugs.some((slug) => {
      const shelf = shelves.find((row) => row.slug === slug)
      const subclassSlug =
        shelf?.subclassSlug ?? (slug === 'wizard' ? wizardSubclassSlug : null)
      return (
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
          genieKind: shelf?.genieKind,
        }) ||
        (shelf ? spellOnShelfExtraLists(parsed.classes, level, shelf) : false)
      )
    })
    if (!onList) {
      onToast?.('Нет в списке заклинаний твоих классов')
      return
    }
    if (
      bardSecrets &&
      level > 0 &&
      !parsed.classes.includes('bard') &&
      acquisitionSlugPreview === 'bard' &&
      !bardSecrets.open
    ) {
      onToast?.(
        bardSecrets.cap <= 0
          ? 'Магические тайны открываются с 10 уровня барда'
          : `Вне списка Барда уже ${bardSecrets.used}/${bardSecrets.cap}: новый выбор откроется на следующем уровне барда`,
      )
      return
    }
    if (level > 0) {
      const shelf = acquisitionSlugPreview
        ? shelves.find((row) => row.slug === acquisitionSlugPreview)
        : null
      const aloneCap = shelf?.aloneMaxLevel ?? access.maxSpellLevel
      if (
        shelf
          ? !catalogSpellMatchesShelf(
              parsed.classes,
              level,
              shelf,
              parsed.subclasses,
              entry.slug,
            )
          : !catalogSpellMatchesAnyShelf(
              parsed.classes,
              level,
              shelves,
              parsed.subclasses,
              entry.slug,
            )
      ) {
        onToast?.(
          aloneCap > 0
            ? `Нет в списке класса / круг выше доступного этому классу (до ${aloneCap})`
            : 'Пока доступны только заговоры этого класса',
        )
        return
      }
    }
    const schoolBlock = schoolBudgetBlock(level, parsed.school || '')
    if (schoolBlock) {
      onToast?.(schoolBlock)
      return
    }
    const acquisitionSlug = acquisitionSlugForEntry(entry)
    const acquisitionProfile = access.profiles.find((row) => row.slug === acquisitionSlug)
    if (level <= 0 && cantripCapReached(acquisitionSlug)) {
      const budget = access.budgets.find((row) => row.slug === acquisitionSlug)
      const used = acquisitionSlug
        ? countLearnedCantripsForSlug(spells.known, acquisitionSlug)
        : learnedCantrips
      const cap =
        budget?.cantrips ??
        (access.budgets.length > 1
          ? totalCantripsBudget(access.budgets)
          : access.budget?.cantrips)
      onToast?.(
        namedCantripMeta
          ? `Лимит заговоров (${budget?.labelRu ?? 'класс'}): ${used}/${cap ?? '—'} · ${namedCantripMeta}`
          : `Лимит заговоров: ${used}/${cap ?? '—'}`,
      )
      return
    }
    if (level > 0) {
      const acquireMode = acquisitionProfile?.mode ?? mode
      const stubForCap = {
        id: 'grimoire-stub',
        name: entry.name_ru,
        level,
        prepared: false,
        class_slug: acquisitionSlug,
      } as SheetSpell
      if (acquireMode === 'prepared_list') {
        // Full-list casters prepare directly from the class list in grimoire.
        if (prepare && prepareCapReached(stubForCap, acquisitionSlug)) {
          const cap = prepareCapForSpell(stubForCap, access.budgets, maxPrepared)
          const used = cap.scopeSlug
            ? (countPreparedLeveledBySlug(spells.known)[cap.scopeSlug] ?? 0)
            : preparedCount
          onToast?.(`Лимит подготовки: ${used}/${cap.maxPrepared ?? '—'}`)
          return
        }
      } else if (acquireMode !== 'spellbook' && leveledLearnCapReached(acquisitionSlug)) {
        const budget = access.budgets.find((row) => row.slug === acquisitionSlug)
        onToast?.(
          `Лимит известных (${budget?.labelRu ?? 'класс'}): ${
            acquisitionSlug
              ? countLearnedLeveledForSlug(spells.known, acquisitionSlug)
              : learnedLeveled
          }/${budget?.leveledKnown ?? access.budget?.leveledKnown ?? '—'}`,
        )
        return
      } else if (prepare && prepareCapReached(stubForCap, acquisitionSlug)) {
        const cap = prepareCapForSpell(stubForCap, access.budgets, maxPrepared)
        const used = cap.scopeSlug
          ? (countPreparedLeveledBySlug(spells.known)[cap.scopeSlug] ?? 0)
          : preparedCount
        onToast?.(`Лимит подготовки: ${used}/${cap.maxPrepared ?? '—'}`)
        return
      }
    }

    if (mode === 'spellbook' && level > 0) {
      if (!canWriteToBook) {
        onToast?.(
          spells.wizard_spellbook?.bookLost
            ? 'Книга заклинаний утеряна — нельзя вносить новые заклинания'
            : 'Нужна книга заклинаний в инвентаре (привяжи предмет или возьми стартовую)',
        )
        return
      }
      const payment = resolveSpellbookAddPayment({
        spellLevel: level,
        spellSchool: parsed.school,
        known: spells.known,
        wizardLevel,
        coins: coins ?? null,
        mods: copyMods,
      })
      if (!payment.ok) {
        onToast?.(payment.message)
        return
      }
      if (!payment.free) {
        if (!onCoinsChange) {
          onToast?.(
            payment.cost
              ? `Нужно ${formatGpTotal(payment.cost.gp)} зм в кошельке (бесплатный объём книги исчерпан)`
              : 'Нужен кошелёк персонажа для платной копии',
          )
          return
        }
        onCoinsChange(payment.coins)
      }
      const nextKnown = addCatalogSpellToKnown(spells.known, entry, {
        prepare,
        maxPrepared,
        spellbook_acquisition: payment.acquisition,
        in_spellbook: true,
        class_slug: acquisitionSlug,
        class_entry_id: acquisitionProfile?.id ?? null,
      })
      onChange({
        ...spells,
        known: nextKnown,
        max_prepared: maxPrepared ?? spells.max_prepared,
      })
      const prepSuffix = prepare ? ' и подготовлено' : ''
      onToast?.(
        payment.free
          ? `В книгу${prepSuffix}: ${entry.name_ru} · ${payment.message}`
          : `В книгу${prepSuffix}: ${entry.name_ru} · ${payment.message}`,
      )
      return
    }

    const acquireMode = acquisitionProfile?.mode ?? mode
    const siblings = otherClassBindingsForCatalog(
      spells.known,
      entry.id,
      acquisitionSlug,
    )
    const nextKnown = addCatalogSpellToKnown(spells.known, entry, {
      prepare: acquireMode === 'known' ? true : prepare,
      maxPrepared,
      class_slug: acquisitionSlug,
      class_entry_id: acquisitionProfile?.id ?? null,
    })
    onChange({
      ...spells,
      known: nextKnown,
      max_prepared: maxPrepared ?? spells.max_prepared,
    })
    const dualWarn =
      siblings.length > 0 && acquisitionSlug
        ? (() => {
            const budget = access.budgets.find((row) => row.slug === acquisitionSlug)
            const label = budget?.labelRu ?? CLASS_LABELS[acquisitionSlug] ?? acquisitionSlug
            const used =
              level <= 0
                ? countLearnedCantripsForSlug(nextKnown, acquisitionSlug)
                : countLearnedLeveledForSlug(nextKnown, acquisitionSlug)
            const cap =
              level <= 0
                ? budget?.cantrips
                : budget?.leveledKnown
            const cost =
              level <= 0
                ? `займёт 1 заговор (${used}/${cap ?? '—'})`
                : budget?.mode === 'known'
                  ? `займёт 1 из ${cap ?? 'N'} известных`
                  : 'займёт слот подготовки'
            return `Также выбрано как ${label} — ${cost}`
          })()
        : null
    if (level <= 0) {
      onToast?.(
        dualWarn ? `Заговор: ${entry.name_ru}. ${dualWarn}` : `Заговор: ${entry.name_ru}`,
      )
      return
    }
    if (acquireMode === 'known') {
      onToast?.(
        dualWarn ? `Известно: ${entry.name_ru}. ${dualWarn}` : `Известно: ${entry.name_ru}`,
      )
      return
    }
    if (acquireMode === 'prepared_list') {
      onToast?.(
        prepare
          ? dualWarn
            ? `На лист и подготовлено: ${entry.name_ru}. ${dualWarn}`
            : `На лист и подготовлено: ${entry.name_ru}`
          : dualWarn
            ? `На лист: ${entry.name_ru}. ${dualWarn}`
            : `На лист (доступно к подготовке): ${entry.name_ru}`,
      )
      return
    }
    onToast?.(
      prepare
        ? `Подготовлено: ${entry.name_ru}`
        : dualWarn
          ? `Добавлено: ${entry.name_ru}. ${dualWarn}`
          : `Добавлено: ${entry.name_ru}`,
    )
  }

  function togglePrepareOnSheet(entry: CatalogEntry) {
    const existing = knownSpellForCatalog(entry.id)
    if (!existing || existing.level <= 0) return
    const nextPrepared = !existing.prepared
    const cap = prepareCapForSpell(existing, access.budgets, maxPrepared)
    if (nextPrepared && prepareCapReached(existing)) {
      const used = cap.scopeSlug
        ? (countPreparedLeveledBySlug(spells.known)[cap.scopeSlug] ?? 0)
        : preparedCount
      onToast?.(`Лимит подготовки: ${used}/${cap.maxPrepared ?? '—'}`)
      return
    }
    onChange({
      ...spells,
      known: setSpellPrepared(spells.known, existing.id, nextPrepared, cap.maxPrepared, {
        scopeSlug: cap.scopeSlug,
      }),
      max_prepared: maxPrepared ?? spells.max_prepared,
    })
  }

  /** Prefer the binding for the active shelf / class filter / acquisition slug. */
  function knownSpellForCatalog(
    catalogId: string,
    shelfSlug?: string | null,
  ): SheetSpell | undefined {
    const entry = entries.find((row) => row.id === catalogId)
    const slug =
      shelfSlug?.trim() ||
      (entry ? acquisitionSlugForEntry(entry, shelfSlug) : null) ||
      (classFilter !== 'all' ? classFilter : null)
    if (slug) {
      const hit = spells.known.find(
        (spell) =>
          spell.catalog_id === catalogId &&
          (spell.class_slug ?? '').trim().toLowerCase() === slug,
      )
      if (hit) return hit
      if (shelfSlug || classFilter !== 'all') return undefined
    }
    return spells.known.find((spell) => spell.catalog_id === catalogId)
  }

  function grimoireCanRemoveSheetSpell(spell: SheetSpell): boolean {
    if (sorcerer2014GrimoireManualBlocked({ edition, classes, spell })) return false
    return canRemoveSheetSpell(spell)
  }

  function removeSpell(entry: CatalogEntry) {
    const onSheet = knownSpellForCatalog(entry.id)
    if (!onSheet) return
    if (!grimoireCanRemoveSheetSpell(onSheet)) {
      onToast?.('Это заклинание нельзя снять с листа')
      return
    }
    const nextKnown =
      mode === 'spellbook' && onSheet.level > 0
        ? removeLeveledSpellFromWizardBook(spells.known, onSheet.id)
        : spells.known.filter((spell) => spell.id !== onSheet.id)
    onChange({
      ...spells,
      known: nextKnown,
    })
    onToast?.(`Снято с листа: ${entry.name_ru}`)
  }

  function removeCustomSpell(spell: SheetSpell) {
    if (!grimoireCanRemoveSheetSpell(spell)) {
      onToast?.('Это заклинание нельзя снять с листа')
      return
    }
    const nextKnown =
      mode === 'spellbook' && spell.level > 0
        ? removeLeveledSpellFromWizardBook(spells.known, spell.id)
        : spells.known.filter((row) => row.id !== spell.id)
    onChange({
      ...spells,
      known: nextKnown,
    })
    onToast?.(`Снято с листа: ${spell.name}`)
    setCustomOpen(false)
    setEditingCustomId(null)
  }

  function wizardPrepChangeBlocked(spell: SheetSpell): boolean {
    if (mode !== 'spellbook' || !spells.wizard_prep_locked) return false
    const cap = prepareCapForSpell(spell, access.budgets, maxPrepared)
    return cap.scopeSlug === 'wizard' || !cap.scopeSlug
  }

  function togglePrepareCustom(spell: SheetSpell) {
    if (spell.level <= 0) return
    const nextPrepared = !spell.prepared
    if (wizardPrepChangeBlocked(spell)) {
      onToast?.('Подготовку волшебника можно менять только после продолжительного отдыха')
      return
    }
    const cap = prepareCapForSpell(spell, access.budgets, maxPrepared)
    if (nextPrepared && prepareCapReached(spell)) {
      const used = cap.scopeSlug
        ? (countPreparedLeveledBySlug(spells.known)[cap.scopeSlug] ?? 0)
        : preparedCount
      onToast?.(`Лимит подготовки: ${used}/${cap.maxPrepared ?? '—'}`)
      return
    }
    onChange({
      ...spells,
      known: setSpellPrepared(spells.known, spell.id, nextPrepared, cap.maxPrepared, {
        scopeSlug: cap.scopeSlug,
      }),
      max_prepared: maxPrepared ?? spells.max_prepared,
      ...(mode === 'spellbook' ? { wizard_prep_locked: true } : {}),
    })
  }

  /**
   * Custom spells skip catalog class-list membership (they are not in PHB lists),
   * but keep circle / school / quota / spellbook gates — same as official adds.
   */
  function addCustomSpell(input: CustomSheetSpellInput, prepare: boolean) {
    if (!access.hasCaster) {
      onToast?.('Нет класса с заклинаниями')
      return
    }
    const level = Math.max(0, Math.min(9, Math.floor(input.level)))
    if (level > 0 && level > access.maxSpellLevel) {
      onToast?.(
        access.maxSpellLevel > 0
          ? `Доступен круг до ${access.maxSpellLevel}`
          : 'Пока доступны только заговоры',
      )
      return
    }
    const customSchoolBlock = schoolBudgetBlock(level, input.school || '')
    if (customSchoolBlock) {
      onToast?.(customSchoolBlock)
      return
    }
    if (level <= 0 && cantripCapReached(classFilter !== 'all' ? classFilter : null)) {
      onToast?.(
        namedCantripMeta
          ? `Лимит заговоров: ${namedCantripMeta}`
          : `Лимит заговоров: ${learnedCantrips}/${
              access.budgets.length > 1
                ? totalCantripsBudget(access.budgets)
                : (access.budget?.cantrips ?? '—')
            }`,
      )
      return
    }
    if (level > 0) {
      const customSlug = classFilter !== 'all' ? classFilter : null
      if (mode === 'prepared_list') {
        if (prepare && prepareCapReached(null, customSlug)) {
          onToast?.(
            `Лимит подготовки: ${preparedCount}/${maxPrepared ?? '—'}`,
          )
          return
        }
      } else if (mode !== 'spellbook' && leveledLearnCapReached()) {
        onToast?.(
          `Лимит известных: ${learnedLeveled}/${access.budget?.leveledKnown ?? '—'}`,
        )
        return
      } else if (prepare && prepareCapReached(null, customSlug)) {
        onToast?.(
          `Лимит подготовки: ${preparedCount}/${maxPrepared ?? '—'}`,
        )
        return
      }
    }

    if (mode === 'spellbook' && level > 0) {
      if (!canWriteToBook) {
        onToast?.(
          spells.wizard_spellbook?.bookLost
            ? 'Книга заклинаний утеряна — нельзя вносить новые заклинания'
            : 'Нужна книга заклинаний в инвентаре (привяжи предмет или возьми стартовую)',
        )
        return
      }
      const payment = resolveSpellbookAddPayment({
        spellLevel: level,
        spellSchool: input.school,
        known: spells.known,
        wizardLevel,
        coins: coins ?? null,
        mods: copyMods,
      })
      if (!payment.ok) {
        onToast?.(payment.message)
        return
      }
      if (!payment.free) {
        if (!onCoinsChange) {
          onToast?.(
            payment.cost
              ? `Нужно ${formatGpTotal(payment.cost.gp)} зм в кошельке (бесплатный объём книги исчерпан)`
              : 'Нужен кошелёк персонажа для платной копии',
          )
          return
        }
        onCoinsChange(payment.coins)
      }
      const nextKnown = addCustomSpellToKnown(spells.known, input, {
        prepare,
        maxPrepared,
        spellbook_acquisition: payment.acquisition,
        in_spellbook: true,
      })
      onChange({
        ...spells,
        known: nextKnown,
        max_prepared: maxPrepared ?? spells.max_prepared,
      })
      const prepSuffix = prepare ? ' и подготовлено' : ''
      onToast?.(
        payment.free
          ? `В книгу${prepSuffix}: ${input.name.trim()} · ${payment.message}`
          : `В книгу${prepSuffix}: ${input.name.trim()} · ${payment.message}`,
      )
      setCustomOpen(false)
      setEditingCustomId(null)
      return
    }

    const nextKnown = addCustomSpellToKnown(spells.known, input, {
      prepare: mode === 'known' ? true : prepare,
      maxPrepared,
    })
    onChange({
      ...spells,
      known: nextKnown,
      max_prepared: maxPrepared ?? spells.max_prepared,
    })
    const label = input.name.trim()
    if (level <= 0) {
      onToast?.(`Заговор: ${label}`)
    } else if (mode === 'known') {
      onToast?.(`Известно: ${label}`)
    } else if (mode === 'prepared_list') {
      onToast?.(
        prepare
          ? `На лист и подготовлено: ${label}`
          : `На лист (доступно к подготовке): ${label}`,
      )
    } else {
      onToast?.(prepare ? `Подготовлено: ${label}` : `Добавлено: ${label}`)
    }
    setCustomOpen(false)
    setEditingCustomId(null)
  }

  function saveCustomSpell(input: CustomSheetSpellInput, options: { prepare: boolean }) {
    if (editingCustom) {
      const nextKnown = spells.known.map((row) =>
        row.id === editingCustom.id ? updateCustomSheetSpell(row, input) : row,
      )
      onChange({ ...spells, known: nextKnown })
      onToast?.(`Сохранено: ${input.name.trim()}`)
      setCustomOpen(false)
      setEditingCustomId(null)
      return
    }
    addCustomSpell(input, options.prepare)
  }

  const shelfHint = describeGrimoireShelves(shelves)
  const accessHint = !access.hasCaster
    ? 'Нет класса с заклинаниями — гримуар пуст.'
    : shelfHint
      ? `Полки по классам: ${shelfHint}.`
      : access.maxSpellLevel > 0
        ? `Список классов · до ${access.maxSpellLevel} круга.`
        : 'Пока только заговоры из списка класса (ячеек ещё нет).'

  const budgetHint = (() => {
    if (!access.budget) return `${uiCopy.grimoireHint} ${accessHint}`
    const b = access.budget
    const cantripPart = namedCantripMeta
      ? namedCantripMeta
      : `заговоры ${learnedCantrips}/${b.cantrips}`
    if (access.budgets.length > 1) {
      const mcHint = multiclassSpellAccessHint(
        access.budgets.map((row) => ({ labelRu: row.labelRu, mode: row.mode })),
      )
      const shelfModes =
        shelves.length > 1
          ? shelves
              .map(
                (shelf) =>
                  `${shelf.labelRu}: ${spellLearnModeLabelRu(shelf.mode)}`,
              )
              .join(' · ')
          : ''
      return `${cantripPart}. ${mcHint}${shelfModes ? ` Полки: ${shelfModes}.` : ''} ${accessHint}`
    }
    if (b.mode === 'spellbook') {
      const freePart =
        freeBookLeft > 0
          ? `бесплатно ещё ${freeBookLeft}`
          : onCoinsChange
            ? 'далее — копия за золото из кошелька'
            : 'бесплатный объём исчерпан'
      return `${b.labelRu}: в книге ${learnedLeveled} · ${freePart} (лимит бесплатных ${b.leveledKnown ?? '—'}) · ${cantripPart} · ${uiCopy.readyLabel.toLowerCase()} ${preparedCount}/${b.maxPrepared ?? '—'}. ${uiCopy.grimoireHint} ${accessHint}`
    }
    if (b.mode === 'prepared_list') {
      return `${b.labelRu}: на листе ${learnedLeveled} · не подготовлено ${unpreparedOnSheet} · ${cantripPart} · ${uiCopy.readyLabel.toLowerCase()} ${preparedCount}/${b.maxPrepared ?? '—'}. ${uiCopy.grimoireHint} ${accessHint}`
    }
    const schoolHint = access.schoolGate
      ? ` Любая школа ${anySchoolUsed}/${anySchoolSlots}, остальное — ${
          access.schoolGate.includes('abjuration')
            ? 'ограждение или воплощение'
            : 'очарование или иллюзия'
        }.`
      : ''
    return `${b.labelRu}: известные ${learnedLeveled}/${b.leveledKnown ?? '—'} · ${cantripPart}.${schoolHint} ${uiCopy.grimoireHint} ${accessHint}`
  })()

  const dialogTitle =
    shelves.length > 1 ? 'Гримуар · полки классов' : uiCopy.grimoireTitle

  return (
    <>
    <Dialog
      open={open}
      title={dialogTitle}
      size="wide"
      primaryLabel="Готово"
      onPrimary={onClose}
      secondaryLabel="Закрыть"
      onSecondary={onClose}
    >
      <Stack gap={12}>
        <Text tone="muted">{budgetHint}</Text>
        {bardSecrets ? (
          <Text tone="muted" data-testid="bard-secrets-hint">
            {bardSecrets.cap > 0
              ? magicalSecretsOffListHintRu2024({
                  bardLevel: bardSecrets.bardLevel,
                  used: bardSecrets.used,
                  swapAvailable: bardSecrets.swapAvailable,
                })
              : `Барду можно заменить одно подготовленное заклинание при получении уровня; замена ${
                  bardSecrets.swapAvailable ? 'доступна' : 'использована'
                }. Длинный отдых список не пересобирает.`}
          </Text>
        ) : null}
        {bookStatus ? (
          <div className="chip-row">
            <span
              className={`sheet-chip${bookStatus.ok ? ' is-on' : ''}`}
              title="Физическая книга в инвентаре (срез 2)"
            >
              {bookStatus.label}
            </span>
            {copyMods.savantLabelRu ? (
              <span
                className="sheet-chip is-on"
                title={
                  edition === '2024'
                    ? 'Знаток школы — бесплатные заклинания школы в книгу (цена копий не меняется)'
                    : 'Знаток школы — копии этой школы за полцены'
                }
              >
                {edition === '2024'
                  ? `Знаток: ${copyMods.savantLabelRu}`
                  : `Знаток: ${copyMods.savantLabelRu} ×½`}
              </span>
            ) : null}
            {copyMods.wizardlyQuill ? (
              <span
                className="sheet-chip is-on"
                title="Перо писца — быстрее переписывать заклинания"
              >
                Перо писца
              </span>
            ) : null}
            {!canWriteToBook ? (
              <Text tone="muted">
                Без книги нельзя вносить заклинания. Добавь «Книга заклинаний» в инвентарь.
              </Text>
            ) : null}
          </div>
        ) : null}

        <div className="grimoire-toolbar grimoire-toolbar--sticky">
          <Field label="Поиск">
            <Input
              value={query}
              placeholder="Название заклинания…"
              onChange={(event) => setQuery(event.target.value)}
            />
          </Field>
          {typeof document !== 'undefined' && isV2Enabled() ? (
            <Field label="Книга-источник">
              <div className="grimoire-book-chips" role="group" aria-label="Фильтр по книге-источнику">
                {bookOptions.map((book) => {
                  const selected = bookFilter === book
                  return (
                    <Chip
                      key={book}
                      className={selected ? 'is-on' : ''}
                      labelProps={{
                        onClick: () => setBookFilter(book),
                        'aria-pressed': selected,
                      }}
                    >
                      {book === 'all' ? 'Все книги' : book}
                    </Chip>
                  )
                })}
              </div>
            </Field>
          ) : (
            <Field label="Книга-источник">
              <select
                className="play-select"
                value={bookFilter}
                onChange={(event) => setBookFilter(event.target.value)}
                aria-label="Фильтр по книге-источнику"
              >
                {bookOptions.map((book) => (
                  <option key={book} value={book}>
                    {book === 'all' ? 'Все книги' : book}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <button
            type="button"
            className="sheet-chip"
            disabled={!access.hasCaster}
            title={
              access.hasCaster
                ? 'Создать своё заклинание на этом листе'
                : 'Нужен класс с заклинаниями'
            }
            onClick={() => {
              setEditingCustomId(null)
              setCustomOpen(true)
            }}
          >
            Своё
          </button>
        </div>

        {customOnSheet.length > 0 ? (
          <div className="prepare-section">
            <strong>Свои на листе ({customOnSheet.length})</strong>
            <ul className="prepare-list">
              {customOnSheet.map((spell) => {
                const source = spellSourceBadge(spell)
                const needsPrepareToggle =
                  spell.level > 0 && (mode === 'prepared_list' || mode === 'spellbook')
                return (
                  <li key={spell.id} className="prepare-row prepare-row--spell">
                    <div className="prepare-row__main">
                      <div>
                        {spell.name || 'Без названия'}
                        {source ? (
                          <span className="prepare-row__badge is-source" title={source.title}>
                            {source.label}
                          </span>
                        ) : null}
                        {spell.concentration ? (
                          <span className="prepare-row__badge">К</span>
                        ) : null}
                        {spell.ritual ? (
                          <span className="prepare-row__badge">Ритуал</span>
                        ) : null}
                      </div>
                      <Text tone="muted">
                        {[
                          levelLabel(spell.level),
                          spell.casting_time,
                          spell.range,
                          spell.duration,
                          spell.attack_or_save,
                          spell.damage,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </Text>
                    </div>
                    <div className="grimoire-row__actions">
                      {needsPrepareToggle ? (
                        <button
                          type="button"
                          className={`sheet-chip${spell.prepared ? ' is-on' : ''}`}
                          onClick={() => togglePrepareCustom(spell)}
                        >
                          {spell.prepared ? 'Подготовлено' : 'Подготовить'}
                        </button>
                      ) : (
                        <span className="sheet-chip is-on">
                          {mode === 'spellbook'
                            ? 'В книге'
                            : mode === 'known'
                              ? 'Известно'
                              : 'На листе'}
                        </span>
                      )}
                      <button
                        type="button"
                        className="sheet-chip"
                        onClick={() => {
                          setEditingCustomId(spell.id)
                          setCustomOpen(true)
                        }}
                      >
                        Изменить
                      </button>
                      {grimoireCanRemoveSheetSpell(spell) ? (
                        <button
                          type="button"
                          className="sheet-chip"
                          onClick={() => removeCustomSpell(spell)}
                        >
                          Снять
                        </button>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : null}

        {classFilters.length > 0 ? (
          <div className="chip-row">
            {classFilters.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sheet-chip${classFilter === item.id ? ' is-on' : ''}`}
                onClick={() => setClassFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}

        {shelves.some((row) => row.mode === 'prepared_list' || row.mode === 'spellbook') ||
        mode === 'prepared_list' ||
        mode === 'spellbook' ? (
          <div className="chip-row">
            {(
              [
                { id: 'all' as const, label: 'Все доступные' },
                { id: 'prepared' as const, label: 'Подготовленные' },
                { id: 'unprepared' as const, label: 'Не подготовленные' },
                ...(shelves.some((row) => row.mode === 'spellbook') || mode === 'spellbook'
                  ? [{ id: 'in_book' as const, label: 'В книге' }]
                  : []),
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sheet-chip${statusFilter === item.id ? ' is-on' : ''}`}
                onClick={() => setStatusFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="chip-row grimoire-level-chips">
          <button
            type="button"
            className={`sheet-chip${levelFilter === 'all' ? ' is-on' : ''}`}
            onClick={() => setLevelFilter('all')}
          >
            Все ур.
          </button>
          {levelOptions.map((level) => (
            <button
              key={level}
              type="button"
              className={`sheet-chip${levelFilter === level ? ' is-on' : ''}`}
              onClick={() => setLevelFilter(level)}
            >
              {level === 0 ? '0' : String(level)}
            </button>
          ))}
        </div>

        <Text tone="muted">
          {loading
            ? 'Загружаем…'
            : `Найдено: ${filtered.length} / ${available.length} доступных`}
        </Text>
        {error ? <Text tone="danger">{error}</Text> : null}

        {!access.hasCaster && !loading ? (
          <Text tone="muted">Возьми класс с заклинаниями (или архетип вроде Мистического рыцаря).</Text>
        ) : null}

        {shelfSections.every((section) => section.groups.length === 0) &&
        !loading &&
        access.hasCaster ? (
          <Text tone="muted">Ничего не найдено.</Text>
        ) : (
          shelfSections.map((section) => (
            <div
              key={section.shelf?.slug ?? 'mono'}
              className="grimoire-shelf"
              data-shelf={section.shelf?.slug ?? ''}
            >
              {section.shelf && shelves.length > 1 && classFilter === 'all' ? (
                <div className="grimoire-shelf__header">
                  <strong>{section.shelf.labelRu}</strong>
                  <Text tone="muted">
                    {[
                      shelfModeLabel(section.shelf),
                      section.shelf.aloneMaxLevel > 0
                        ? `круг 1–${section.shelf.aloneMaxLevel}`
                        : 'заговоры',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </div>
              ) : null}
              {section.groups.length === 0 ? (
                <Text tone="muted">Нет заклинаний на этой полке по фильтру.</Text>
              ) : null}
              {section.groups.map((group) => (
            <div key={`${section.shelf?.slug ?? 'x'}-${group.level}`} className="prepare-section">
              <strong>
                {levelLabel(group.level)} ({group.spells.length})
              </strong>
              <ul className="prepare-list">
                {group.spells.map((spell) => {
                  const entry = entries.find((item) => item.id === spell.catalog_id)
                  if (!entry) return null
                  const rowSlug = acquisitionSlugForEntry(entry, section.shelf?.slug)
                  const onSheet = knownHasCatalogIdForSlug(
                    spells.known,
                    entry.id,
                    rowSlug,
                  )
                  const otherBindings = otherClassBindingsForCatalog(
                    spells.known,
                    entry.id,
                    rowSlug,
                  )
                  const rowMode =
                    access.profiles.find((row) => row.slug === rowSlug)?.mode ??
                    section.shelf?.mode ??
                    mode
                  const parsed = parseSpellCatalogData(entry.data)
                  const warlockShelf =
                    section.shelf?.slug === 'warlock' ||
                    section.shelf?.listSlug === 'warlock'
                  const onPatronList =
                    warlockShelf &&
                    spellOnWarlockExpandedList({
                      spellSlug: entry.slug,
                      subclassSlug: section.shelf?.subclassSlug,
                      genieKind: section.shelf?.genieKind,
                    }) &&
                    !parsed.classes.map((row) => row.toLowerCase()).includes('warlock')
                  const expanded = expandedId === entry.id
                  return (
                    <li
                      key={`${section.shelf?.slug ?? 'x'}:${entry.id}`}
                      className="prepare-row prepare-row--spell"
                    >
                      <div className="prepare-row__main">
                        <div>
                          {entry.name_ru}
                          {entry.name_en ? (
                            <span className="prepare-row__meta"> [{entry.name_en}]</span>
                          ) : null}
                          {parsed.concentration ? (
                            <span className="prepare-row__badge">К</span>
                          ) : null}
                          {parsed.ritual ? (
                            <span className="prepare-row__badge">Ритуал</span>
                          ) : null}
                          {onPatronList ? (
                            <span className="prepare-row__badge" title="Расширенный список покровителя">
                              Покровитель
                            </span>
                          ) : null}
                          {parsed.source_book ? (
                            <span className="prepare-row__meta"> · {parsed.source_book}</span>
                          ) : null}
                        </div>
                        <Text tone="muted">
                          {[
                            parsed.casting_time_label,
                            parsed.range,
                            parsed.duration,
                            parsed.components_label,
                            parsed.attack_or_save,
                            parsed.damage,
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </Text>
                        <button
                          type="button"
                          className="spell-catalog-details__toggle"
                          onClick={() =>
                            setExpandedId((current) => (current === entry.id ? null : entry.id))
                          }
                        >
                          {expanded ? 'Свернуть' : 'Подробнее'}
                        </button>
                        {expanded ? <SpellCatalogDetails data={entry.data} /> : null}
                      </div>
                      <div className="grimoire-row__actions">
                        {onSheet ? (
                          (() => {
                            const sheetSpell = knownSpellForCatalog(
                              entry.id,
                              section.shelf?.slug,
                            )
                            const prepared = Boolean(sheetSpell?.prepared)
                            const canRemove = sheetSpell
                              ? grimoireCanRemoveSheetSpell(sheetSpell)
                              : false
                            const needsPrepareToggle =
                              spell.level > 0 &&
                              (rowMode === 'prepared_list' || rowMode === 'spellbook')
                            return (
                              <>
                                {needsPrepareToggle ? (
                                  <button
                                    type="button"
                                    className={`sheet-chip${prepared ? ' is-on' : ''}`}
                                    onClick={() => togglePrepareOnSheet(entry)}
                                    title={
                                      prepared
                                        ? 'Убрать из сегодняшнего набора (останется в пуле)'
                                        : 'В сегодняшний набор'
                                    }
                                  >
                                    {prepared ? 'Подготовлено' : 'Подготовить'}
                                  </button>
                                ) : (
                                  <span className="sheet-chip is-on">
                                    {rowMode === 'spellbook'
                                      ? 'В книге'
                                      : rowMode === 'known'
                                        ? 'Известно'
                                        : 'На листе'}
                                  </span>
                                )}
                                {canRemove ? (
                                  <button
                                    type="button"
                                    className="sheet-chip"
                                    onClick={() => removeSpell(entry)}
                                    title={
                                      rowMode === 'spellbook'
                                        ? 'Убрать из книги'
                                        : 'Убрать с листа'
                                    }
                                  >
                                    {uiCopy.removeActionLabel}
                                  </button>
                                ) : null}
                              </>
                            )
                          })()
                        ) : rowMode === 'known' || spell.level <= 0 ? (
                          <button
                            type="button"
                            className="sheet-chip"
                            disabled={
                              spell.level <= 0
                                ? cantripCapReached(rowSlug)
                                : leveledLearnCapReached(rowSlug)
                            }
                            title={
                              otherBindings.length > 0
                                ? `Уже есть как ${otherBindings
                                    .map((row) => row.class_slug || 'класс')
                                    .join(', ')} — вторая привязка займёт бюджет`
                                : undefined
                            }
                            onClick={() => addSpell(entry, true, section.shelf?.slug)}
                          >
                            {spell.level <= 0
                              ? cantripCapReached(rowSlug)
                                ? 'Лимит заговоров'
                                : otherBindings.length > 0
                                  ? `Также ${uiCopy.pickActionLabel.toLowerCase()}`
                                  : uiCopy.pickActionLabel
                              : leveledLearnCapReached(rowSlug)
                                ? 'Лимит'
                                : otherBindings.length > 0
                                  ? `Также ${uiCopy.pickActionLabel.toLowerCase()}`
                                  : uiCopy.pickActionLabel}
                          </button>
                        ) : rowMode === 'spellbook' ? (
                          <>
                            <button
                              type="button"
                              className="sheet-chip"
                              disabled={leveledLearnCapReached(rowSlug) || !canWriteToBook}
                              onClick={() => addSpell(entry, false, section.shelf?.slug)}
                              title={
                                !canWriteToBook
                                  ? 'Нужна книга заклинаний в инвентаре'
                                  : spellbookCopyGp(entry) > 0
                                    ? `Платная копия: ${formatGpTotal(spellbookCopyGp(entry))} зм (PHB)`
                                    : freeBookLeft > 0
                                      ? `Бесплатно · осталось слотов исследования: ${freeBookLeft}`
                                      : undefined
                              }
                            >
                              {!canWriteToBook
                                ? 'Нет книги'
                                : leveledLearnCapReached(rowSlug)
                                  ? 'Книга полна'
                                  : spellbookCopyGp(entry) > 0
                                    ? `В книгу · ${formatGpTotal(spellbookCopyGp(entry))} зм`
                                    : 'В книгу'}
                            </button>
                            <button
                              type="button"
                              className="sheet-chip"
                              disabled={
                                leveledLearnCapReached(rowSlug) ||
                                prepareCapReached(null, rowSlug) ||
                                !canWriteToBook
                              }
                              onClick={() => addSpell(entry, true, section.shelf?.slug)}
                              title={
                                !canWriteToBook
                                  ? 'Нужна книга заклинаний в инвентаре'
                                  : spellbookCopyGp(entry) > 0
                                    ? `Платная копия: ${formatGpTotal(spellbookCopyGp(entry))} зм + подготовка`
                                    : undefined
                              }
                            >
                              {spellbookCopyGp(entry) > 0
                                ? `В книгу + подг. · ${formatGpTotal(spellbookCopyGp(entry))} зм`
                                : 'В книгу + подготовить'}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="sheet-chip"
                            disabled={prepareCapReached(null, rowSlug)}
                            onClick={() => addSpell(entry, true, section.shelf?.slug)}
                            title="Добавить в сегодняшний набор (список класса уже доступен)"
                          >
                            {prepareCapReached(null, rowSlug)
                              ? 'Лимит подготовки'
                              : 'Подготовить'}
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
              ))}
            </div>
          ))
        )}
      </Stack>
    </Dialog>
    <CustomSpellDialog
      open={open && customOpen}
      initial={editingCustom}
      mode={mode}
      canWriteToBook={canWriteToBook}
      prepareCapReached={prepareCapReached()}
      cantripCapReached={cantripCapReached()}
      leveledLearnCapReached={leveledLearnCapReached()}
      onClose={() => {
        setCustomOpen(false)
        setEditingCustomId(null)
      }}
      onSave={saveCustomSpell}
      onDelete={
        editingCustom
          ? () => {
              removeCustomSpell(editingCustom)
            }
          : undefined
      }
    />
    </>
  )
}
