/**
 * PHB 2014 / TCoE «Изобретатель» — desk mechanics not covered by 2024 EFA module.
 * Branch on rules_edition === '2014' (or missing); do not feed 2024 артефактор.
 */

import { ARTISAN_TOOL_CHOICES } from './classGrants'
import { infusionKnownCount, infusedItemCount } from './artificerInfusions'
import {
  listKnownInfusionIds,
  type ActiveInfusionBinding,
} from './infusionsActive'
import type { FeaturePicksState } from './featurePicks'
import { getFeaturePick } from './featurePicks'
import { parseReplicateItemRef } from './artificerInfusions'

export function isArtificerClassName(className: string): boolean {
  return /изобретател|артиллер|artificer/i.test(className)
}

export function isArtificerSubclassSlug(slug: string | null | undefined): boolean {
  const s = (slug ?? '').trim().toLowerCase()
  return (
    s === 'alchemist' ||
    s === 'artillerist' ||
    s === 'battle_smith' ||
    s === 'armorer'
  )
}

/** TCE infusion known / active caps (re-export for 2014 UI). */
export { infusionKnownCount, infusedItemCount }

export const INFUSION_GAIN_LEVELS_2014 = [2, 6, 10, 14, 18] as const
export const ARTIFICER_CANTROP_GAIN_LEVELS_2014 = [10, 14] as const

export const ARTIFICER_CANTTRIPS_BY_LEVEL: number[] = [
  2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4,
]

export function artificerCantripsAtLevel(level: number): number {
  const lv = Math.max(1, Math.min(20, Math.floor(level) || 1))
  return ARTIFICER_CANTTRIPS_BY_LEVEL[lv - 1] ?? 2
}

export function infusionKnownRequiredAtLevel(level: number): number {
  return infusionKnownCount(level)
}

export function infusionKnownPickFeatureId(atLevel: number): string {
  return `artificer_infusions_known_${atLevel}`
}

export function artificerCantripGainFeatureId(atLevel: number): string {
  return `artificer_cantrip_gain_${atLevel}`
}

/** Armorer 9+: +2 infused items only on armor parts (T-C39 A). */
export function armorPartInfusionSlotsMax(armorerLevel: number): number {
  return Math.floor(armorerLevel) >= 9 ? 2 : 0
}

export function hasArmorModifications2014(armorerLevel: number): boolean {
  return Math.floor(armorerLevel) >= 9
}

/** Chest / boots / helmet / integrated armor weapon (TCE Arcane Armor parts). */
export function isArcaneArmorPartItemName(name: string): boolean {
  const n = name.trim().toLowerCase()
  if (!n) return false
  if (/громов|thunder\s*gauntlet|перчат/i.test(n)) return true
  if (/ботин|boots|сапог/i.test(n)) return true
  if (/шлем|helm/i.test(n)) return true
  if (/нагруд|кирас|чешуйч|кольч|латы|доспех|breastplate|plate|scale|chain/i.test(n)) {
    return true
  }
  return false
}

export function countArmorPartInfusionBindings(
  bindings: ActiveInfusionBinding[],
): number {
  return bindings.length
}

export function replicateSlugAlreadyKnown(
  featurePicks: FeaturePicksState,
  classEntryId: string,
  slug: string,
): boolean {
  const want = slug.trim().toLowerCase()
  if (!want) return false
  for (const id of listKnownInfusionIds(featurePicks, classEntryId)) {
    const ref = parseReplicateItemRef(id)
    if (ref?.slug?.toLowerCase() === want) return true
  }
  return false
}

export function battleReadyWeaponIsMagical(input: {
  gearAttackBonus?: number
  infusionAttackBonus?: number
  itemName?: string
}): boolean {
  if ((input.gearAttackBonus ?? 0) !== 0) return true
  if ((input.infusionAttackBonus ?? 0) !== 0) return true
  const name = (input.itemName ?? '').toLowerCase()
  if (/\+[1-9]|magic|магич|волшеб/i.test(name)) return true
  return false
}

/** T-C40 A: max(Int, Str/Dex) for magical weapons when Battle Ready is active. */
export function battleReadyAttackAbility(input: {
  battleReady: boolean
  weaponMagical: boolean
  defaultAbility: 'str' | 'dex' | 'int' | 'wis' | 'cha'
  str: number
  dex: number
  int: number
}): 'str' | 'dex' | 'int' | 'wis' | 'cha' {
  if (!input.battleReady || !input.weaponMagical) return input.defaultAbility
  const intMod = Math.floor((input.int - 10) / 2)
  const strMod = Math.floor((input.str - 10) / 2)
  const dexMod = Math.floor((input.dex - 10) / 2)
  const phys =
    input.defaultAbility === 'dex' ? dexMod : strMod
  if (intMod >= phys) return 'int'
  return input.defaultAbility === 'dex' ? 'dex' : 'str'
}

export function arcaneJoltUsesPerLongRest(intMod: number): number {
  return Math.max(1, Math.floor(intMod))
}

export function arcaneJoltDiceAtLevel(artificerLevel: number): string {
  return Math.floor(artificerLevel) >= 15 ? '4к6' : '2к6'
}

export type SteelDefenderStats2014 = {
  hp: number
  ac: number
  speed: number
  attackBonus: number
  damageLine: string
  repairMax: number
  actionsRu: string
  notesRu: string
}

export function steelDefenderStats2014(input: {
  artificerLevel: number
  intMod: number
  proficiencyBonus: number
}): SteelDefenderStats2014 {
  const level = Math.max(1, Math.min(20, Math.floor(input.artificerLevel) || 1))
  const intM = Math.floor(input.intMod)
  const pb = Math.max(2, Math.floor(input.proficiencyBonus))
  const improved = level >= 15
  const hp = Math.max(1, 2 + intM + 5 * level)
  const ac = 15 + (improved ? 2 : 0)
  const atk = pb + Math.max(intM, 0)
  const damageLine = `1к8+${pb} силового`
  return {
    hp,
    ac,
    speed: 40,
    attackBonus: atk,
    damageLine,
    repairMax: 3,
    actionsRu: [
      `Силовой разрыв: +${atk}, ${damageLine}`,
      `Починка 3/день: 2к8+${pb} (себе, конструкту или объекту в 5 фт.)`,
      'Реакция «Отражение атаки»: помеха на атаку по существу в 5 фт. (не по защитнику)',
      improved
        ? `При «Отражении» атакующий получает 1к4+${intM} силового.`
        : '',
    ]
      .filter(Boolean)
      .join(' '),
    notesRu:
      'TCE: Стальной защитник · хиты = 2 + Инт + 5×ур. · возврат в течение 1 ч.: инструменты кузнеца + ячейка 1+ круга, 1 мин., все хиты',
  }
}

export type EldritchCannonStats2014 = {
  hp: number
  ac: number
  explosive: boolean
  damageDice: string
  forceBallistaAttack: number
  protectorTemp: string
  actionsByMode: Record<string, string>
  notesRu: string
}

export function eldritchCannonStats2014(input: {
  artificerLevel: number
  intMod: number
  proficiencyBonus: number
}): EldritchCannonStats2014 {
  const level = Math.max(1, Math.min(20, Math.floor(input.artificerLevel) || 1))
  const intM = Math.floor(input.intMod)
  const pb = Math.max(2, Math.floor(input.proficiencyBonus))
  const explosive = level >= 9
  const dice = explosive ? '3к8' : '2к8'
  const atk = pb + intM
  return {
    hp: Math.max(1, 5 * level),
    ac: 18,
    explosive,
    damageDice: dice,
    forceBallistaAttack: atk,
    protectorTemp: `1к8+${intM}`,
    actionsByMode: {
      flamethrower: `Огнемёт: конус 15 фт., спас Ловк. Сл 8 + Инт + БМ, ${dice} огнём`,
      force_ballista: `Силовая баллиста: +${atk}, ${dice} силовым, толчок 5 фт.`,
      protector: explosive
        ? `Защитник: 1к8+1к8+${intM} вр. хитов в 10 фт.`
        : `Защитник: 1к8+${intM} вр. хитов в 10 фт.`,
    },
    notesRu:
      'TCE: Мистическая пушка · хиты = 5×ур. · бесплатно 1 / прод. отдых или ячейка · режим при активации',
  }
}

/** C-142: swap specialist tool when class artisan tool already owned. */
export function substituteArtificerSpecialistTools(input: {
  parentSlug: string
  toolsFixed: string[]
  ownedTools: string[]
}): string[] {
  if (input.parentSlug !== 'artificer') {
    return input.toolsFixed
  }
  const owned = new Set(input.ownedTools.map((t) => t.trim().toLowerCase()))
  const out: string[] = []
  for (const tool of input.toolsFixed) {
    const key = tool.trim().toLowerCase()
    if (!owned.has(key)) {
      out.push(tool)
      owned.add(key)
      continue
    }
    const alt = ARTISAN_TOOL_CHOICES.find((name) => {
      const k = name.trim().toLowerCase()
      return k !== key && !owned.has(k)
    })
    if (alt) {
      out.push(alt)
      owned.add(alt.trim().toLowerCase())
    }
  }
  return out
}

export function readArmorModelPick(
  featurePicks: FeaturePicksState,
  classEntryId: string,
): string {
  return (
    getFeaturePick(featurePicks, classEntryId, 'armor_model') ||
    getFeaturePick(featurePicks, classEntryId, 'armorer_armor_model') ||
    ''
  )
    .trim()
    .toLowerCase()
}

export function readCannonTypePick(
  featurePicks: FeaturePicksState,
  classEntryId: string,
): string {
  return (
    getFeaturePick(featurePicks, classEntryId, 'eldritch_cannon') ||
    getFeaturePick(featurePicks, classEntryId, 'cannon_type') ||
    ''
  )
    .trim()
    .toLowerCase()
}

/** Block second infusion on the same inventory row (UIAR-04). */
export function infusionItemAlreadyUsed(
  bindings: ActiveInfusionBinding[],
  itemId: string | null | undefined,
  exceptInfusionId?: string | null,
): boolean {
  const id = itemId?.trim()
  if (!id) return false
  return bindings.some(
    (row) =>
      row.itemId === id &&
      (!exceptInfusionId || row.infusionId !== exceptInfusionId),
  )
}