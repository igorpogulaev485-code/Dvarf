/** PHB/TCE 2014: Blessed Warrior — pick 2 cleric cantrips when fighting style is set. */

import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import {
  getFeaturePickList,
  getFeaturePick,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import {
  BLESSED_WARRIOR_CANTRIPS_ID,
  BLESSED_WARRIOR_LIMIT,
  BLESSED_WARRIOR_STYLE,
  isBlessedWarriorActive,
} from './blessedWarrior'

export function isPaladinClassName(className: string): boolean {
  return /паладин|paladin/i.test(className)
}

export function blessedWarriorCantripsComplete(
  picks: FeaturePicksState,
  classEntryId: string,
): boolean {
  if (!isBlessedWarriorActive(picks, classEntryId)) return true
  const list = getFeaturePickList(picks, classEntryId, BLESSED_WARRIOR_CANTRIPS_ID)
  return list.length >= BLESSED_WARRIOR_LIMIT
}

export function blessedWarriorCantripWizardStep(input: {
  classEntryId: string
  className: string
  classLevel: number
}): Extract<GuidedWizardStep, { kind: 'blessed_warrior_cantrips' }> {
  return {
    id: `blessed-warrior-cantrips:${input.classEntryId}`,
    kind: 'blessed_warrior_cantrips',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Паладин',
    classLevel: Math.max(1, Math.floor(input.classLevel) || 1),
  }
}

export function withBlessedWarriorCantripStep(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
  },
): GuidedWizardStep[] {
  if (!isPaladinClassName(input.className)) return steps
  if (input.classLevel < 2) return steps
  const style =
    getFeaturePick(input.featurePicks, input.classEntryId, 'fighting_style_paladin') ?? ''
  const onStyle =
    isBlessedWarriorActive(input.featurePicks, input.classEntryId) ||
    style.trim().toLowerCase() === BLESSED_WARRIOR_STYLE
  if (!onStyle) return steps
  if (blessedWarriorCantripsComplete(input.featurePicks, input.classEntryId)) return steps
  if (steps.some((row) => row.kind === 'blessed_warrior_cantrips' && row.classEntryId === input.classEntryId)) {
    return steps
  }
  return [...steps, blessedWarriorCantripWizardStep(input)]
}