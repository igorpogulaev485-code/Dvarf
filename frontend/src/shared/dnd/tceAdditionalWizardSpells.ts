/**
 * TCE «Additional Wizard Spells» — optional class feature, level 1.
 * Keep in sync with frontend/public/spells-2014.json and Alembic b14wiz01.
 */

export const TCE_ADDITIONAL_WIZARD_SPELLS_NAME_RU = 'Дополнительные заклинания волшебника'
export const TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID = 'additional_wizard_spells'

/** Slugs in the 2014 catalog (`snake_case`). Tasha's Cauldron — 23 spells. */
export const TCE_ADDITIONAL_WIZARD_SPELL_SLUGS_2014 = [
  'booming_blade',
  'green_flame_blade',
  'lightning_lure',
  'mind_sliver',
  'sword_burst',
  'tasha_s_caustic_brew',
  'augury',
  'enhance_ability',
  'tasha_s_mind_whip',
  'intellect_fortress',
  'speak_with_dead',
  'spirit_shroud',
  'summon_fey',
  'summon_shadowspawn',
  'summon_undead',
  'divination',
  'summon_aberration',
  'summon_construct',
  'summon_elemental',
  'summon_fiend',
  'tasha_s_otherworldly_guise',
  'dream_of_the_blue_veil',
  'blade_of_disaster',
] as const

export type TceAdditionalWizardSpellSlug2014 =
  (typeof TCE_ADDITIONAL_WIZARD_SPELL_SLUGS_2014)[number]

const SLUG_SET = new Set<string>(TCE_ADDITIONAL_WIZARD_SPELL_SLUGS_2014)

export function isTceAdditionalWizardSpellSlug2014(
  slug: string | null | undefined,
): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  return key.length > 0 && SLUG_SET.has(key)
}

/** PHB spells that wrongly listed wizard without the optional feature gate. */
export const TCE_ADDITIONAL_WIZARD_REHOME_FROM_BASE_2014 = [
  'augury',
  'enhance_ability',
  'speak_with_dead',
  'divination',
] as const

/** TCE/SCAG cantrips & book spells that were on the wizard list without the toggle. */
export const TCE_ADDITIONAL_WIZARD_REHOME_FROM_WIZARD_LIST_2014 = [
  'booming_blade',
  'green_flame_blade',
  'lightning_lure',
  'mind_sliver',
  'sword_burst',
  'tasha_s_caustic_brew',
  'tasha_s_mind_whip',
  'intellect_fortress',
  'spirit_shroud',
  'summon_fey',
  'summon_shadowspawn',
  'summon_undead',
  'summon_aberration',
  'summon_construct',
  'summon_elemental',
  'summon_fiend',
  'tasha_s_otherworldly_guise',
  'dream_of_the_blue_veil',
  'blade_of_disaster',
] as const

/** T-C11/T-C20 A: wizard list only when optional feature is toggled on. */
export function wizard2014SpellOnClassList(input: {
  spellSlug: string
  classes: string[]
  tceAdditionalClasses: string[]
  additionalWizardSpellsOn: boolean
}): boolean {
  const slug = input.spellSlug.trim().toLowerCase()
  if (!slug) return false
  const onWizard = input.classes.some((row) => row.trim().toLowerCase() === 'wizard')
  if (!isTceAdditionalWizardSpellSlug2014(slug)) return onWizard
  if (!input.additionalWizardSpellsOn) return false
  return (
    onWizard ||
    input.tceAdditionalClasses.some((row) => row.trim().toLowerCase() === 'wizard')
  )
}