/** Pure spellcasting helpers — sheet now, party frame later. */

export type SpellcastingAbility = 'int' | 'wis' | 'cha'

/** Racial grants may use Constitution or Dexterity. Class casting stays int/wis/cha. */
export type RacialSpellAbility = SpellcastingAbility | 'con' | 'dex'

export const SPELLCASTING_ABILITIES: SpellcastingAbility[] = ['int', 'wis', 'cha']

export const SPELLCASTING_ABILITY_LABELS: Record<SpellcastingAbility, string> = {
  int: 'ИНТ',
  wis: 'МУД',
  cha: 'ХАР',
}

export const RACIAL_SPELL_ABILITY_LABELS: Record<RacialSpellAbility, string> = {
  ...SPELLCASTING_ABILITY_LABELS,
  con: 'ТЕЛ',
  dex: 'ЛОВ',
}

export type SpellSlotState = {
  max: number
  used: number
  /**
   * Extra slots created by Flexible Casting (PHB).
   * Included in `max`; removed on a long rest.
   */
  flexible?: number
}

export function isSpellcastingAbility(value: unknown): value is SpellcastingAbility {
  return value === 'int' || value === 'wis' || value === 'cha'
}

export function isRacialSpellAbility(value: unknown): value is RacialSpellAbility {
  return isSpellcastingAbility(value) || value === 'con' || value === 'dex'
}

export function racialSpellAbilityLabel(ability: RacialSpellAbility): string {
  return RACIAL_SPELL_ABILITY_LABELS[ability]
}

export function spellSaveDc(abilityMod: number, proficiencyBonus: number): number {
  return 8 + proficiencyBonus + abilityMod
}

export function spellAttackBonus(abilityMod: number, proficiencyBonus: number): number {
  return proficiencyBonus + abilityMod
}

export function clampSlot(slot: SpellSlotState): SpellSlotState {
  const max = Math.max(0, Math.floor(slot.max))
  const used = Math.min(max, Math.max(0, Math.floor(slot.used)))
  const flexible = Math.min(max, Math.max(0, Math.floor(slot.flexible ?? 0)))
  if (flexible > 0) return { max, used, flexible }
  return { max, used }
}

/**
 * Temporary extra slot (Flexible Casting / Nature Magician).
 * Counted in `max` via `flexible`; removed on a long rest.
 * Default max circle 5 (sorcerer Flexible Casting); pass `maxCircle: 9` for
 * Archdruid Nature Magician (2 levels per Wild Shape use, up to 8).
 */
export function addFlexibleSpellSlot(
  slots: Record<string, SpellSlotState>,
  level: number,
  options?: { maxCircle?: number },
): Record<string, SpellSlotState> | null {
  const circle = Math.floor(level)
  const maxCircle = Math.max(1, Math.min(9, Math.floor(options?.maxCircle ?? 5)))
  if (circle < 1 || circle > maxCircle) return null
  const key = String(circle)
  const current = clampSlot(slots[key] ?? { max: 0, used: 0 })
  return {
    ...slots,
    [key]: clampSlot({
      max: current.max + 1,
      used: current.used,
      flexible: (current.flexible ?? 0) + 1,
    }),
  }
}

/** Pip index click: free from this pip, or spend up to this pip inclusive. */
export function slotUsedAfterPipClick(currentUsed: number, pipIndex: number): number {
  if (pipIndex < currentUsed) return pipIndex
  return pipIndex + 1
}

export function levelLabel(level: number): string {
  if (level <= 0) return 'Заговоры'
  return `${level}-й уровень`
}

/** Cantrips are always available; leveled spells need prepare. */
export function countsTowardPrepareLimit(level: number): boolean {
  return level > 0
}

export function slotsRemaining(slot: SpellSlotState | undefined): number {
  if (!slot) return 0
  const clamped = clampSlot(slot)
  return Math.max(0, clamped.max - clamped.used)
}

export function canSpendSlot(
  slots: Record<string, SpellSlotState>,
  level: number,
): boolean {
  if (level <= 0) return true
  return slotsRemaining(slots[String(level)]) > 0
}

/** Slot levels ≥ spell level that still have remaining uses (upcast / same-level). */
export function availableCastSlotLevels(
  slots: Record<string, SpellSlotState>,
  spellLevel: number,
): number[] {
  if (spellLevel <= 0) return []
  const min = Math.max(1, Math.floor(spellLevel))
  const levels: number[] = []
  for (let level = min; level <= 9; level += 1) {
    if (slotsRemaining(slots[String(level)]) > 0) levels.push(level)
  }
  return levels
}

/** Spend one slot at `level` (1–9). Cantrips are a no-op success. */
export function spendSpellSlot(
  slots: Record<string, SpellSlotState>,
  level: number,
): { ok: true; slots: Record<string, SpellSlotState> } | { ok: false; reason: 'no_slot' } {
  if (level <= 0) {
    return { ok: true, slots }
  }
  const key = String(level)
  const current = clampSlot(slots[key] ?? { max: 0, used: 0 })
  if (current.max <= 0 || current.used >= current.max) {
    return { ok: false, reason: 'no_slot' }
  }
  return {
    ok: true,
    slots: {
      ...slots,
      [key]: clampSlot({
        max: current.max,
        used: current.used + 1,
        flexible: current.flexible,
      }),
    },
  }
}

export type PactSlotState = {
  max: number
  used: number
  level: number
}

export function clampPactSlots(pact: PactSlotState): PactSlotState {
  const max = Math.max(0, Math.floor(pact.max))
  const level = Math.max(1, Math.min(9, Math.floor(pact.level || 1)))
  const used = Math.min(max, Math.max(0, Math.floor(pact.used)))
  return { max, used, level }
}

/** 2014 warlock: leveled cast uses a pact slot if spell level ≤ pact level. */
export function canSpendPactSlot(pact: PactSlotState | null, spellLevel: number): boolean {
  if (!pact || spellLevel <= 0) return false
  const clamped = clampPactSlots(pact)
  return clamped.max > 0 && clamped.used < clamped.max && spellLevel <= clamped.level
}

export function spendPactSlot(
  pact: PactSlotState,
): { ok: true; pact: PactSlotState } | { ok: false; reason: 'no_slot' } {
  const clamped = clampPactSlots(pact)
  if (clamped.max <= 0 || clamped.used >= clamped.max) {
    return { ok: false, reason: 'no_slot' }
  }
  return { ok: true, pact: { ...clamped, used: clamped.used + 1 } }
}

export function canCastLeveledSpell(
  slots: Record<string, SpellSlotState>,
  pact: PactSlotState | null,
  spellLevel: number,
): boolean {
  if (spellLevel <= 0) return true
  return (
    canSpendPactSlot(pact, spellLevel) || availableCastSlotLevels(slots, spellLevel).length > 0
  )
}
