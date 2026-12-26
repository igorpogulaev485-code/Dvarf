/**
 * PHB 2014 wizard: cantrip gains on level-up (UIZ-10).
 */

import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { isWizardClassName } from '../../shared/dnd/pendingFeatureChoices'
import {
  getFeaturePick,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
const WIZARD_CANTRIPS: number[] = [
  3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5,
]

function tableAt(level: number, table: number[]): number {
  const lv = Math.max(1, Math.min(20, Math.floor(level) || 1))
  return table[lv - 1] ?? table[table.length - 1] ?? 0
}

export const WIZARD_CANTROP_GAIN_LEVELS_2014 = [4, 10] as const
export type WizardCantripGainLevel2014 = (typeof WIZARD_CANTROP_GAIN_LEVELS_2014)[number]

export function wizardCantripsAtLevel(level: number): number {
  return tableAt(level, WIZARD_CANTRIPS)
}

export function wizardCantripGainFeatureId(gainLevel: WizardCantripGainLevel2014): string {
  return `wizard_cantrip_gain_${gainLevel}`
}

export function isWizardLevelUpPickComplete(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
): boolean {
  return Boolean(getFeaturePick(picks, classEntryId, featureId)?.trim())
}

export function withWizardLevelUpSteps(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
  },
): GuidedWizardStep[] {
  if (!isWizardClassName(input.className)) return steps
  const level = Math.max(1, Math.floor(input.classLevel) || 1)
  const gain = WIZARD_CANTROP_GAIN_LEVELS_2014.find((row) => row === level)
  if (!gain) return steps
  const fid = wizardCantripGainFeatureId(gain)
  if (isWizardLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
    return steps
  }
  if (steps.some((r) => r.kind === 'wizard_cantrip_gain' && r.gainLevel === gain)) {
    return steps
  }
  return [
    ...steps,
    {
      id: `wizard-cantrip-${gain}:${input.classEntryId}`,
      kind: 'wizard_cantrip_gain',
      classEntryId: input.classEntryId,
      className: input.className.trim() || 'Волшебник',
      classLevel: level,
      gainLevel: gain,
    },
  ]
}