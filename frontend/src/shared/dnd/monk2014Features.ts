/**
 * PHB 2014 monk sheet helpers — ki DC, multiclass UD (T-C15), martial arts gate, weapons.
 */

import type { AbilityScoreKey } from './classFeatures'
import type { UnarmoredDefense } from './armor'
import { spellSaveDc } from './spells'
import { kenseiWeaponById } from './kenseiWeapons'
import { findWeaponPreset } from './weaponPresets'
import type { FeaturePicksState } from './featurePicks'
import { getFeatureChoicePick, getFeaturePickList } from './featurePicks'

export function monkKiSaveDc2014(wisScore: number, proficiencyBonus: number): number {
  return spellSaveDc(
    Math.floor((Math.max(1, Math.floor(wisScore)) - 10) / 2),
    Math.max(1, Math.floor(proficiencyBonus) || 0),
  )
}

/** Numeric outcomes on monk feature cards (UIM-22). */
export function monk2014CardOutcomeRu(input: {
  featureId: string
  monkLevel: number
  wisScore: number
}): string | null {
  const lv = Math.max(1, Math.floor(input.monkLevel) || 1)
  const wisMod = Math.floor((Math.max(1, Math.floor(input.wisScore) || 10) - 10) / 2)
  switch (input.featureId) {
    case 'slow_fall':
      return `Снижение падения: ${lv * 5} фт.`
    case 'touch_of_death':
      return `Урон: ${wisMod}d10 (при комбо в ходу)`
    case 'healing_hand':
      return `Исцеление: ${lv}d10 + (ур.×5) ХП`
    case 'quivering_palm':
      return `Макс. урон: ${lv * 10} (Муд)`
    case 'hand_of_healing':
    case 'hand_of_harm':
      return `Дальность 30 фт.; чары = ${wisMod}`
    default:
      return null
  }
}

export function monkFeatureShowsKiSave2014(feature: {
  id: string
  summary_ru?: string
  kind?: string
}): boolean {
  const summary = String(feature.summary_ru ?? '')
  if (/спас/i.test(summary)) return true
  const ids = new Set([
    'stunning_strike',
    'hour_of_reaping',
    'breath_of_the_dragon',
    'touch_of_the_long_death',
    'quivering_palm',
    'fist_of_unbroken_air',
    'water_whip',
    'clench_of_the_north_wind',
  ])
  return ids.has(feature.id)
}

/** PHB 2014: no armor and no shield → martial arts off (UIM-03). */
export function monkMartialArtsBlocked2014(input: {
  wearingArmor: boolean
  wearingShield: boolean
  rulesEdition?: string | null
}): boolean {
  if (String(input.rulesEdition ?? '2014').trim() === '2024') return false
  return input.wearingArmor || input.wearingShield
}

export type UnarmoredDefenseCandidate = {
  id: 'barb' | 'monk'
  secondMod: 'con' | 'wis'
  allowsShield: boolean
  ac: number
}

/** T-C15 C: best of barbarian and monk unarmored formulas when both exist. */
export function resolveUnarmoredDefenseCandidates2014(input: {
  unlocked: Array<{ id: string }>
  dexMod: number
  abilityMods: Partial<Record<AbilityScoreKey, number>>
  rulesEdition?: string | null
}): UnarmoredDefenseCandidate[] {
  const dex = Math.floor(input.dexMod)
  const mods = input.abilityMods
  const edition = String(input.rulesEdition ?? '2014').trim()
  const out: UnarmoredDefenseCandidate[] = []
  if (input.unlocked.some((f) => f.id === 'unarmored_defense_barb')) {
    const con = Math.floor(mods.con ?? 0)
    out.push({
      id: 'barb',
      secondMod: 'con',
      allowsShield: true,
      ac: 10 + dex + con,
    })
  }
  const hasMonk =
    input.unlocked.some((f) => f.id === 'unarmored_defense_monk') ||
    (edition === '2024' && input.unlocked.some((f) => f.id === 'unarmored_defense'))
  if (hasMonk) {
    const wis = Math.floor(mods.wis ?? 0)
    out.push({
      id: 'monk',
      secondMod: 'wis',
      allowsShield: false,
      ac: 10 + dex + wis,
    })
  }
  return out
}

export function pickUnarmoredDefense2014(input: {
  candidates: UnarmoredDefenseCandidate[]
  shield: boolean
}): { defense: UnarmoredDefense | null; activeId: 'barb' | 'monk' | null } {
  const list = input.candidates
  if (!list.length) return { defense: null, activeId: null }
  const eligible = list.filter((row) => row.allowsShield || !input.shield)
  if (!eligible.length) return { defense: null, activeId: null }
  const best = eligible.reduce((a, b) => (b.ac > a.ac ? b : a))
  return {
    activeId: best.id,
    defense: {
      labelRu: 'Защита без доспехов',
      secondMod: best.secondMod,
      allowsShield: best.allowsShield,
    },
  }
}

export function unarmoredDefenseInactiveNote(input: {
  candidateId: 'barb' | 'monk'
  activeId: 'barb' | 'monk' | null
}): string | null {
  if (!input.activeId || input.candidateId === input.activeId) return null
  return 'не действует: уже учтена лучшая Защита без доспехов'
}

/** Kensei picks + optional TCE Dedicated Weapon weapon id (inventory/catalog label). */
export function dedicatedWeaponNameRu2014(
  featurePicks: FeaturePicksState,
  classEntryId: string,
): string | null {
  const pick =
    getFeatureChoicePick(
      featurePicks,
      classEntryId,
      'dedicated_weapon',
      'dedicated_weapon_pick',
    ) ||
    getFeatureChoicePick(featurePicks, classEntryId, 'dedicated_weapon_pick')
  const def = kenseiWeaponById(pick)
  return def?.nameRu ?? null
}

export function monkExtraWeaponNames2014(input: {
  featurePicks: FeaturePicksState
  classEntryId: string
  dedicatedWeaponLabel?: string | null
}): string[] {
  const names: string[] = []
  for (const id of getFeaturePickList(input.featurePicks, input.classEntryId, 'kensei_weapons')) {
    const def = kenseiWeaponById(id)
    if (def?.nameRu) names.push(def.nameRu)
  }
  const dedicated =
    String(input.dedicatedWeaponLabel ?? '').trim() ||
    dedicatedWeaponNameRu2014(input.featurePicks, input.classEntryId) ||
    ''
  if (dedicated) names.push(dedicated)
  return names
}

export function monkWeaponProficiencyExtras2014(
  extraWeaponNames: readonly string[],
): string[] {
  const out = new Set<string>()
  for (const raw of extraWeaponNames) {
    const name = raw.trim()
    if (!name) continue
    out.add(name)
    const preset = findWeaponPreset(name)
    if (preset?.labelRu) out.add(preset.labelRu)
  }
  return [...out]
}
