/**
 * TCE «Additional Druid Spells» — optional class feature, level 1.
 * Keep in sync with frontend/public/spells-2014.json and Alembic b14drui01.
 */

export const TCE_ADDITIONAL_DRUID_SPELLS_NAME_RU = 'Дополнительные заклинания друидов'
export const TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID = 'additional_druid_spells'

/** Slugs in the 2014 catalog (`snake_case`). Tasha's Cauldron p. 35 — 16 spells. */
export const TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014 = [
  'protection_from_evil_and_good',
  'augury',
  'continual_flame',
  'enlarge_reduce',
  'summon_beast',
  'aura_of_vitality',
  'elemental_weapon',
  'revivify',
  'summon_fey',
  'divination',
  'fire_shield',
  'summon_elemental',
  'cone_of_cold',
  'flesh_to_stone',
  'symbol',
  'incendiary_cloud',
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

/** Spells that wrongly listed druid without the optional feature gate. */
export const TCE_ADDITIONAL_DRUID_REHOME_FROM_BASE_2014 = [
  'aura_of_vitality',
  'elemental_weapon',
  'divination',
  'summon_beast',
  'summon_fey',
  'summon_elemental',
] as const

/** T-C11 / T-C20 A: druid list only when optional feature is toggled on. */
export function druid2014SpellOnClassList(input: {
  spellSlug: string
  classes: string[]
  tceAdditionalClasses: string[]
  additionalDruidSpellsOn: boolean
}): boolean {
  const slug = input.spellSlug.trim().toLowerCase()
  if (!slug) return false
  const onDruid = input.classes.some((row) => row.trim().toLowerCase() === 'druid')
  if (!isTceAdditionalDruidSpellSlug2014(slug)) return onDruid
  if (!input.additionalDruidSpellsOn) return false
  return (
    onDruid ||
    input.tceAdditionalClasses.some((row) => row.trim().toLowerCase() === 'druid')
  )
}