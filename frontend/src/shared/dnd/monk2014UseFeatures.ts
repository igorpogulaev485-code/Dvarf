/**
 * PHB 2014 monk feature-use helpers (desk dialogs). Edition-gated at call sites.
 */

function monkBreathDamageDice(monkLevel: number): { count: number; faces: number } {
  const lvl = Math.max(1, Math.floor(monkLevel))
  const count = lvl >= 11 ? 3 : 2
  const faces = lvl >= 17 ? 10 : lvl >= 5 ? 8 : 6
  return { count, faces }
}
import { findFeatureResource, spendPoolUses } from './featureResources'
import { clampResource } from './rest'
import { setFeaturePick, type FeaturePicksState } from './featurePicks'
import { FEATURE_OPTION_LABELS_RU } from './featureChoiceOptionLabel'
import type { SheetResource } from './rest'
import type { MonkFeatureUseResult } from './monk2024Features'
import { monkKiSaveDc2014 } from './monk2014Features'

export const DRAGON_DAMAGE_TYPES_2014 = [
  'acid',
  'cold',
  'fire',
  'lightning',
  'poison',
] as const

export type DragonDamageType2014 = (typeof DRAGON_DAMAGE_TYPES_2014)[number]

export function dragonDamageLabelRu(type: string): string {
  return FEATURE_OPTION_LABELS_RU[type] ?? type
}

export function monk2014UseFeatureId(featureId: string): string | null {
  if (featureId === 'breath_of_the_dragon') return featureId
  return null
}

export function lastDragonDamageType2014(
  picks: FeaturePicksState,
  classEntryId: string,
): DragonDamageType2014 {
  const raw =
    picks.values[`${classEntryId}:draconic_disciple`]?.trim() ||
    picks.values[`${classEntryId}:dragon_damage_type`]?.trim() ||
    'fire'
  return (DRAGON_DAMAGE_TYPES_2014 as readonly string[]).includes(raw)
    ? (raw as DragonDamageType2014)
    : 'fire'
}

export type Monk2014BreathUseInput = {
  featureId: string
  classEntryId: string
  classSlug: string
  resources: SheetResource[]
  featurePicks: FeaturePicksState
  monkLevel: number
  wisScore: number
  proficiencyBonus: number
  damageType: DragonDamageType2014
  /** Pay 2 ki when free uses are spent. */
  payKi: boolean
}

function refuse(message: string, resources: SheetResource[]): MonkFeatureUseResult {
  return {
    ok: false,
    message,
    resources,
    featurePicks: null,
    concentrationName: null,
    activeLabels: [],
  }
}

export function applyMonk2014BreathUse(input: Monk2014BreathUseInput): MonkFeatureUseResult {
  if (input.featureId !== 'breath_of_the_dragon') {
    return refuse('Неизвестное умение монаха', input.resources)
  }
  const lvl = Math.max(1, Math.floor(input.monkLevel))
  const { count: diceCount, faces } = monkBreathDamageDice(lvl)
  const damageRu = dragonDamageLabelRu(input.damageType)
  const saveDc = monkKiSaveDc2014(input.wisScore, input.proficiencyBonus)

  let resources = input.resources
  const breathPool = findFeatureResource(
    resources,
    input.classSlug,
    'breath_of_the_dragon',
    input.classEntryId,
  )
  const breathLeft = breathPool ? Math.max(0, breathPool.max - breathPool.used) : 0

  if (!input.payKi && breathLeft > 0 && breathPool) {
    resources = input.resources.map((row) =>
      row.id === breathPool.id
        ? clampResource({ ...row, used: row.used + 1 })
        : row,
    )
  } else {
    const ki = spendPoolUses({
      resources,
      classSlug: input.classSlug,
      poolId: 'ki',
      classEntryId: input.classEntryId,
      amount: 2,
      label: 'Дыхание дракона',
    })
    if (!ki.ok) {
      return refuse(ki.message, resources)
    }
    resources = ki.resources
  }

  const featurePicks = setFeaturePick(
    input.featurePicks,
    input.classEntryId,
    'draconic_disciple',
    input.damageType,
  )

  const payNote = input.payKi || breathLeft <= 0 ? '2 ци' : 'бесплатно (БМ/день)'
  return {
    ok: true,
    resources,
    featurePicks,
    concentrationName: null,
    activeLabels: [],
    message: `Дыхание дракона (${payNote}): конус/линия · ${diceCount}к${faces} ${damageRu} · спас Ловк. Сл ${saveDc}`,
  }
}

export function rememberDragonDamageType2014(
  picks: FeaturePicksState,
  classEntryId: string,
  damageType: DragonDamageType2014,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, 'draconic_disciple', damageType)
}