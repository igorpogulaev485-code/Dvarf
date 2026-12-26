/**
 * TCoE artificer level-up steps: infusion thresholds + cantrip gains (UIAR-07).
 */

import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import {
  ARTIFICER_CANTROP_GAIN_LEVELS_2014,
  INFUSION_GAIN_LEVELS_2014,
  artificerCantripGainFeatureId,
  artificerCantripsAtLevel,
  infusionKnownRequiredAtLevel,
  isArtificerClassName,
} from '../../shared/dnd/artificer2014Features'
import { localFeaturePack } from '../../shared/dnd/classFeatures'
import {
  getFeaturePick,
  getFeaturePickList,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'

export function artificerKnownInfusionCount(
  featurePicks: FeaturePicksState,
  classEntryId: string,
): number {
  return getFeaturePickList(featurePicks, classEntryId, 'infuse_item').length
}

export function withArtificerLevelUpSteps(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
  },
): GuidedWizardStep[] {
  if (!isArtificerClassName(input.className)) return steps
  const level = Math.max(1, Math.floor(input.classLevel) || 1)
  let out = [...steps]

  const pack = localFeaturePack('artificer')
  const infuse = pack?.features.find((row) => row.id === 'infuse_item')
  const infuseChoice = infuse?.choice

  for (const threshold of INFUSION_GAIN_LEVELS_2014) {
    if (threshold > level) continue
    const required = infusionKnownRequiredAtLevel(threshold)
    const have = artificerKnownInfusionCount(input.featurePicks, input.classEntryId)
    if (have >= required) continue
    if (!infuse || !infuseChoice) continue
    const stepId = `feature_choice:${input.classEntryId}:infuse_item:threshold-${threshold}`
    if (out.some((row) => row.id === stepId)) continue
    out = [
      ...out,
      {
        id: stepId,
        kind: 'feature_choice',
        classEntryId: input.classEntryId,
        className: input.className.trim() || 'Изобретатель',
        classLevel: level,
        featureId: 'infuse_item',
        featureNameRu: `Инфузии · до ${required} известных (сейчас ${have})`,
        featureLevel: infuse.level,
        choice: infuseChoice,
      },
    ]
  }

  for (const gainLevel of ARTIFICER_CANTROP_GAIN_LEVELS_2014) {
    if (gainLevel !== level) continue
    const fid = artificerCantripGainFeatureId(gainLevel)
    if (getFeaturePick(input.featurePicks, input.classEntryId, fid)?.trim()) continue
    const stepId = `artificer-cantrip-${gainLevel}:${input.classEntryId}`
    if (out.some((row) => row.kind === 'artificer_cantrip_gain' && row.gainLevel === gainLevel)) {
      continue
    }
    out = [
      ...out,
      {
        id: stepId,
        kind: 'artificer_cantrip_gain',
        classEntryId: input.classEntryId,
        className: input.className.trim() || 'Изобретатель',
        classLevel: level,
        gainLevel,
      },
    ]
  }

  return out
}

export function artificerCantripsRequiredAtLevel(level: number): number {
  return artificerCantripsAtLevel(level)
}