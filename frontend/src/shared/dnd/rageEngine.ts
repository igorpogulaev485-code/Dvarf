/**
 * PHB 2014 barbarian rage — enter/exit hooks, cast gate, zealot (Rage Beyond Death).
 */
import { defensesFromActiveEffects, parseActiveEffects, type ActiveEffect } from './activeEffects'

function activeRageEffects(effects: unknown): ActiveEffect[] {
  return parseActiveEffects(effects).filter((row) => !row.inactive)
}
import { parseFeatureResourceId } from './featureResources'
import type { SheetResource } from './rest'

export const RAGE_CAST_BLOCK_RU =
  'В ярости нельзя накладывать или концентрироваться на заклинаниях'

export const FANATICAL_FOCUS_POOL_ID = 'fanatical_focus'
export const RAGE_POOL_ID = 'rage'

export type RageHookFeature = {
  id: string
  classEntryId: string
  classLevel: number
}

export function isRagingFromEffects(effects: unknown): boolean {
  return activeRageEffects(effects).some((row) => row.slug === 'rage')
}

export function rageCastBlockReason(effects: unknown): string | null {
  return isRagingFromEffects(effects) ? RAGE_CAST_BLOCK_RU : null
}

export function hasRageBeyondDeath(
  features: RageHookFeature[] | null | undefined,
): boolean {
  if (!features?.length) return false
  return features.some(
    (row) =>
      row.id === 'rage_beyond_death' && Math.floor(row.classLevel) >= 14,
  )
}

/** Zealot 14: at 0 HP while raging, do not treat as dying until rage ends. */
export function suppressesUnconsciousAtZeroHp(input: {
  effects: unknown
  features?: RageHookFeature[] | null
  hpCurrent: number | null | undefined
}): boolean {
  const hp = input.hpCurrent
  if (hp == null || hp > 0) return false
  if (!isRagingFromEffects(input.effects)) return false
  return hasRageBeyondDeath(input.features)
}

export function hotConditionLabelsForRage(effects: unknown): string[] {
  if (!isRagingFromEffects(effects)) return []
  const out = ['Ярость']
  const resists = defensesFromActiveEffects(activeRageEffects(effects))
    .filter((row) => row.kind === 'resistance')
    .map((row) => row.type)
  const uniq = [...new Set(resists)].filter(Boolean)
  if (uniq.length) {
    out.push(`сопр. ${uniq.slice(0, 3).join(', ')}${uniq.length > 3 ? '…' : ''}`)
  }
  return out
}

export function parseBarbarianRageResourceId(
  resourceId: string,
): { classSlug: string; classEntryId: string } | null {
  const parsed = parseFeatureResourceId(resourceId)
  if (!parsed || parsed.poolId !== RAGE_POOL_ID) return null
  if (parsed.classSlug !== 'barbarian') return null
  return { classSlug: parsed.classSlug, classEntryId: parsed.classEntryId }
}

/** Fanatic focus resets once per rage (not short rest). */
export function resetFanaticalFocusOnRageEnter(
  resources: SheetResource[],
  classEntryId: string,
): SheetResource[] {
  let changed = false
  const next = resources.map((row) => {
    const parsed = parseFeatureResourceId(row.id)
    if (
      !parsed ||
      parsed.poolId !== FANATICAL_FOCUS_POOL_ID ||
      parsed.classEntryId !== classEntryId
    ) {
      return row
    }
    if (row.used <= 0) return row
    changed = true
    return { ...row, used: 0 }
  })
  return changed ? next : resources
}

export function rageActiveLabelOnPool(
  resources: SheetResource[],
  resourceId: string,
  active: boolean,
): SheetResource[] {
  const label = active ? 'В ярости' : undefined
  return resources.map((row) => {
    if (row.id !== resourceId) return row
    return { ...row, activeLabel: label }
  })
}

export function hasFrenzyFeature(
  features: RageHookFeature[] | null | undefined,
): boolean {
  return Boolean(features?.some((row) => row.id === 'frenzy'))
}