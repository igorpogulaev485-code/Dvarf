/**
 * PHB 2014 sorcerer mechanics (desk). Edition-gated at call sites — not 2024 sorcerer2024Features.
 */

import { FLEXIBLE_CASTING_SLOT_COST } from './sorcererMetamagic'
import {
  addFlexibleSpellSlot,
  clampPactSlots,
  clampSlot,
  spendPactSlot,
  spendSpellSlot,
  type PactSlotState,
  type SpellSlotState,
} from './spells'
import { findFeatureResource } from './featureResources'
import {
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from './featurePicks'
import { clampResource, type SheetResource } from './rest'
import {
  resolveWildMagicSurge2014,
  tidesOfChaosRestoreAfterSurge2014,
  rollD20,
} from './wildMagicSurgeSorcerer2014'

export const SORCERER_PHB_WEAPONS = [
  'Кинжал',
  'Дротик',
  'Праща',
  'Боевой посох',
  'Лёгкий арбалет',
] as const

export const FONT_OF_MAGIC_NAME_RU = 'Свободное заклинательство'
export const FLEXIBLE_CASTING_NAME_RU = 'Свободное заклинательство'
export const SORCERY_POINTS_NAME_RU = 'Единицы чародейства'
export const SORCEROUS_VERSATILITY_NAME_RU = 'Универсальность чародея'
export const MAGICAL_GUIDANCE_NAME_RU = 'Волшебное указание'
export const SORCEROUS_RESTORATION_NAME_RU = 'Чародейское восстановление'

export const WILD_SURGE_PENDING_PICK = 'wild_surge_pending'
export const WILD_SURGE_CHECK_FEATURE_ID = 'wild_magic_surge'

export type Sorcerer2014FontResult =
  | { ok: true; feedLineRu: string; sorceryUsed: number; slots: Record<string, SpellSlotState>; pact?: PactSlotState }
  | { ok: false; reasonRu: string }

function sorceryRemaining(max: number, used: number): number {
  return Math.max(0, Math.floor(max) - Math.max(0, Math.floor(used)))
}

/** T-C22 A: block when pool full; partial gain up to cap. */
export function convertSlotToPoints2014(input: {
  slots: Record<string, SpellSlotState>
  pact: PactSlotState | null
  slotLevel: number
  usePact?: boolean
  sorceryMax: number
  sorceryUsed: number
}): Sorcerer2014FontResult {
  const remaining = sorceryRemaining(input.sorceryMax, input.sorceryUsed)
  if (remaining <= 0) {
    return { ok: false, reasonRu: 'Единицы чародейства уже полные — ячейку перевести нельзя' }
  }
  const level = Math.floor(input.slotLevel)
  if (level < 1 || level > 9) return { ok: false, reasonRu: 'Выбери ячейку 1–9 круга' }

  if (input.usePact && input.pact) {
    const pact = clampPactSlots(input.pact)
    if (pact.max <= pact.used) {
      return { ok: false, reasonRu: 'Нет свободной ячейки договора' }
    }
    const gained = Math.min(pact.level, remaining)
    const spent = spendPactSlot(pact)
    if (!spent.ok) return { ok: false, reasonRu: 'Нет свободной ячейки договора' }
    return {
      ok: true,
      feedLineRu: `Свободное заклинательство: ячейка договора (${pact.level} круг) → +${gained} ед.`,
      sorceryUsed: Math.max(0, input.sorceryUsed - gained),
      slots: input.slots,
      pact: spent.pact,
    }
  }

  const key = String(level)
  const current = clampSlot(input.slots[key] ?? { max: 0, used: 0 })
  if (current.max - current.used <= 0) {
    return { ok: false, reasonRu: `Нет свободной ячейки ${level} круга` }
  }
  const gained = Math.min(level, remaining)
  const spent = spendSpellSlot(input.slots, level)
  if (!spent.ok) return { ok: false, reasonRu: `Нет свободной ячейки ${level} круга` }
  return {
    ok: true,
    feedLineRu: `Свободное заклинательство: ячейка ${level} → +${gained} ед.`,
    sorceryUsed: Math.max(0, input.sorceryUsed - gained),
    slots: spent.slots,
  }
}

export function createSlotFromPoints2014(input: {
  slots: Record<string, SpellSlotState>
  slotLevel: number
  sorceryMax: number
  sorceryUsed: number
}): Sorcerer2014FontResult {
  const level = Math.floor(input.slotLevel)
  const cost = FLEXIBLE_CASTING_SLOT_COST[level]
  if (cost == null || level > 5) {
    return { ok: false, reasonRu: 'Создать можно ячейку не выше 5 круга' }
  }
  const remaining = sorceryRemaining(input.sorceryMax, input.sorceryUsed)
  if (remaining < cost) {
    return { ok: false, reasonRu: `Недостаточно единиц (нужно ${cost}, есть ${remaining})` }
  }
  const next = addFlexibleSpellSlot(input.slots, level)
  if (!next) return { ok: false, reasonRu: 'Не удалось создать ячейку' }
  return {
    ok: true,
    feedLineRu: `Свободное заклинательство: создана ячейка ${level} круга (−${cost} ед.; исчезает после долгого отдыха)`,
    sorceryUsed: input.sorceryUsed + cost,
    slots: next,
  }
}

export function sorcerer2014UseFeatureId(featureId: string | null | undefined): string | null {
  const id = (featureId ?? '').trim()
  if (
    id === 'wild_magic_surge' ||
    id === 'tides_of_chaos' ||
    id === 'controlled_chaos' ||
    id === 'bend_luck'
  ) {
    return id
  }
  return null
}

export type Sorcerer2014UseResult = {
  ok: boolean
  message: string
  resources: SheetResource[]
  featurePicks?: FeaturePicksState | null
  slots?: Record<string, SpellSlotState>
  pact?: PactSlotState | null
  surgeRolls?: number[]
  needsSurgePick?: boolean
}

function patchRow(
  resources: SheetResource[],
  rowId: string,
  patch: (row: SheetResource) => SheetResource,
): SheetResource[] {
  return resources.map((row) => (row.id === rowId ? clampResource(patch(row)) : row))
}

export function applySorcerer2014FeatureUse(input: {
  featureId: string
  classEntryId: string
  classSlug: string
  resources: SheetResource[]
  slots: Record<string, SpellSlotState>
  sorcererLevel: number
  featurePicks?: FeaturePicksState
  controlledChaos?: boolean
  surgeRolls?: number[]
  surgePickIndex?: number
  d20Roll?: number
}): Sorcerer2014UseResult {
  const fid = input.featureId.trim()
  const refuse = (message: string): Sorcerer2014UseResult => ({
    ok: false,
    message,
    resources: input.resources,
  })

  if (fid === 'wild_magic_surge') {
    const d20 = input.d20Roll ?? rollD20()
    const clearedPicks =
      input.featurePicks != null
        ? clearWildSurgeCheckPending(input.featurePicks, input.classEntryId)
        : undefined
    if (d20 !== 1) {
      return {
        ok: true,
        message: `Проверка волны: к20 = ${d20} — всплеска нет`,
        resources: input.resources,
        featurePicks: clearedPicks,
      }
    }
    const controlled = Boolean(input.controlledChaos && input.sorcererLevel >= 14)
    const resolved = resolveWildMagicSurge2014({
      controlledChaos: controlled,
      rolls: input.surgeRolls,
    })
    if (controlled && resolved.rolls.length >= 2 && input.surgePickIndex == null) {
      return {
        ok: true,
        message: resolved.feedLineRu,
        resources: input.resources,
        surgeRolls: resolved.rolls,
        needsSurgePick: true,
      }
    }
    if (controlled && input.surgePickIndex != null && resolved.rolls.length >= 2) {
      const pick = resolved.rolls[Math.max(0, Math.min(resolved.rolls.length - 1, input.surgePickIndex))]!
      const picked = resolveWildMagicSurge2014({ rolls: [pick] })
      return restoreTidesAfterSurge(input, picked.feedLineRu)
    }
    return restoreTidesAfterSurge(input, resolved.feedLineRu)
  }

  if (fid === 'controlled_chaos') {
    const resolved = resolveWildMagicSurge2014({
      controlledChaos: true,
      rolls: input.surgeRolls,
    })
    return {
      ok: true,
      message: resolved.feedLineRu,
      resources: input.resources,
      surgeRolls: resolved.rolls,
      needsSurgePick: true,
    }
  }

  if (fid === 'tides_of_chaos') {
    const row =
      findFeatureResource(input.resources, input.classSlug, 'tides_of_chaos', input.classEntryId) ??
      findFeatureResource(input.resources, input.classSlug, 'tides-of-chaos', input.classEntryId)
    if (!row) return refuse('Ресурс «Приливы хаоса» не найден')
    if (row.used >= row.max) return refuse('Приливы хаоса уже использованы до долгого отдыха')
    return {
      ok: true,
      message:
        'Приливы хаоса: преимущество на один бросок атаки, проверки или спасброска. Сбрасывается после всплеска.',
      resources: patchRow(input.resources, row.id, (item) => ({
        ...item,
        used: item.used + 1,
      })),
    }
  }

  return refuse('Неизвестное умение чародея')
}

function restoreTidesAfterSurge(
  input: {
    classEntryId: string
    classSlug: string
    resources: SheetResource[]
    featurePicks?: FeaturePicksState
  },
  message: string,
): Sorcerer2014UseResult {
  const row =
    findFeatureResource(input.resources, input.classSlug, 'tides_of_chaos', input.classEntryId) ??
    findFeatureResource(input.resources, input.classSlug, 'tides-of-chaos', input.classEntryId)
  const clearedPicks =
    input.featurePicks != null
      ? clearWildSurgeCheckPending(input.featurePicks, input.classEntryId)
      : undefined
  if (!row) {
    return { ok: true, message, resources: input.resources, featurePicks: clearedPicks }
  }
  const restored = tidesOfChaosRestoreAfterSurge2014({
    tidesUsed: row.used,
    tidesMax: row.max,
  })
  const resources = patchRow(input.resources, row.id, (item) => ({
    ...item,
    used: restored.used,
  }))
  const suffix = restored.restored ? ' · Приливы хаоса восстановлены' : ''
  return { ok: true, message: `${message}${suffix}`, resources, featurePicks: clearedPicks }
}

export function shouldMarkWildSurgeAfterCast(input: {
  edition: string
  spellLevel: number
  ritual?: boolean
  useGrant?: boolean
  classEntryId?: string | null
  subclassSlug?: string | null
}): boolean {
  if (input.edition !== '2014') return false
  if (input.spellLevel < 1) return false
  if (input.ritual || input.useGrant) return false
  if (!input.classEntryId) return false
  const sub = (input.subclassSlug ?? '').trim().toLowerCase()
  return sub === 'wild_magic'
}

export function markWildSurgeCheckPending(
  picks: FeaturePicksState,
  classEntryId: string,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, WILD_SURGE_PENDING_PICK, '1')
}

export function clearWildSurgeCheckPending(
  picks: FeaturePicksState,
  classEntryId: string,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, WILD_SURGE_PENDING_PICK, null)
}

export function isWildSurgeCheckPending(
  picks: FeaturePicksState,
  classEntryId: string,
): boolean {
  return getFeaturePick(picks, classEntryId, WILD_SURGE_PENDING_PICK) === '1'
}