/**
 * TCE «Additional Sorcerer Spells» — optional class feature, level 1.
 * Keep in sync with frontend/public/spells-2014.json and Alembic b14sorc01.
 */

export const TCE_ADDITIONAL_SORCERER_SPELLS_NAME_RU = 'Дополнительные заклинания чародея'
export const TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID = 'additional_sorcerer_spells'

/** Slugs in the 2014 catalog (`snake_case`). Tasha's Cauldron p. 66 — 21 spells. */
export const TCE_ADDITIONAL_SORCERER_SPELL_SLUGS_2014 = [
  'booming_blade',
  'green_flame_blade',
  'lightning_lure',
  'mind_sliver',
  'sword_burst',
  'grease',
  'tasha_s_caustic_brew',
  'flame_blade',
  'flaming_sphere',
  'magic_weapon',
  'tasha_s_mind_whip',
  'intellect_fortress',
  'vampiric_touch',
  'fire_shield',
  'bigby_s_hand',
  'flesh_to_stone',
  'freezing_sphere',
  'tasha_s_otherworldly_guise',
  'dream_of_the_blue_veil',
  'demiplane',
  'blade_of_disaster',
] as const

export type TceAdditionalSorcererSpellSlug2014 =
  (typeof TCE_ADDITIONAL_SORCERER_SPELL_SLUGS_2014)[number]

const SLUG_SET = new Set<string>(TCE_ADDITIONAL_SORCERER_SPELL_SLUGS_2014)

export function isTceAdditionalSorcererSpellSlug2014(
  slug: string | null | undefined,
): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  return key.length > 0 && SLUG_SET.has(key)
}

/** Spells that wrongly listed sorcerer without the optional feature gate. */
export const TCE_ADDITIONAL_SORCERER_REHOME_FROM_BASE_2014 = [
  'grease',
  'flame_blade',
  'flaming_sphere',
  'magic_weapon',
  'vampiric_touch',
  'fire_shield',
  'bigby_s_hand',
  'flesh_to_stone',
  'freezing_sphere',
  'demiplane',
] as const

/** T-C20 A: sorcerer list only when optional feature is toggled on. */
export function sorcerer2014SpellOnClassList(input: {
  spellSlug: string
  classes: string[]
  tceAdditionalClasses: string[]
  additionalSorcererSpellsOn: boolean
}): boolean {
  const slug = input.spellSlug.trim().toLowerCase()
  if (!slug) return false
  const onSorcerer = input.classes.some((row) => row.trim().toLowerCase() === 'sorcerer')
  if (!isTceAdditionalSorcererSpellSlug2014(slug)) return onSorcerer
  if (!input.additionalSorcererSpellsOn) return false
  return (
    onSorcerer ||
    input.tceAdditionalClasses.some((row) => row.trim().toLowerCase() === 'sorcerer')
  )
}

export const TCE_OPTIONAL_SPELL_LIST_FEATURE_IDS = new Set<string>([
  'additional_cleric_spells',
  'additional_paladin_spells',
  'additional_bard_spells',
  'additional_druid_spells',
  TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID,
  'additional_warlock_spells',
  'additional_wizard_spells',
])