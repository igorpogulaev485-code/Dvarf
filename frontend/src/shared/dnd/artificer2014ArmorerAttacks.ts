/**
 * UIAR-16: Arcane Armor weapon attacks on Play Desk (2014 armorer).
 */

import type { ClassLevelEntry } from './classLevels'
import type { FeaturePicksState } from './featurePicks'
import { readArmorModelPick } from './artificer2014Features'
import type { WeaponAttack } from '../../features/characters/AttacksPanel'

function artificerEntry(
  classes: ClassLevelEntry[],
  subclassSlugByEntryId: Record<string, string | undefined>,
): { entry: ClassLevelEntry; subclass: string } | null {
  for (const row of classes) {
    const name = (row.name || '').toLowerCase()
    if (!name.includes('изобретат') && !name.includes('artificer')) continue
  const sub =
      (subclassSlugByEntryId[row.id] || row.subclass_catalog_id || row.subclass_name || '')
        .trim()
        .toLowerCase()
    if (sub.includes('armorer') || sub.includes('бронник')) {
      return { entry: row, subclass: sub }
    }
  }
  return null
}

function wearingBodyArmor(items: Array<{ equipped?: boolean; armor_kind?: string | null }>): boolean {
  return items.some(
    (row) =>
      row.equipped &&
      row.armor_kind &&
      row.armor_kind !== 'none' &&
      row.armor_kind !== 'shield',
  )
}

export function artificer2014ArmorerAttacks(input: {
  classes: ClassLevelEntry[]
  subclassSlugByEntryId: Record<string, string | undefined>
  featurePicks: FeaturePicksState
  inventoryItems: Array<{ equipped?: boolean; armor_kind?: string | null }>
  intScore: number
  proficiencyBonus: number
}): WeaponAttack[] {
  const hit = artificerEntry(input.classes, input.subclassSlugByEntryId)
  if (!hit || hit.entry.level < 3) return []
  if (!wearingBodyArmor(input.inventoryItems)) return []
  const model = readArmorModelPick(input.featurePicks, hit.entry.id)
  if (!model) return []
  const out: WeaponAttack[] = []
  if (model === 'guardian' || model.includes('страж') || model.includes('guardian')) {
    out.push({
      id: `armorer-thunder-${hit.entry.id}`,
      name: 'Громовые перчатки',
      catalog_id: null,
      source_kind: 'class',
      ability: 'int',
      is_proficient: true,
      damage: '1d8',
      damage_type: 'звук',
      held: true,
    })
  }
  if (model === 'infiltrator' || model.includes('лазут') || model.includes('infiltr') || model.includes('диверс')) {
    out.push({
      id: `armorer-lightning-${hit.entry.id}`,
      name: 'Молниевый пусковой',
      catalog_id: null,
      source_kind: 'class',
      ability: 'int',
      is_proficient: true,
      damage: '1d6',
      damage_type: 'молния',
      held: true,
    })
  }
  return out
}