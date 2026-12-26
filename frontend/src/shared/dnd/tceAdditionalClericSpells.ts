/**
 * TCE «Additional Cleric Spells» — optional class feature, level 1.
 * Keep in sync with frontend/public/spells-2014.json and Alembic b14cler01.
 */

export const TCE_ADDITIONAL_CLERIC_SPELLS_NAME_RU = 'Дополнительные заклинания жреца'
export const TCE_ADDITIONAL_CLERIC_SPELLS_FEATURE_ID = 'additional_cleric_spells'

/** Slugs in the 2014 catalog (`snake_case`). */
export const TCE_ADDITIONAL_CLERIC_SPELL_SLUGS_2014 = [
  'aura_of_vitality',
  'aura_of_life',
  'spirit_shroud',
  'summon_celestial',
  'sunbeam',
  'sunburst',
  'circle_of_power',
  'death_ward',
] as const

export type TceAdditionalClericSpellSlug2014 =
  (typeof TCE_ADDITIONAL_CLERIC_SPELL_SLUGS_2014)[number]

const SLUG_SET = new Set<string>(TCE_ADDITIONAL_CLERIC_SPELL_SLUGS_2014)

export function isTceAdditionalClericSpellSlug2014(
  slug: string | null | undefined,
): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  return key.length > 0 && SLUG_SET.has(key)
}

/** PHB/TCE spells that wrongly listed cleric without the optional feature gate. */
export const TCE_ADDITIONAL_CLERIC_REHOME_FROM_BASE_2014 = [
  'aura_of_vitality',
  'aura_of_life',
  'spirit_shroud',
  'summon_celestial',
  'death_ward',
  'circle_of_power',
] as const

/** T-C11 A: cleric list only when optional feature is toggled on. */
export function cleric2014SpellOnClassList(input: {
  spellSlug: string
  classes: string[]
  tceAdditionalClasses: string[]
  additionalClericSpellsOn: boolean
}): boolean {
  const slug = input.spellSlug.trim().toLowerCase()
  if (!slug) return false
  const onCleric = input.classes.some((row) => row.trim().toLowerCase() === 'cleric')
  if (!isTceAdditionalClericSpellSlug2014(slug)) return onCleric
  if (!input.additionalClericSpellsOn) return false
  return (
    onCleric ||
    input.tceAdditionalClasses.some((row) => row.trim().toLowerCase() === 'cleric')
  )
}