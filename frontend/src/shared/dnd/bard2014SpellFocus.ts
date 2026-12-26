/**
 * PHB 2014 bard spellcasting focus: musical instrument; College of Swords — melee weapon.
 */

import { findWeaponPreset } from './weaponPresets'
import { resolveWeaponExtraName } from '../../features/characters/weaponProficiencyExtras'
import type { SpellToolingItem } from '../../features/characters/spellFocus'
import { itemCountsAsSpellFocus, resolveSpellTooling } from '../../features/characters/spellFocus'
import type { MaterialInventoryItem } from '../../features/characters/spellMaterials'

const MUSICAL_RE =
  /лютн|флейт|барабан|волынк|ситар|цитр|рожок|виолончел|скрипк|арф|ксилоф|пан.?флейт|наб\.?\s*барабан|бубен|lute|flute|drum|bagpipe|horn|lyre|mandolin|dulcimer|viol|musical\s*instrument|музыкальн\p{L}*\s+инструмент/iu

const RANGED_WEAPON_RE =
  /лук|арбалет|дротик|пращ|пистол|ружь|bow|crossbow|dart|sling|firearm|gun|метательн/i

function isMeleeWeaponName(name: string): boolean {
  const n = name.trim()
  if (!n || RANGED_WEAPON_RE.test(n)) return false
  const preset = findWeaponPreset(n)
  if (preset?.ranged) return false
  return true
}

export function inventoryItemIsMusicalInstrument(item: SpellToolingItem): boolean {
  const slug = (item.catalog_slug ?? '').toLowerCase()
  if (slug.includes('instrument')) return true
  if (item.item_category === 'tool' && MUSICAL_RE.test(item.name)) return true
  return MUSICAL_RE.test(item.name)
}

export function bardHasInstrumentFocus(
  items: MaterialInventoryItem[],
  toolNames: string[],
): boolean {
  for (const item of items) {
    if ((item.qty ?? 1) <= 0) continue
    const tooling = item as SpellToolingItem
    if (resolveSpellTooling(tooling) === 'focus' || itemCountsAsSpellFocus(tooling)) return true
    if (inventoryItemIsMusicalInstrument(tooling)) return true
  }
  for (const tool of toolNames) {
    if (MUSICAL_RE.test(tool)) return true
  }
  return false
}

export function bardHasSwordsWeaponFocus(items: MaterialInventoryItem[]): boolean {
  for (const item of items) {
    if ((item.qty ?? 1) <= 0) continue
    if (!item.equipped) continue
    if (item.armor_kind === 'shield') continue
    const name = item.name.trim()
    if (!isMeleeWeaponName(name)) continue
    const preset = findWeaponPreset(name)
    if (preset?.group === 'simple' || preset?.group === 'martial') return true
    const resolved = resolveWeaponExtraName(name)
    if (resolved && findWeaponPreset(resolved)) return true
  }
  return false
}

export function bard2014MaterialFocusOk(input: {
  classSlug: string | null | undefined
  subclassSlug: string | null | undefined
  material: string | undefined
  items: MaterialInventoryItem[]
  toolNames: string[]
}): boolean {
  const slug = (input.classSlug ?? '').trim().toLowerCase()
  if (slug !== 'bard') return false
  if (input.material === undefined) return false
  if (bardHasInstrumentFocus(input.items, input.toolNames)) return true
  const sub = (input.subclassSlug ?? '').trim().toLowerCase()
  if (sub === 'college_of_swords' && bardHasSwordsWeaponFocus(input.items)) return true
  return false
}