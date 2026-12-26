/**
 * TCE 2014 Steel Defender — revive window, repair, deflect (UIAR-12).
 */

import { rollDiceNotation } from './activeEffects'
import { getFeaturePick, setFeaturePick, type FeaturePicksState } from './featurePicks'
import type { CompanionEntry } from '../../features/characters/companions'

export const STEEL_DEFENDER_DOWN_AT_PICK = 'steel_defender_down_at_iso'

const REVIVE_WINDOW_MS = 60 * 60 * 1000

export function steelDefenderDownAtIso(
  picks: FeaturePicksState,
  classEntryId: string,
): string {
  return (getFeaturePick(picks, classEntryId, STEEL_DEFENDER_DOWN_AT_PICK) ?? '').trim()
}

export function markSteelDefenderDown(
  picks: FeaturePicksState,
  classEntryId: string,
  at = new Date(),
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, STEEL_DEFENDER_DOWN_AT_PICK, at.toISOString())
}

export function clearSteelDefenderDown(
  picks: FeaturePicksState,
  classEntryId: string,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, STEEL_DEFENDER_DOWN_AT_PICK, '')
}

export function canReviveSteelDefenderWithinHour(
  picks: FeaturePicksState,
  classEntryId: string,
  now = Date.now(),
): boolean {
  const iso = steelDefenderDownAtIso(picks, classEntryId)
  if (!iso) return true
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return true
  return now - t <= REVIVE_WINDOW_MS
}

export function reviveWindowLabelRu(
  picks: FeaturePicksState,
  classEntryId: string,
  now = Date.now(),
): string {
  const iso = steelDefenderDownAtIso(picks, classEntryId)
  if (!iso) return 'В течение 1 часа после гибели'
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return 'В течение 1 часа после гибели'
  const leftMin = Math.max(0, Math.ceil((REVIVE_WINDOW_MS - (now - t)) / 60_000))
  if (leftMin <= 0) return 'Час на возврат истёк — нужен долгий отдых'
  return `Осталось ~${leftMin} мин. на возврат (инструменты кузнеца + ячейка 1+ круга)`
}

export function hostHasSmithsTools(toolNames: readonly string[]): boolean {
  const norm = toolNames.map((s) => s.toLowerCase())
  return norm.some(
    (s) =>
      s.includes('кузнец') ||
      s.includes("smith") ||
      s.includes('инструменты кузнеца'),
  )
}

export function rollSteelDefenderRepair(proficiencyBonus: number, rng = Math.random): number {
  return rollDiceNotation(`2d8+${Math.max(2, proficiencyBonus)}`, rng)
}

export function companionDownNeedsRevive(row: CompanionEntry): boolean {
  if (row.kind !== 'steel_defender') return false
  return !row.active || (row.stats.hp ?? 0) <= 0
}

export function applySteelDefenderRevived(
  row: CompanionEntry,
  hpMax: number,
): CompanionEntry {
  return {
    ...row,
    active: true,
    death: null,
    stats: { ...row.stats, hp: hpMax, hp_max: hpMax },
    resources: (row.resources ?? []).map((r) =>
      r.id === 'repair' ? { ...r, used: 0 } : r,
    ),
  }
}

export function applySteelDefenderLongRestFresh(row: CompanionEntry): CompanionEntry {
  if (row.kind !== 'steel_defender') return row
  const max = row.stats.hp_max ?? row.stats.hp ?? 1
  return {
    ...row,
    active: true,
    death: null,
    stats: { ...row.stats, hp: max },
    resources: (row.resources ?? []).map((r) =>
      r.reset === 'long' || r.id === 'repair' ? { ...r, used: 0 } : r,
    ),
  }
}

export function markCompanionSteelDefenderDown(row: CompanionEntry): CompanionEntry {
  if (row.kind !== 'steel_defender') return row
  return {
    ...row,
    active: false,
    stats: { ...row.stats, hp: 0 },
  }
}