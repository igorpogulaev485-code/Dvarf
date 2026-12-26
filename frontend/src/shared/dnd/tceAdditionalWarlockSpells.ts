/**
 * TCE «Additional Warlock Spells» — optional class feature, level 1.
 * Keep in sync with frontend/public/spells-2014.json and Alembic b14wlck01.
 */

export const TCE_ADDITIONAL_WARLOCK_SPELLS_NAME_RU = 'Дополнительные заклинания колдуна'
export const TCE_ADDITIONAL_WARLOCK_SPELLS_FEATURE_ID = 'additional_warlock_spells'

export const TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS_2014 = [
  'booming_blade',
  'green_flame_blade',
  'lightning_lure',
  'mind_sliver',
  'sword_burst',
  'intellect_fortress',
  'spirit_shroud',
  'summon_fey',
  'summon_shadowspawn',
  'summon_undead',
  'summon_aberration',
  'mislead',
  'planar_binding',
  'teleportation_circle',
  'summon_fiend',
  'tasha_s_otherworldly_guise',
  'dream_of_the_blue_veil',
  'blade_of_disaster',
  'gate',
  'weird',
] as const

export type TceAdditionalWarlockSpellSlug2014 =
  (typeof TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS_2014)[number]

const SLUG_SET = new Set<string>(TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS_2014)

export function isTceAdditionalWarlockSpellSlug2014(slug: string | null | undefined): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  return key.length > 0 && SLUG_SET.has(key)
}

/** PHB spells that join the list only with the optional feature. */
export const TCE_ADDITIONAL_WARLOCK_REHOME_FROM_BASE_2014 = [
  'booming_blade',
  'green_flame_blade',
  'lightning_lure',
  'mind_sliver',
  'sword_burst',
  'intellect_fortress',
  'spirit_shroud',
  'summon_fey',
  'summon_shadowspawn',
  'summon_undead',
  'summon_aberration',
  'summon_fiend',
  'tasha_s_otherworldly_guise',
  'dream_of_the_blue_veil',
  'blade_of_disaster',
] as const

export function warlock2014SpellOnClassList(input: {
  spellSlug: string
  classes: string[]
  tceAdditionalClasses: string[]
  additionalWarlockSpellsOn: boolean
}): boolean {
  const slug = input.spellSlug.trim().toLowerCase()
  if (!slug) return false
  const onWarlock = input.classes.some((row) => row.trim().toLowerCase() === 'warlock')
  if (!isTceAdditionalWarlockSpellSlug2014(slug)) return onWarlock
  if (!input.additionalWarlockSpellsOn) return false
  return (
    onWarlock ||
    input.tceAdditionalClasses.some((row) => row.trim().toLowerCase() === 'warlock')
  )
}