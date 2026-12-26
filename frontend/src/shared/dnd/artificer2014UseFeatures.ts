/**
 * PHB 2014 / TCoE artificer — desk «use» flows (edition branch ≠ 2024 EFA).
 */

import type { SheetResource } from './rest'
import { parseFeatureResourceId } from './featureResources'
import {
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from './featurePicks'
import { rollDiceNotation } from './activeEffects'
import { clampResource } from './rest'
import { readArmorModelPick } from './artificer2014Features'

export const ARTIFICER_CLASS_SLUG_2014 = 'artificer'

export type Artificer2014UseResult = {
  ok: boolean
  resources: SheetResource[]
  feedLineRu: string
  message?: string
  /** Auto-heal after spend (arcane jolt heal, elixir). */
  healAmount?: number
  /** Restorative reagents on drinking elixir (2d6 + Int temp). */
  tempHp?: number
  /** Feed resolveB06FeatureSpend after pool spend. */
  b06FeatureId?: string
  b06Option?: string
}

export const ARTIFICER_2014_CARD_BUTTONS: Record<string, string> = {
  spell_storing_item: 'Хранитель заклинания…',
  experimental_elixir: 'Эликсир…',
  restorative_reagents: 'Реагенты…',
  steel_defender: 'Защитник…',
  arcane_jolt: 'Импульс…',
  eldritch_cannon: 'Пушка…',
  perfected_armor: 'Совершенный доспех…',
  defensive_field: 'Защитное поле…',
  soul_of_artifice: 'Душа изобретения…',
  magic_item_savant: 'Учёный по предметам…',
}

const USE_IDS = new Set([
  'spell_storing_item',
  'experimental_elixir',
  'arcane_jolt',
  'eldritch_cannon',
  'perfected_armor',
  'defensive_field',
  'soul_of_artifice',
  'magic_item_savant',
  'magic_item_master',
  'magic_item_adept',
  'restorative_reagents',
  'steel_defender',
])

export function artificer2014UseFeatureId(featureId: string | null | undefined): string | null {
  if (!featureId) return null
  const key = featureId.trim().replace(/-/g, '_')
  if (USE_IDS.has(key)) return key
  return null
}

export function findArtificerPool2014(
  resources: SheetResource[],
  poolId: string,
  classEntryId?: string,
): SheetResource | null {
  if (classEntryId) {
    const exact = resources.find((row) => {
      const parsed = parseFeatureResourceId(row.id)
      return parsed?.poolId === poolId && parsed.classEntryId === classEntryId
    })
    if (exact) return exact
  }
  return (
    resources.find((row) => parseFeatureResourceId(row.id)?.poolId === poolId) ?? null
  )
}

export function applyArtificer2014FeatureUse(input: {
  featureId: string
  resourceId: string | null
  resources: SheetResource[]
  classEntryId: string
  refund?: boolean
  poolId?: string | null
}): Artificer2014UseResult {
  const fid = artificer2014UseFeatureId(input.featureId) ?? input.featureId.replace(/-/g, '_')
  const poolId =
    (input.poolId && String(input.poolId).trim()) ||
    (fid === 'experimental_elixir'
      ? 'experimental_elixir'
      : fid === 'arcane_jolt'
        ? 'arcane_jolt'
        : fid === 'eldritch_cannon'
          ? 'eldritch_cannon'
          : fid === 'defensive_field' || fid === 'perfected_armor'
            ? 'defensive_field'
            : fid === 'restorative_reagents'
              ? 'restorative_reagents'
              : fid === 'steel_defender'
                ? 'steel_defender'
                : null)
  if (!poolId) {
    return {
      ok: false,
      resources: input.resources,
      feedLineRu: '',
      message: 'Это умение без автотраты пула.',
    }
  }
  const pool =
    (input.resourceId
      ? input.resources.find((row) => row.id === input.resourceId)
      : null) ?? findArtificerPool2014(input.resources, poolId, input.classEntryId)
  if (!pool) {
    return {
      ok: false,
      resources: input.resources,
      feedLineRu: '',
      message: 'Пул не найден',
    }
  }
  if (input.refund) {
    if (pool.used <= 0) {
      return {
        ok: false,
        resources: input.resources,
        feedLineRu: '',
        message: 'Нечего возвращать',
      }
    }
    const next = input.resources.map((row) =>
      row.id === pool.id ? clampResource({ ...row, used: Math.max(0, row.used - 1) }) : row,
    )
    return { ok: true, resources: next, feedLineRu: `${pool.name}: возврат` }
  }
  if (pool.used >= pool.max) {
    return {
      ok: false,
      resources: input.resources,
      feedLineRu: '',
      message: 'Нет использований',
    }
  }
  const next = input.resources.map((row) =>
    row.id === pool.id ? clampResource({ ...row, used: Math.min(row.max, row.used + 1) }) : row,
  )
  return {
    ok: true,
    resources: next,
    feedLineRu: `${pool.name}: потрачено`,
  }
}

export const ELIXIR_EFFECTS_2014 = [
  { id: 'healing', nameRu: 'Лечение (2к4 + Инт)', b06: 'experimental_elixir_healing' },
  { id: 'swiftness', nameRu: 'Стремительность (+10 фт, 1 ч)', b06: 'experimental_elixir_swiftness' },
  { id: 'resilience', nameRu: 'Устойчивость (+1 КД, 10 мин)', b06: 'experimental_elixir_resilience' },
  { id: 'boldness', nameRu: 'Смелость (+1к4, 1 мин)', b06: 'experimental_elixir_boldness' },
  { id: 'flight', nameRu: 'Полёт (10 фт, 10 мин)', b06: 'experimental_elixir_flight' },
  { id: 'transformation', nameRu: 'Трансформация (10 мин)', b06: 'experimental_elixir_transformation' },
] as const

export type ElixirEffect2014 = (typeof ELIXIR_EFFECTS_2014)[number]['id']

export function spellStoringMaxUses(intScore: number): number {
  const mod = Math.floor((intScore - 10) / 2)
  return Math.max(2, mod * 2)
}

export function readSpellStoringSpell(
  picks: FeaturePicksState,
  classEntryId: string,
): string {
  return (
    getFeaturePick(picks, classEntryId, 'spell_storing_spell') ||
    getFeaturePick(picks, classEntryId, 'spell_storing_item_spell') ||
    ''
  ).trim()
}

export function readSpellStoringItemId(
  picks: FeaturePicksState,
  classEntryId: string,
): string {
  return (
    getFeaturePick(picks, classEntryId, 'spell_storing_item_id') ||
    getFeaturePick(picks, classEntryId, 'spell_storing_target_item') ||
    ''
  ).trim()
}

export function writeSpellStoringPicks(
  picks: FeaturePicksState,
  classEntryId: string,
  spellId: string,
  itemId: string,
): FeaturePicksState {
  let next = setFeaturePick(picks, classEntryId, 'spell_storing_spell', spellId)
  next = setFeaturePick(next, classEntryId, 'spell_storing_item_id', itemId)
  return next
}

export function arcaneJoltDice(artificerLevel: number): string {
  return Math.floor(artificerLevel) >= 15 ? '4d6' : '2d6'
}

export function rollArcaneJolt(
  artificerLevel: number,
  mode: 'damage' | 'heal',
  rng = Math.random,
): { total: number; expr: string; feedLineRu: string } {
  const expr = arcaneJoltDice(artificerLevel)
  const total = rollDiceNotation(expr, rng)
  const label = mode === 'heal' ? 'лечение' : 'силовой урон'
  return {
    total,
    expr,
    feedLineRu: `Магический импульс: ${expr} ${label} = ${total}`,
  }
}

export function cannonModeLabel(mode: string): string {
  const key = mode.trim().toLowerCase()
  if (key === 'flamethrower') return 'Огнемёт'
  if (key === 'force_ballista') return 'Силовая баллиста'
  if (key === 'protector') return 'Защитник'
  return mode
}

export function cannonActionSummary(input: {
  mode: string
  artificerLevel: number
  intMod: number
  proficiencyBonus: number
}): string {
  const mode = input.mode.trim().toLowerCase()
  const pb = Math.max(2, input.proficiencyBonus)
  const intM = Math.floor(input.intMod)
  const dice = input.artificerLevel >= 9 ? '3d8' : '2d8'
  const dc = 8 + intM + pb
  if (mode === 'flamethrower') {
    return `Огнемёт: конус 15 фт, спас Ловк. Сл ${dc}, ${dice} огнём`
  }
  if (mode === 'force_ballista') {
    return `Баллиста: +${pb + intM} к атаке, ${dice} силовым, отталкивание 5 фт`
  }
  return `Защитник: 1к8+${intM} временных хитов союзнику в 10 фт`
}

export function armorerModelRu(picks: FeaturePicksState, classEntryId: string): string {
  const model = readArmorModelPick(picks, classEntryId)
  if (model === 'guardian' || model.includes('страж')) return 'Страж'
  if (model === 'infiltrator' || model.includes('лазут') || model.includes('диверс')) {
    return 'Диверсант'
  }
  return model ? model : 'не выбрано'
}