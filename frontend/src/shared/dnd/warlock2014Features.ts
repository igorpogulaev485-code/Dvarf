/**
 * PHB 2014 warlock desk mechanics (T-C29 limited wish / spirit projection 1d4 long rests).
 */

import { getFeaturePick, setFeaturePick, type FeaturePicksState } from './featurePicks'

export const LIMITED_WISH_LOCK_PICK = 'limited_wish_long_rest_lock'
export const SPIRIT_PROJECTION_LOCK_PICK = 'spirit_projection_long_rest_lock'
export const LIMITED_WISH_SPELL_PICK = 'limited_wish_spell_slug'
export const HEX_WARRIOR_WEAPON_PICK = 'hex_warrior_weapon'

export function rollWarlockLongRestLockD4(rng: () => number = Math.random): number {
  return Math.min(4, Math.floor(rng() * 4) + 1)
}

export function readLongRestLock(
  picks: FeaturePicksState,
  classEntryId: string,
  pickId: string,
): number {
  const raw = getFeaturePick(picks, classEntryId, pickId)
  const n = Math.floor(Number(raw))
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function setLongRestLock(
  picks: FeaturePicksState,
  classEntryId: string,
  pickId: string,
  remaining: number,
): FeaturePicksState {
  const n = Math.max(0, Math.floor(remaining))
  return setFeaturePick(picks, classEntryId, pickId, n > 0 ? String(n) : null)
}

export function decrementWarlockLongRestLocks(
  picks: FeaturePicksState,
  classEntryId: string,
): FeaturePicksState {
  let next = picks
  for (const pickId of [LIMITED_WISH_LOCK_PICK, SPIRIT_PROJECTION_LOCK_PICK]) {
    const left = readLongRestLock(next, classEntryId, pickId)
    if (left > 0) next = setLongRestLock(next, classEntryId, pickId, left - 1)
  }
  return next
}

/** Apply warlock-specific pick ticks after a 2014 long rest. */
export function applyLongRestFeaturePicks2014(picks: FeaturePicksState): FeaturePicksState {
  const entryIds = new Set<string>()
  for (const pickId of [LIMITED_WISH_LOCK_PICK, SPIRIT_PROJECTION_LOCK_PICK]) {
    const suffix = `:${pickId}`
    for (const key of Object.keys(picks.values ?? {})) {
      if (key.endsWith(suffix)) entryIds.add(key.slice(0, -suffix.length))
    }
  }
  let next = picks
  for (const entryId of entryIds) {
    next = decrementWarlockLongRestLocks(next, entryId)
  }
  return next
}

export function warlock2014UseFeatureId(featureId: string | null | undefined): string | null {
  const id = (featureId ?? '').trim()
  if (id === 'limited_wish' || id === 'spirit_projection') return id
  return null
}

export type Warlock2014UseResult = {
  ok: boolean
  message: string
  featurePicks?: FeaturePicksState
  resources?: import('./rest').SheetResource[]
}

export function applyWarlock2014FeatureUse(input: {
  featureId: string
  classEntryId: string
  resources: import('./rest').SheetResource[]
  featurePicks: FeaturePicksState
  poolId: string
  spellNameRu?: string | null
  rng?: () => number
}): Warlock2014UseResult {
  const pool = input.resources.find((row) => row.id.includes(input.poolId))
  if (!pool) return { ok: false, message: 'Ресурс не найден на листе' }
  const lockPick =
    input.featureId === 'limited_wish' ? LIMITED_WISH_LOCK_PICK : SPIRIT_PROJECTION_LOCK_PICK
  if (readLongRestLock(input.featurePicks, input.classEntryId, lockPick) > 0) {
    return {
      ok: false,
      message: `Умение восстановится после ${readLongRestLock(input.featurePicks, input.classEntryId, lockPick)} продолжительных отдыхов`,
    }
  }
  if (pool.used >= pool.max) {
    return { ok: false, message: 'Использования закончились' }
  }
  const lock = rollWarlockLongRestLockD4(input.rng)
  let featurePicks = setLongRestLock(input.featurePicks, input.classEntryId, lockPick, lock)
  if (input.featureId === 'limited_wish' && input.spellNameRu) {
    featurePicks = setFeaturePick(
      featurePicks,
      input.classEntryId,
      LIMITED_WISH_SPELL_PICK,
      input.spellNameRu,
    )
  }
  const resources = input.resources.map((row) =>
    row.id === pool.id ? { ...row, used: Math.min(row.max, row.used + 1) } : row,
  )
  const label =
    input.featureId === 'limited_wish'
      ? `Ограниченное желание${input.spellNameRu ? `: «${input.spellNameRu}»` : ''}`
      : 'Проекция духа'
  return {
    ok: true,
    message: `${label}: потрачено; восстановление через ${lock} продолжительных отдыхов (бросок 1к4)`,
    featurePicks,
    resources,
  }
}