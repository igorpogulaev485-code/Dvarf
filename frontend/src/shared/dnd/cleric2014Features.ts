/**
 * PHB 2014 cleric sheet helpers (Life domain, …) — narrow slice, no 2024 book overlap.
 */

import type { CastEffectSpell } from './spellCatalog'
import { discipleOfLifeBonus2024 } from './cleric2024Features'

export const DISCIPLE_OF_LIFE_FEATURE_ID_2014 = 'disciple_of_life'

/** Life domain Disciple of Life: bonus HP = 2 + spell slot level (leveled healing spells). */
export function discipleOfLifeBonus2014(slotLevel: number): number {
  return discipleOfLifeBonus2024(slotLevel)
}

const DISCIPLE_HEALING_SLUG_RE =
  /^(cure_wounds|healing_word|prayer_of_healing|mass_cure_wounds|mass_heal|heal|aura_of_vitality|life_transference|aid)(_|$)/i

/** Healable leveled spell for Disciple of Life (2014). */
export function isDiscipleOfLifeHealingSpell2014(
  spell: CastEffectSpell & { catalog_id?: string | null; slug?: string | null },
  slotLevel: number,
): boolean {
  if (Math.max(0, Math.floor(spell.level ?? 0)) < 1) return false
  if (Math.max(1, Math.floor(slotLevel || 0)) < 1) return false
  const slug = String(spell.catalog_id || spell.slug || '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
  if (slug && DISCIPLE_HEALING_SLUG_RE.test(slug)) return true
  const dmg = String(spell.damage ?? '').toLowerCase()
  if (/лечен|восстанав/i.test(dmg) && !/урон/i.test(dmg)) return true
  const name = String(spell.name ?? '').toLowerCase()
  return /лечен|исцел/i.test(name)
}

export function applyDiscipleOfLifeToEffect2014(effect: string, bonus: number): string {
  if (!effect.trim() || !Number.isFinite(bonus) || bonus <= 0) return effect
  if (/поборник\s+жизни/i.test(effect)) return effect
  return `${effect} +${Math.trunc(bonus)} (Поборник жизни)`
}

export function discipleOfLifeBonusForCast2014(input: {
  rulesEdition: string | null | undefined
  unlockedFeatureIds: Iterable<string>
  spell: CastEffectSpell & { slug?: string | null; catalog_id?: string | null; name?: string }
  slotLevel: number
}): number {
  if (String(input.rulesEdition || '').trim() !== '2014') return 0
  const has = [...input.unlockedFeatureIds].some(
    (id) => id === DISCIPLE_OF_LIFE_FEATURE_ID_2014,
  )
  if (!has) return 0
  if (!isDiscipleOfLifeHealingSpell2014(input.spell, input.slotLevel)) return 0
  return discipleOfLifeBonus2014(input.slotLevel)
}