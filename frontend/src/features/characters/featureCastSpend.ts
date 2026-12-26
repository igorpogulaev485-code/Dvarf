/**
 * Spell cards that spend a feature charge or ki instead of a spell slot.
 */

import {
  findFeatureResource,
  spendPoolUses,
  spendRemaining,
} from '../../shared/dnd/featureResources'
import type { SheetResource } from '../../shared/dnd/rest'
import type { SheetSpell } from './spells'

function poolForSpend(resources: SheetResource[], spell: SheetSpell): SheetResource | null {
  const spend = spell.feature_spend
  if (!spend) return null
  const direct = findFeatureResource(
    resources,
    spend.classSlug,
    spend.poolId,
    spend.classEntryId,
  )
  if (direct) return direct
  return (
    resources.find(
      (row) =>
        row.id.endsWith(`:${spend.poolId}:${spend.classEntryId}`) ||
        row.id.includes(`:${spend.poolId}:`),
    ) ?? null
  )
}

export function featureCastOffer(spell: SheetSpell | null | undefined): {
  cost: number
  costMax?: number
  label: string
  optionId?: string
} | null {
  if (!spell || spell.cast_access !== 'feature' || !spell.feature_spend) return null
  const base = Math.max(1, spell.feature_spend.cost)
  const cap =
    typeof spell.feature_spend.costMax === 'number'
      ? Math.max(base, Math.floor(spell.feature_spend.costMax))
      : undefined
  return {
    cost: base,
    costMax: cap,
    label: spell.feature_spend.label,
    optionId: spell.feature_spend.optionId,
  }
}

export function featureCastRemaining(
  resources: SheetResource[] | undefined,
  spell: SheetSpell | null | undefined,
): number {
  if (!resources || !spell) return 0
  const pool = poolForSpend(resources, spell)
  return spendRemaining(pool)
}

export function spendFeatureCast(input: {
  resources: SheetResource[]
  spell: SheetSpell
  /** Total ki to spend (elemental discipline upcast). */
  kiAmount?: number
}): { ok: boolean; resources: SheetResource[]; message: string } {
  const spend = input.spell.feature_spend
  if (input.spell.cast_access !== 'feature' || !spend) {
    return { ok: false, resources: input.resources, message: 'Это не каст умения' }
  }
  const amount = Math.max(
    spend.cost,
    Math.floor(input.kiAmount ?? spend.cost),
  )
  const pool = poolForSpend(input.resources, input.spell)
  if (!pool) {
    return {
      ok: false,
      resources: input.resources,
      message: `Нет пула «${spend.label}»`,
    }
  }
  const parsed = pool.id.split(':')
  const classSlug = parsed[1] || spend.classSlug
  const classEntryId = parsed[parsed.length - 1] || spend.classEntryId
  const result = spendPoolUses({
    resources: input.resources,
    classSlug,
    poolId: spend.poolId,
    classEntryId,
    amount,
    label: spend.label,
  })
  if (!result.ok) {
    return { ok: false, resources: input.resources, message: result.message }
  }
  return {
    ok: true,
    resources: result.resources,
    message: `−${amount} ${spend.label}`,
  }
}
