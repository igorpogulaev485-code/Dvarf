/**
 * PHB 2014 bard mechanics shared by sheet UI and buff specs.
 */

import { abilityModifier } from '../../features/characters/sheetTypes'

/** Mantle of Inspiration temp HP by bard level (XGtE glamour, 2014). */
export function glamourMantleTempHp2014(bardLevel: number): number {
  const level = Math.max(1, Math.floor(bardLevel))
  if (level >= 15) return 14
  if (level >= 10) return 11
  if (level >= 5) return 8
  return 5
}

export function glamourMantleTargets2014(chaScore: number | undefined): number {
  return Math.max(1, abilityModifier(chaScore ?? 10))
}

export const BARD_2014_GLAMOUR_USE_IDS = new Set([
  'enthralling_performance',
  'unbreakable_majesty',
])

export function bard2014GlamourUseFeatureId(featureId: string): boolean {
  return BARD_2014_GLAMOUR_USE_IDS.has(featureId)
}