/**
 * UIAR-06: mirror active infusions onto inventory (marks + replicate copies).
 */

import { infusionById, parseReplicateItemRef, replicateItemBySlug } from './artificerInfusions'
import {
  listActiveInfusionBindings,
  type ActiveInfusionBinding,
} from './infusionsActive'
import type { FeaturePicksState } from './featurePicks'
import type { ClassLevelEntry } from './classLevels'

export type InventoryRowLike = {
  id: string
  name: string
  qty: number
  equipped?: boolean
  notes: string
  requires_attunement?: boolean
  catalog_slug?: string | null
}

const MARK_PREFIX = 'инфузия:'

function bindingKey(binding: ActiveInfusionBinding): string {
  return [
    binding.infusionId,
    binding.itemId ?? '',
    binding.replicateItemSlug ?? '',
  ].join('|')
}

function replicateItemId(slug: string, key: string): string {
  const safe = key.replace(/[|]/g, '-')
  return `replicate-${slug}-${safe}`
}

function infusionLabel(binding: ActiveInfusionBinding): string {
  const def = infusionById(binding.infusionId)
  if (def?.replicate && binding.replicateItemSlug) {
    const item = replicateItemBySlug(binding.replicateItemSlug)
    return item ? `Копия: ${item.nameRu}` : `Копия ${binding.replicateItemSlug}`
  }
  return def?.nameRu ?? binding.infusionId
}

function appendNote(notes: string, label: string): string {
  const base = (notes ?? '').trim()
  const mark = `${MARK_PREFIX} ${label}`
  if (base.includes(label) && base.includes(MARK_PREFIX)) return base
  return base ? `${base} · ${mark}` : mark
}

function stripInfusionNotes(notes: string): string {
  return (notes ?? '')
    .split('·')
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith(MARK_PREFIX))
    .join(' · ')
}

function isArtificer(row: ClassLevelEntry): boolean {
  const n = (row.name || '').toLowerCase()
  return n.includes('изобретат') || n.includes('artificer')
}

export function syncArtificer2014InfusionInventory(input: {
  classes: ClassLevelEntry[]
  featurePicks: FeaturePicksState
  items: InventoryRowLike[]
}): InventoryRowLike[] {
  const bindings: ActiveInfusionBinding[] = []
  for (const row of input.classes) {
    if (!isArtificer(row)) continue
    bindings.push(...listActiveInfusionBindings(input.featurePicks, row.id))
  }
  const selfBindings = bindings.filter((b) => b.target === 'self')
  const activeKeys = new Set(selfBindings.map(bindingKey))

  let items = input.items.map((item) => {
    const onItem = selfBindings.find((b) => b.itemId === item.id)
    if (!onItem) {
      if (item.id.startsWith('replicate-') || item.catalog_slug?.startsWith('replicate:')) {
        const keyFromSlug = item.catalog_slug?.slice('replicate:'.length)
        const still = selfBindings.some(
          (b) =>
            b.replicateItemSlug === keyFromSlug ||
            replicateItemId(b.replicateItemSlug ?? '', bindingKey(b)) === item.id,
        )
        return still ? item : null
      }
      if (!(item.notes ?? '').includes(MARK_PREFIX)) return item
      const stillMarked = selfBindings.some((b) => b.itemId === item.id)
      if (stillMarked) return item
      return { ...item, notes: stripInfusionNotes(item.notes) }
    }
    return {
      ...item,
      notes: appendNote(item.notes ?? '', infusionLabel(onItem)),
    }
  }).filter((row): row is InventoryRowLike => row != null)

  for (const binding of selfBindings) {
    const parsed = parseReplicateItemRef(binding.infusionId)
    if (!parsed?.slug) continue
    const rep = replicateItemBySlug(parsed.slug)
    if (!rep) continue
    const key = bindingKey(binding)
    const id = replicateItemId(parsed.slug, key)
    if (binding.itemId) continue
    if (items.some((row) => row.id === id)) continue
    items.push({
      id,
      name: rep.nameRu,
      qty: 1,
      equipped: false,
      notes: appendNote('', infusionLabel(binding)),
      requires_attunement: rep.attune,
      catalog_slug: `replicate:${parsed.slug}`,
    })
    binding.itemId = id
  }

  // Drop orphaned replicate rows
  items = items.filter((row) => {
    if (!row.id.startsWith('replicate-')) return true
    return selfBindings.some(
      (b) =>
        replicateItemId(b.replicateItemSlug ?? '', bindingKey(b)) === row.id ||
        b.itemId === row.id,
    )
  })

  void activeKeys
  return items
}