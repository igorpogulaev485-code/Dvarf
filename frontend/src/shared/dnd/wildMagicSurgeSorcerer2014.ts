/**
 * PHB 2014 Wild Magic Sorcerer — surge table (d100, 50 effects).
 * Do NOT use barbarian wildMagicSurge.ts (TCoE Path of Wild Magic d8).
 */

import {
  WILD_MAGIC_SURGES_SORCERER_2024,
  type WildMagicSurgeRow2024,
} from './wildMagicSurgesSorcerer2024'

export type WildMagicSurgeRow2014 = WildMagicSurgeRow2024

/** Same effect bands as 2024 PHB translation (next.dnd.su lineage). */
export const WILD_MAGIC_SURGES_SORCERER_2014: WildMagicSurgeRow2014[] =
  WILD_MAGIC_SURGES_SORCERER_2024

export function rollD20(): number {
  return 1 + Math.floor(Math.random() * 20)
}

export function rollD100(): number {
  return 1 + Math.floor(Math.random() * 100)
}

export function findWildMagicSurge2014(roll: number): WildMagicSurgeRow2014 {
  const n = Math.max(1, Math.min(100, Math.floor(roll)))
  const row = WILD_MAGIC_SURGES_SORCERER_2014.find((r) => n >= r.low && n <= r.high)
  return row ?? WILD_MAGIC_SURGES_SORCERER_2014[WILD_MAGIC_SURGES_SORCERER_2014.length - 1]!
}

export function resolveWildMagicSurge2014(input: {
  controlledChaos?: boolean
  chosenLow?: number
  rolls?: number[]
}): { rolls: number[]; chosen: WildMagicSurgeRow2014; feedLineRu: string } {
  if (input.chosenLow != null) {
    const chosen = WILD_MAGIC_SURGES_SORCERER_2014.find((r) => r.low === input.chosenLow)
    if (!chosen) throw new Error('Нельзя выбрать эту строку всплеска')
    return {
      rolls: [],
      chosen,
      feedLineRu: `Всплеск дикой магии: ${chosen.low.toString().padStart(2, '0')}–${chosen.high
        .toString()
        .padStart(2, '0')} — ${chosen.effectRu}`,
    }
  }
  const rolls = input.rolls?.length
    ? input.rolls.map((n) => Math.max(1, Math.min(100, Math.floor(n))))
    : input.controlledChaos
      ? [rollD100(), rollD100()]
      : [rollD100()]
  const options = rolls.map(findWildMagicSurge2014)
  const chosen = options[0]!
  const rollText = rolls.map((n) => n.toString().padStart(2, '0')).join(' / ')
  if (input.controlledChaos && rolls.length >= 2 && input.rolls == null) {
    return {
      rolls,
      chosen,
      feedLineRu: `Контролируемый хаос (${rollText}): выбери строку на карточке`,
    }
  }
  return {
    rolls,
    chosen,
    feedLineRu: `Всплеск дикой магии (${rollText}): ${chosen.effectRu}`,
  }
}

export function tidesOfChaosRestoreAfterSurge2014(input: {
  tidesUsed: number
  tidesMax: number
}): { used: number; restored: boolean } {
  if (input.tidesMax <= 0) return { used: input.tidesUsed, restored: false }
  if (input.tidesUsed < input.tidesMax) return { used: input.tidesUsed, restored: true }
  return { used: Math.max(0, input.tidesMax - 1), restored: true }
}