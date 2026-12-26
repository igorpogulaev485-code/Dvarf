/**
 * Pact of the Blade: create a pact weapon in an empty hand, or bind a magic weapon.
 * The attack card is the combat row; the feature pick is the source of truth.
 */

import { getFeaturePick, getFeaturePickList, type FeaturePicksState } from '../../shared/dnd/featurePicks'
import {
  pactBladeFormById,
  type PactBladeForm,
} from '../../shared/dnd/pack04SorcererWarlock'
import { HEX_WARRIOR_WEAPON_PICK } from '../../shared/dnd/warlock2014Features'
import type { InventoryItem } from './inventory'
import type { WeaponAttack } from './AttacksPanel'
import { isWarlockClassName, getPactBoonId } from './pactTomeEffects'

function resolvePactBound(raw: string, inventory: InventoryItem[]): {
  displayName: string
  inventoryItemId: string | null
  magicBonus: number | null
} {
  const trimmed = raw.trim()
  if (trimmed.startsWith('item:')) {
    const id = trimmed.slice('item:'.length)
    const row = inventory.find((item) => item.id === id)
    if (!row) return { displayName: trimmed, inventoryItemId: id, magicBonus: null }
    const bonus =
      typeof row.magic_bonus === 'number' && Number.isFinite(row.magic_bonus)
        ? row.magic_bonus
        : null
    return { displayName: row.name, inventoryItemId: row.id, magicBonus: bonus }
  }
  return { displayName: trimmed, inventoryItemId: null, magicBonus: null }
}

export function pactBladeAttackId(classEntryId: string): string {
  return `pact-blade:${classEntryId}`
}

export function isPactBladeAttack(attack: Pick<WeaponAttack, 'id'>): boolean {
  return attack.id.startsWith('pact-blade:')
}

function attackFromForm(input: {
  classEntryId: string
  form: PactBladeForm
  boundName: string
  hexblade: boolean
  improvedPact: boolean
  thirstingBlade: boolean
  boundMagicBonus?: number | null
  inventoryItemId?: string | null
  existing?: WeaponAttack
}): WeaponAttack {
  const bound = input.boundName.trim()
  const name = bound
    ? `${bound} · договор`
    : `${input.form.nameRu} · договор`
  const magicBonus =
    input.boundMagicBonus != null
      ? input.boundMagicBonus
      : input.improvedPact
        ? 1
        : null
  return {
    ...(input.existing ?? {
      id: pactBladeAttackId(input.classEntryId),
      catalog_id: null,
      source_kind: 'class',
      ability: 'str',
      is_proficient: true,
      damage: input.form.damage,
      damage_type: input.form.damageType,
    }),
    id: pactBladeAttackId(input.classEntryId),
    name,
    catalog_id: null,
    source_kind: 'class',
    ability: input.hexblade ? 'cha' : input.form.finesse ? 'dex' : 'str',
    is_proficient: true,
    damage: input.form.damage,
    damage_type: input.form.damageType,
    magic_bonus: magicBonus,
    qty: input.thirstingBlade ? 2 : 1,
    held: true,
    inventory_item_id: input.inventoryItemId ?? null,
  }
}

export function syncPactBladeAttack(input: {
  weapons: WeaponAttack[]
  featurePicks: FeaturePicksState
  classes: Array<{ id: string; name: string; level: number; subclass_name?: string }>
  subclassSlugByEntryId?: Record<string, string | null | undefined>
  inventoryItems?: InventoryItem[]
}): { weapons: WeaponAttack[]; changed: boolean } {
  const managed = new Set<string>()
  let weapons = [...input.weapons]
  let changed = false

  for (const row of input.classes) {
    if (!isWarlockClassName(row.name) || row.level < 3) continue
    const id = pactBladeAttackId(row.id)
    managed.add(id)
    const active = getPactBoonId(input.featurePicks, row.id) === 'blade'
    const formId = getFeaturePick(input.featurePicks, row.id, 'pact_blade_form')
    const boundRaw = getFeaturePick(input.featurePicks, row.id, 'pact_blade_bound') ?? ''
    const boundResolved = resolvePactBound(boundRaw, input.inventoryItems ?? [])
    const bound = boundResolved.displayName
    const form = pactBladeFormById(formId)
    const knownInvocations = new Set(
      getFeaturePickList(input.featurePicks, row.id, 'eldritch_invocations'),
    )
    const improvedPact = knownInvocations.has('improved_pact_weapon')
    const thirstingBlade =
      knownInvocations.has('thirsting_blade') && row.level >= 5
    const existing = weapons.find((attack) => attack.id === id)
    if (!active || !form) {
      if (existing) {
        weapons = weapons.filter((attack) => attack.id !== id)
        changed = true
      }
      continue
    }
    const subclass = (input.subclassSlugByEntryId?.[row.id] || row.subclass_name || '')
      .toLowerCase()
    const hexblade =
      subclass.includes('hexblade') ||
      subclass.includes('hex') ||
      subclass.includes('хекс') ||
      subclass.includes('клинок')
    const hexWeapon = getFeaturePick(input.featurePicks, row.id, HEX_WARRIOR_WEAPON_PICK) ?? ''
    const useCha =
      hexblade &&
      (Boolean(hexWeapon.trim()) || Boolean(bound.trim()) || active)
    const next = attackFromForm({
      classEntryId: row.id,
      form,
      boundName: bound,
      hexblade: useCha,
      improvedPact,
      thirstingBlade,
      boundMagicBonus: boundResolved.magicBonus,
      inventoryItemId: boundResolved.inventoryItemId,
      existing,
    })
    if (
      !existing ||
      existing.name !== next.name ||
      existing.damage !== next.damage ||
      existing.damage_type !== next.damage_type ||
      existing.ability !== next.ability ||
      existing.magic_bonus !== next.magic_bonus ||
      existing.qty !== next.qty ||
      existing.inventory_item_id !== next.inventory_item_id ||
      existing.held !== true
    ) {
      changed = true
      weapons = [...weapons.filter((attack) => attack.id !== id), next]
    }
  }

  const orphans = weapons.filter(
    (attack) => isPactBladeAttack(attack) && !managed.has(attack.id),
  )
  if (orphans.length) {
    const drop = new Set(orphans.map((attack) => attack.id))
    weapons = weapons.filter((attack) => !drop.has(attack.id))
    changed = true
  }

  if (!changed) return { weapons: input.weapons, changed: false }
  return { weapons, changed: true }
}
