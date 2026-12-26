/**
 * Wizard spellbook UI helpers (multiclass, shelves).
 */

import type { SpellCastProfile } from './castProfiles'
import type { SpellLearnBudget } from './casterProgression'

export function pickWizardSpellbookBudget(
  budgets: SpellLearnBudget[],
): SpellLearnBudget | null {
  return budgets.find((row) => row.mode === 'spellbook') ?? null
}

export function wizardSpellbookAloneMaxLevel(
  profiles: SpellCastProfile[],
): number {
  const wiz = profiles.find((row) => row.slug === 'wizard' && row.mode === 'spellbook')
  return wiz?.aloneMaxLevel ?? 0
}

/** Max circle for grimoire filters when wizard contributes (MC uses wizard level, not slot table). */
export function grimoireWizardMaxSpellLevel(input: {
  profiles: SpellCastProfile[]
  fallbackFromSlots: number
}): number {
  const alone = wizardSpellbookAloneMaxLevel(input.profiles)
  if (alone > 0) return alone
  return input.fallbackFromSlots
}