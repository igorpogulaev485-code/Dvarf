/**
 * TCE «Additional Druid Spells» (Tasha’s, optional class feature, level 1).
 * Expands the 2014 druid spell list. Keep in sync with:
 * - frontend/public/spells-2014.json (`classes` includes druid + `tce_additional_classes`)
 * - alembic k20druidtce01
 */

export const TCE_ADDITIONAL_DRUID_SPELLS_NAME_RU = 'Дополнительные заклинания друида'
export const TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID = 'additional_druid_spells'

/** Slugs as stored in the 2014 catalog (`snake_case`). */
export const TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014 = [
  'protection_from_evil_and_good',
  'augury',
  'continual_flame',
  'aura_of_vitality',
  'elemental_weapon',
  'revivify',
  'speak_with_dead',
  'divination',
  'fire_shield',
  'contagion',
] as const

export type TceAdditionalDruidSpellSlug2014 =
  (typeof TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014)[number]

const SLUG_SET = new Set<string>(TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014)

export function isTceAdditionalDruidSpellSlug2014(
  slug: string | null | undefined,
): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  return key.length > 0 && SLUG_SET.has(key)
}
