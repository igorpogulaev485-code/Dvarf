/**
 * T-C27 A: warn when a druid equips metallic armor or shield; equipping still allowed.
 */

import type { ArmorKind } from './armor'

const DRUID_METAL_ARMOR_WARNING_RU =
  'Друиды не носят металлические доспехи и щиты (обет; на столе можно надеть).'

export function druidMetalArmorWarningRu(): string {
  return DRUID_METAL_ARMOR_WARNING_RU
}

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
}

/** Wooden / hide / leather druid kits — no warning. */
export function inventoryItemIsMetallicForDruid(input: {
  armorKind: ArmorKind | null | undefined
  name: string
  notes?: string | null
}): boolean {
  const kind = input.armorKind
  if (!kind || kind === 'none') return false
  const name = normalizeName(input.name)
  const notes = normalizeName(input.notes ?? '')

  if (kind === 'shield') {
    if (notes.includes('деревян') || name.includes('деревян')) return false
    return true
  }
  if (kind === 'heavy') return true
  if (kind === 'medium') {
    if (
      name.includes('шкурн') ||
      name.includes('hide') ||
      notes.includes('шкурн')
    ) {
      return false
    }
    return true
  }
  return false
}

export function sheetHasDruid2014(classes: Array<{ name: string; level: number }>): boolean {
  return classes.some(
    (row) => row.level > 0 && /друид|druid/i.test(row.name),
  )
}