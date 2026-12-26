/**
 * PHB 2014 paladin sheet helpers — oaths, TCE, multiclass CD (narrow slice).
 */

import { alignmentMatchesRequirement, recognizeAlignment } from './alignments'

export const OATHBREAKER_SUBCLASS_SLUG = 'oathbreaker'
export const PALADIN_AURA_IMPROVEMENTS_ID = 'aura_improvements'

/** T-C14 A: no standalone «Улучшение аур» card — radius lives in each aura scale. */
export function shouldShowPaladin2014Feature(featureId: string): boolean {
  return featureId !== PALADIN_AURA_IMPROVEMENTS_ID
}

/** T-C13 A: DMG oathbreaker requires evil alignment — warn in master and on sheet. */
export function oathbreakerAlignmentWarning(input: {
  subclassSlug: string | null | undefined
  alignmentSlug: string | null | undefined
  alignmentText: string | null | undefined
}): string | null {
  if ((input.subclassSlug ?? '').trim().toLowerCase() !== OATHBREAKER_SUBCLASS_SLUG) {
    return null
  }
  const slug =
    recognizeAlignment(input.alignmentSlug ?? '') ??
    recognizeAlignment(input.alignmentText ?? '')
  if (slug && alignmentMatchesRequirement(slug, 'evil')) return null
  return (
    'Клятвопреступник (DMG) — злой паладин, нарушивший клятву, с согласия Мастера. ' +
    'Нужно злое мировоззрение.'
  )
}

/** C-39: Aura of the Sentinel adds proficiency bonus to initiative (min 1), not Charisma. */
export function auraOfTheSentinelInitiativeBonus(proficiencyBonus: number): number {
  return Math.max(1, Math.floor(proficiencyBonus) || 0)
}