/**
 * TCE «Additional Paladin Spells» — optional class feature, level 1.
 * Keep in sync with frontend/public/spells-2014.json and Alembic b14pald01.
 */

export const TCE_ADDITIONAL_PALADIN_SPELLS_NAME_RU = 'Дополнительные заклинания паладина'
export const TCE_ADDITIONAL_PALADIN_SPELLS_FEATURE_ID = 'additional_paladin_spells'

export const TCE_ADDITIONAL_PALADIN_SPELL_SLUGS_2014 = [
  'spirit_shroud',
  'summon_celestial',
  'gentle_repose',
  'prayer_of_healing',
  'warding_bond',
] as const

export type TceAdditionalPaladinSpellSlug2014 =
  (typeof TCE_ADDITIONAL_PALADIN_SPELL_SLUGS_2014)[number]

const SLUG_SET = new Set<string>(TCE_ADDITIONAL_PALADIN_SPELL_SLUGS_2014)

export function isTceAdditionalPaladinSpellSlug2014(
  slug: string | null | undefined,
): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  return key.length > 0 && SLUG_SET.has(key)
}

/** PHB/TCE spells that wrongly listed paladin without the optional feature gate. */
export const TCE_ADDITIONAL_PALADIN_REHOME_FROM_BASE_2014 = [
  'spirit_shroud',
  'summon_celestial',
] as const

/** T-C11 A: paladin list only when optional feature is toggled on. */
export function paladin2014SpellOnClassList(input: {
  spellSlug: string
  classes: string[]
  tceAdditionalClasses: string[]
  additionalPaladinSpellsOn: boolean
}): boolean {
  const slug = input.spellSlug.trim().toLowerCase()
  if (!slug) return false
  const onPaladin = input.classes.some((row) => row.trim().toLowerCase() === 'paladin')
  if (!isTceAdditionalPaladinSpellSlug2014(slug)) return onPaladin
  if (!input.additionalPaladinSpellsOn) return false
  return (
    onPaladin ||
    input.tceAdditionalClasses.some((row) => row.trim().toLowerCase() === 'paladin')
  )
}