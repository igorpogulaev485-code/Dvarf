/** Sync class-feature pools into sheet.resources (H3). */

import { classCasterDef } from './casterProgression'
import type { SheetResource } from './rest'
import { clampResource } from './rest'
import {
  knownRuneIds,
  runeChargesAtLevel,
  runeLabelRu,
} from './fighterArchetypeGrants'
import type { FeaturePicksState } from './featurePicks'
import {
  proficiencyBonusForTotalLevel,
  recoverPoolId,
  resolveClassFeatureSlug,
  resourceIsUnlimited,
  type AbilityScoreKey,
  type UnlockedFeature,
} from './classFeatures'

function abilityModifierFromScore(score: number): number {
  return Math.floor((Math.max(1, Math.floor(score)) - 10) / 2)
}

export const FEATURE_RESOURCE_PREFIX = 'feat:'

export type DesiredFeatureResource = {
  id: string
  name: string
  max: number
  reset: SheetResource['reset']
  /** spend = used counts expended; stock = used counts current holdings */
  track: 'spend' | 'stock'
  /** When unlocked at this level, grant 1 stock on long rest if empty. */
  grantStockOnLongRestIfEmpty?: boolean
  /** P24-M02B-rogue tokens: on long rest refill stock up to this floor (usually 2). */
  longRestStockFloor?: number
  /** When a stock pool is first created, start with this many holdings. */
  initialStock?: number
  /** Class slug for display disambiguation (e.g. cleric vs paladin Channel Divinity). */
  classSlug?: string
  /** Russian class label used when the same pool name appears on two classes. */
  classLabelRu?: string
  /** PHB rage at 20: the pool does not run out. */
  unlimited?: boolean
  /** Explicit hot-bar visibility (shortcuts with unlimited). */
  onHot?: boolean
  /** P24-M02a: regain N uses on short rest while reset stays long (Second Wind). */
  shortRestRegain?: number
}

export function isFeatureManagedResourceId(id: string): boolean {
  return id.startsWith(FEATURE_RESOURCE_PREFIX)
}

export function featureResourceId(
  classSlug: string,
  poolId: string,
  classEntryId: string,
): string {
  return `${FEATURE_RESOURCE_PREFIX}${classSlug}:${poolId}:${classEntryId}`
}

/** `feat:{classSlug}:{poolId}:{classEntryId}` — pool id may contain underscores, not colons. */
export function parseFeatureResourceId(
  id: string,
): { classSlug: string; poolId: string; classEntryId: string } | null {
  if (!id.startsWith(FEATURE_RESOURCE_PREFIX)) return null
  const rest = id.slice(FEATURE_RESOURCE_PREFIX.length)
  const first = rest.indexOf(':')
  const last = rest.lastIndexOf(':')
  if (first <= 0 || last <= first) return null
  return {
    classSlug: rest.slice(0, first),
    poolId: rest.slice(first + 1, last),
    classEntryId: rest.slice(last + 1),
  }
}

function classLabelRuForSlug(classSlug: string, fallbackName: string): string {
  return classCasterDef(classSlug)?.labelRu || fallbackName.trim() || classSlug
}

/**
 * When two classes share the same pool label (e.g. «Божественный канал»),
 * prefix with the class name: «Жрец · Божественный канал».
 */
export function disambiguateFeatureResourceNames(
  rows: DesiredFeatureResource[],
): DesiredFeatureResource[] {
  const byName = new Map<string, DesiredFeatureResource[]>()
  for (const row of rows) {
    const key = row.name.trim().toLowerCase()
    if (!key) continue
    const list = byName.get(key)
    if (list) list.push(row)
    else byName.set(key, [row])
  }

  const renameIds = new Set<string>()
  for (const group of byName.values()) {
    if (group.length < 2) continue
    const slugs = new Set(
      group.map((row) => row.classSlug || '').filter(Boolean),
    )
    if (slugs.size < 2) continue
    for (const row of group) renameIds.add(row.id)
  }

  if (renameIds.size === 0) return rows

  return rows.map((row) => {
    if (!renameIds.has(row.id)) return row
    const label = row.classLabelRu?.trim()
    if (!label) return row
    const base = row.name.trim()
    if (!base || base.startsWith(`${label} ·`)) return row
    return { ...row, name: `${label} · ${base}` }
  })
}

export function desiredResourcesFromFeatures(input: {
  features: UnlockedFeature[]
  characterLevel: number
  abilities?: Partial<Record<AbilityScoreKey, number>>
  classSlugByEntryId?: Record<string, string | null | undefined>
  /** Rune Knight: one short-rest pool per known rune. */
  featurePicks?: FeaturePicksState
}): DesiredFeatureResource[] {
  const pb = proficiencyBonusForTotalLevel(input.characterLevel)
  const byId = new Map<string, DesiredFeatureResource>()

  for (const feature of input.features) {
    const classSlug =
      input.classSlugByEntryId?.[feature.classEntryId] ||
      resolveClassFeatureSlug(feature.className) ||
      'class'
    const classLabelRu = classLabelRuForSlug(classSlug, feature.className)
    // TCE Rune Knight: each known rune has its own charges (1, then 2 at 15).
    if (feature.id === 'rune_carver' && input.featurePicks) {
      const charges = runeChargesAtLevel(feature.classLevel)
      for (const runeId of knownRuneIds(input.featurePicks, feature.classEntryId)) {
        const label = runeLabelRu(runeId)
        if (!label) continue
        const runePoolId = featureResourceId(classSlug, runeId, feature.classEntryId)
        if (byId.has(runePoolId)) continue
        byId.set(runePoolId, {
          id: runePoolId,
          name: `Руна: ${label}`,
          max: charges,
          reset: 'short',
          track: 'spend',
          classSlug,
          classLabelRu,
        })
      }
    }
    const resource = feature.resource
    if (!resource?.pool_id) continue
    const id = featureResourceId(classSlug, resource.pool_id, feature.classEntryId)

    let max: number
    if (resource.uses_from === 'twice_proficiency_bonus') {
      max = pb * 2
    } else if (resource.uses_from === 'proficiency_bonus') {
      max = pb
    } else if (resource.uses_from === 'ability_modifier') {
      const key = resource.ability ?? 'wis'
      const score = input.abilities?.[key]
      max =
        typeof score === 'number'
          ? Math.max(1, abilityModifierFromScore(score))
          : feature.resourceUses ?? Math.max(1, resource.uses || 1)
    } else if (resource.uses_from === 'one_plus_ability_modifier') {
      const key = resource.ability ?? 'cha'
      const score = input.abilities?.[key]
      max =
        typeof score === 'number'
          ? Math.max(1, 1 + abilityModifierFromScore(score))
          : feature.resourceUses ?? Math.max(1, resource.uses || 1)
    } else if (resource.uses_from === 'twice_class_level_plus_ability') {
      const key = resource.ability ?? 'int'
      const score = input.abilities?.[key]
      const mod = typeof score === 'number' ? abilityModifierFromScore(score) : 0
      max = Math.max(0, feature.classLevel * 2 + mod)
    } else if (resource.uses_from === 'class_level') {
      max = Math.max(0, feature.classLevel)
    } else {
      // fixed / scale_uses (Lay on Hands, HDP daily, Channel Divinity, …)
      let uses = feature.resourceUses ?? resource.uses
      if (resource.scale_uses) {
        for (const [lvlRaw, value] of Object.entries(resource.scale_uses)) {
          const lvl = Number(lvlRaw)
          if (!Number.isFinite(lvl) || lvl > feature.classLevel) continue
          if (value > uses) uses = value
        }
      }
      max = uses
    }

    const unlimited = resourceIsUnlimited(resource, feature.classLevel)
    const next: DesiredFeatureResource = {
      id,
      name: resource.pool_name_ru || feature.name_ru,
      max: Math.max(0, Math.floor(max)),
      unlimited,
      reset:
        resource.recharge === 'short_rest'
          ? 'short'
          : resource.recharge === 'manual'
            ? 'manual'
            : 'long',
      track: resource.track === 'stock' ? 'stock' : 'spend',
      grantStockOnLongRestIfEmpty: Boolean(resource.grant_stock_on_long_rest_if_empty),
      classSlug,
      classLabelRu,
    }

    if (resource.alt_pools) {
      for (const alt of resource.alt_pools) {
        const altId = featureResourceId(classSlug, alt.pool_id, feature.classEntryId)
        if (byId.has(altId)) continue
        byId.set(altId, {
          id: altId,
          name: alt.pool_name_ru,
          max: Math.max(1, Math.floor(alt.uses)),
          reset: next.reset,
          track: 'spend',
          classSlug,
          classLabelRu,
        })
      }
    }

    const prev = byId.get(id)
    if (resource.show_on_hot) {
      const hotId = featureResourceId(
        classSlug,
        `hot_${feature.id}`,
        feature.classEntryId,
      )
      if (!byId.has(hotId)) {
        byId.set(hotId, {
          id: hotId,
          name: feature.name_ru,
          max: 1,
          unlimited: true,
          onHot: true,
          reset: 'short',
          track: 'spend',
          classSlug,
          classLabelRu,
        })
      }
    }

    if (prev) {
      byId.set(id, {
        ...prev,
        // Prefer explicit pool label; keep higher max; OR the long-rest grant flag.
        // Prefer shorter reset (Font of Inspiration: long → short at L5).
        name: resource.pool_name_ru || prev.name,
        max: Math.max(prev.max, next.max),
        unlimited: Boolean(prev.unlimited || next.unlimited),
        reset:
          prev.reset === 'short' || next.reset === 'short'
            ? 'short'
            : prev.reset === 'manual' || next.reset === 'manual'
              ? 'manual'
              : 'long',
        grantStockOnLongRestIfEmpty:
          prev.grantStockOnLongRestIfEmpty || next.grantStockOnLongRestIfEmpty,
        classSlug: prev.classSlug || classSlug,
        classLabelRu: prev.classLabelRu || classLabelRu,
      })
    } else {
      byId.set(id, next)
    }

    // Auxiliary 1× recover pool (Soulknife bonus-action regain).
    if (resource.recover_one) {
      const recoverId = featureResourceId(
        classSlug,
        recoverPoolId(resource.pool_id),
        feature.classEntryId,
      )
      if (!byId.has(recoverId)) {
        byId.set(recoverId, {
          id: recoverId,
          name: resource.recover_one.label_ru,
          max: 1,
          reset: resource.recover_one.recharge === 'long_rest' ? 'long' : 'short',
          track: 'spend',
          classSlug,
          classLabelRu,
        })
      }
    }
  }

  return collapseMulticlassChannelDivinity(
    disambiguateFeatureResourceNames(collapseSameClassPools([...byId.values()])),
  )
}

/**
 * PHB multiclass: cleric + paladin share one Channel Divinity pool (same uses).
 */
export function collapseMulticlassChannelDivinity(
  rows: DesiredFeatureResource[],
): DesiredFeatureResource[] {
  const divine = new Set(['cleric', 'paladin'])
  const channels = rows.filter((row) => {
    const parsed = parseFeatureResourceId(row.id)
    return parsed?.poolId === 'channel_divinity' && divine.has(parsed.classSlug)
  })
  if (channels.length < 2) return rows
  const keep = channels[0]!
  const baseName = keep.name.replace(/^[^:]+:\s*/, '').trim() || 'Божественный канал'
  const merged: DesiredFeatureResource = {
    ...keep,
    name: baseName,
    max: Math.max(...channels.map((row) => row.max)),
    classSlug: keep.classSlug,
    classLabelRu: keep.classLabelRu,
  }
  const drop = new Set(channels.map((row) => row.id))
  return [...rows.filter((row) => !drop.has(row.id)), merged]
}

/**
 * One pool per class — merge `feat:{class}:{pool}:{entryA|B}` that share
 * classSlug+poolId (class + domain both listing Channel Divinity, etc.).
 * Keeps the first id so existing sheet used counts stay attached.
 */
export function collapseSameClassPools(
  rows: DesiredFeatureResource[],
): DesiredFeatureResource[] {
  const byKey = new Map<string, DesiredFeatureResource>()
  for (const row of rows) {
    const parsed = parseFeatureResourceId(row.id)
    const key = parsed ? `${parsed.classSlug}:${parsed.poolId}` : row.id
    const prev = byKey.get(key)
    if (!prev) {
      byKey.set(key, row)
      continue
    }
    byKey.set(key, {
      ...prev,
      name: row.name.trim() || prev.name,
      max: Math.max(prev.max, row.max),
      unlimited: Boolean(prev.unlimited || row.unlimited),
      reset:
        prev.reset === 'short' || row.reset === 'short'
          ? 'short'
          : prev.reset === 'manual' || row.reset === 'manual'
            ? 'manual'
            : 'long',
      grantStockOnLongRestIfEmpty:
        prev.grantStockOnLongRestIfEmpty || row.grantStockOnLongRestIfEmpty,
      classSlug: prev.classSlug || row.classSlug,
      classLabelRu: prev.classLabelRu || row.classLabelRu,
    })
  }
  return [...byKey.values()]
}

function normalizeResourceName(name: string): string {
  const key = name.trim().toLowerCase().replace(/\s+/g, ' ')
  // QI-01: treat legacy «ки» and «ци» as the same pool label for absorb/match.
  return key === 'ки' ? 'ци' : key
}

/**
 * Manual / seed rows often reuse the same RU label as a class pool
 * («Гнев бури», «Божественный канал») with a non-feat id. Absorb those into
 * the desired feat: pool so the hot bar shows one card.
 */
function findDesiredForManualResource(
  item: SheetResource,
  desired: DesiredFeatureResource[],
  claimedIds: Set<string>,
): DesiredFeatureResource | null {
  const nameKey = normalizeResourceName(item.name)
  if (!nameKey) return null
  const exact = desired.find(
    (row) =>
      !claimedIds.has(row.id) && normalizeResourceName(row.name) === nameKey,
  )
  if (exact) return exact
  // Seed shorthand «Превосходство» → «Кости превосходства»
  if (nameKey === 'превосходство') {
    return (
      desired.find(
        (row) =>
          !claimedIds.has(row.id) &&
          normalizeResourceName(row.name) === 'кости превосходства',
      ) ?? null
    )
  }
  return null
}

/** Upsert feature pools; keep manual resources; drop obsolete feat: pools. */
export function syncFeatureResources(
  existing: SheetResource[],
  desired: DesiredFeatureResource[],
): SheetResource[] {
  const desiredRows = collapseSameClassPools(desired)
  const desiredById = new Map(desiredRows.map((row) => [row.id, row]))
  /** used carried from absorbed manual / previous feat rows into new desired ids */
  const usedCarry = new Map<string, number>()
  const next: SheetResource[] = []
  const claimedDesired = new Set<string>()

  for (const raw of existing) {
    const item = clampResource(raw)
    if (!isFeatureManagedResourceId(item.id)) {
      const absorb = findDesiredForManualResource(
        item,
        desiredRows,
        claimedDesired,
      )
      if (absorb) {
        claimedDesired.add(absorb.id)
        const prevCarry = usedCarry.get(absorb.id) ?? 0
        usedCarry.set(absorb.id, Math.max(prevCarry, item.used))
        continue
      }
      next.push(item)
      continue
    }
    const want = desiredById.get(item.id)
    if (!want) {
      // Stale feat id after pool collapse — try match by classSlug+poolId.
      const parsed = parseFeatureResourceId(item.id)
      if (parsed) {
        const collapsed = desiredRows.find((row) => {
          const p = parseFeatureResourceId(row.id)
          return (
            p &&
            p.classSlug === parsed.classSlug &&
            p.poolId === parsed.poolId
          )
        })
        if (collapsed) {
          const prevCarry = usedCarry.get(collapsed.id) ?? 0
          usedCarry.set(collapsed.id, Math.max(prevCarry, item.used))
          continue
        }
      }
      continue
    }
    desiredById.delete(item.id)
    claimedDesired.add(want.id)
    // Preserve manual reset while the pool is still expended (success_lock).
    const preserveManualLock = item.reset === 'manual' && item.used > 0
    const carried = usedCarry.get(want.id)
    const used = want.unlimited
      ? 0
      : Math.min(want.max, Math.max(item.used, carried ?? 0))
    usedCarry.delete(want.id)
    next.push(
      clampResource({
        ...item,
        name: want.name,
        max: want.max,
        used,
        reset: preserveManualLock ? 'manual' : want.reset,
        track: want.track,
        unlimited: want.unlimited || undefined,
        shortRestRegain: want.shortRestRegain,
        ...(typeof want.onHot === 'boolean' ? { onHot: want.onHot } : {}),
      }),
    )
  }

  for (const want of desiredById.values()) {
    const carried = usedCarry.get(want.id) ?? 0
    next.push(
      clampResource({
        id: want.id,
        name: want.name,
        max: want.max,
        // stock starts empty; spend starts fully available (used=0)
        // unless a manual/seed duplicate carried spent charges over.
        used: want.unlimited
          ? 0
          : want.track === 'stock'
            ? Math.min(
                want.max,
                Math.max(0, Math.floor(want.initialStock ?? 0)),
              )
            : Math.min(want.max, carried),
        reset: want.reset,
        track: want.track,
        unlimited: want.unlimited || undefined,
        shortRestRegain: want.shortRestRegain,
        ...(typeof want.onHot === 'boolean' ? { onHot: want.onHot } : {}),
      }),
    )
  }

  return next
}

export function findFeatureResource(
  resources: SheetResource[],
  classSlug: string,
  poolId: string,
  classEntryId: string,
): SheetResource | null {
  const id = featureResourceId(classSlug, poolId, classEntryId)
  const exact = resources.find((row) => row.id === id)
  if (exact) return exact
  // Create-at-N / remount can leave the pool keyed under a previous entry id while
  // the unlocked feature already points at the live class row — fall back by slug+pool.
  return (
    resources.find((row) => {
      const parsed = parseFeatureResourceId(row.id)
      return parsed?.classSlug === classSlug && parsed.poolId === poolId
    }) ?? null
  )
}

/** Remaining uses for a spend pool (max - used). */
export function spendRemaining(resource: SheetResource | null | undefined): number {
  if (!resource) return 0
  return Math.max(0, resource.max - resource.used)
}

/** Current holdings for a stock pool (used field). */
export function stockCurrent(resource: SheetResource | null | undefined): number {
  if (!resource) return 0
  return Math.max(0, Math.min(resource.max, resource.used))
}

export type SpendFeatureResult = {
  resources: SheetResource[]
  ok: boolean
  via: 'pool' | 'linked_stock' | null
  message: string
}

/** Spend N uses from a named spend-pool (Sorcery Points / Metamagic). */
export function spendPoolUses(input: {
  resources: SheetResource[]
  classSlug: string
  poolId: string
  classEntryId: string
  amount: number
  label?: string
}): SpendFeatureResult {
  const amount = Math.max(1, Math.floor(input.amount))
  const pool = findFeatureResource(
    input.resources,
    input.classSlug,
    input.poolId,
    input.classEntryId,
  )
  if (!pool) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Пул не синхронизирован',
    }
  }
  if (pool.unlimited) {
    return {
      resources: input.resources.map((row) =>
        row.id === pool.id ? clampResource({ ...row, unlimited: true, used: 0 }) : row,
      ),
      ok: true,
      via: 'pool',
      message: input.label
        ? `${input.label}: ${pool.name} без лимита`
        : `${pool.name}: без лимита`,
    }
  }
  if (spendRemaining(pool) < amount) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: `Нужно ${amount}, есть ${spendRemaining(pool)}`,
    }
  }
  return {
    resources: input.resources.map((row) =>
      row.id === pool.id
        ? clampResource({ ...row, used: row.used + amount })
        : row,
    ),
    ok: true,
    via: 'pool',
    message: input.label
      ? `${input.label}: −${amount} ${pool.name}`
      : `${pool.name}: −${amount}`,
  }
}

/** Regain N expended uses on a spend-pool (Flexible Casting: slot → points). */
export function regainPoolUses(input: {
  resources: SheetResource[]
  classSlug: string
  poolId: string
  classEntryId: string
  amount: number
  label?: string
}): SpendFeatureResult {
  const amount = Math.max(1, Math.floor(input.amount))
  const pool = findFeatureResource(
    input.resources,
    input.classSlug,
    input.poolId,
    input.classEntryId,
  )
  if (!pool) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Пул не синхронизирован',
    }
  }
  const regained = Math.min(amount, pool.used)
  if (regained <= 0) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: `${pool.name} уже полны`,
    }
  }
  return {
    resources: input.resources.map((row) =>
      row.id === pool.id
        ? clampResource({ ...row, used: Math.max(0, row.used - regained) })
        : row,
    ),
    ok: true,
    via: 'pool',
    message: input.label
      ? `${input.label}: +${regained} ${pool.name}`
      : `${pool.name}: +${regained}`,
  }
}

/**
 * Spend one use from a spend-pool. If empty and feature has linked_spend stock,
 * consume one stock token instead (Phantom Wails + soul trinket).
 */
export function spendFeatureUse(input: {
  resources: SheetResource[]
  feature: UnlockedFeature
  classSlug: string
  /** Override the pool cost (Sun Soul 0–3). 0 succeeds without spending. */
  amount?: number
}): SpendFeatureResult {
  const resource = input.feature.resource
  if (!resource?.pool_id) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'У умения нет пула',
    }
  }

  const pool = findFeatureResource(
    input.resources,
    input.classSlug,
    resource.pool_id,
    input.feature.classEntryId,
  )
  if (!pool) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Пул не синхронизирован',
    }
  }

  if (resource.track === 'stock') {
    if (pool.used >= pool.max) {
      return {
        resources: input.resources,
        ok: false,
        via: null,
        message: `Лимит: ${pool.name}`,
      }
    }
    return {
      resources: input.resources.map((row) =>
        row.id === pool.id ? clampResource({ ...row, used: row.used + 1 }) : row,
      ),
      ok: true,
      via: 'pool',
      message: `+1 ${pool.name}`,
    }
  }

  if (pool.unlimited || resourceIsUnlimited(resource, input.feature.classLevel)) {
    return {
      resources: input.resources,
      ok: true,
      via: 'pool',
      message: `${pool.name}: без лимита`,
    }
  }

  const poolCost =
    input.amount != null
      ? Math.max(0, Math.floor(input.amount))
      : Math.max(1, Math.floor(resource.spend_cost ?? 1))
  if (resource.per_use_cap === 'half_class_level') {
    const cap = Math.max(1, Math.floor(input.feature.classLevel / 2))
    if (poolCost > cap) {
      return {
        resources: input.resources,
        ok: false,
        via: null,
        message: `Разово не больше ${cap} костей (половина уровня друида)`,
      }
    }
  }
  if (poolCost === 0) {
    return {
      resources: input.resources,
      ok: true,
      via: 'pool',
      message: `${input.feature.name_ru}: 0 ци`,
    }
  }
  if (spendRemaining(pool) >= poolCost) {
    return {
      resources: input.resources.map((row) =>
        row.id === pool.id
          ? clampResource({ ...row, used: row.used + poolCost })
          : row,
      ),
      ok: true,
      via: 'pool',
      message: `${pool.name}: −${poolCost}`,
    }
  }

  const linked = resource.linked_spend
  if (linked?.pool_id) {
    const alt = findFeatureResource(
      input.resources,
      input.classSlug,
      linked.pool_id,
      input.feature.classEntryId,
    )
    if (alt) {
      const mode = linked.mode === 'spend' ? 'spend' : 'stock'
      const linkedCost = Math.max(1, Math.floor(linked.amount ?? 1))
      if (mode === 'stock' && stockCurrent(alt) >= linkedCost) {
        return {
          resources: input.resources.map((row) =>
            row.id === alt.id
              ? clampResource({
                  ...row,
                  used: Math.max(0, row.used - linkedCost),
                })
              : row,
          ),
          ok: true,
          via: 'linked_stock',
          message: linked.label_ru || `Сжигаем ${alt.name} (−${linkedCost})`,
        }
      }
      if (mode === 'spend' && spendRemaining(alt) >= linkedCost) {
        return {
          resources: input.resources.map((row) =>
            row.id === alt.id
              ? clampResource({ ...row, used: row.used + linkedCost })
              : row,
          ),
          ok: true,
          via: 'linked_stock',
          message: linked.label_ru || `${alt.name}: −${linkedCost}`,
        }
      }
    }
  }

  return {
    resources: input.resources,
    ok: false,
    via: null,
    message: linked
      ? `Нет использований и нет запаса (${linked.label_ru})`
      : 'Нет использований',
  }
}

/**
 * Spend with dual outcome (Divine Intervention):
 * - failure: normal spend, keep pool reset from sync (long/short)
 * - success: spend and lock pool to manual until GM/player clears
 */
export function spendFeatureUseWithOutcome(input: {
  resources: SheetResource[]
  feature: UnlockedFeature
  classSlug: string
  outcome: 'failure' | 'success'
}): SpendFeatureResult {
  const base = spendFeatureUse({
    resources: input.resources,
    feature: input.feature,
    classSlug: input.classSlug,
  })
  if (!base.ok) return base

  const lock = input.feature.resource?.success_lock
  if (input.outcome !== 'success' || !lock || !input.feature.resource?.pool_id) {
    return {
      ...base,
      message:
        input.feature.resource?.failure_spend_label_ru ||
        base.message ||
        'Провал',
    }
  }

  const poolId = featureResourceId(
    input.classSlug,
    input.feature.resource.pool_id,
    input.feature.classEntryId,
  )
  return {
    resources: base.resources.map((row) =>
      row.id === poolId
        ? clampResource({ ...row, used: row.max, reset: 'manual' })
        : row,
    ),
    ok: true,
    via: 'pool',
    message: lock.label_ru,
  }
}

/** Clear a success_lock (7-day block): restore uses and intended rest reset. */
export function clearSuccessLock(input: {
  resources: SheetResource[]
  feature: UnlockedFeature
  classSlug: string
}): SpendFeatureResult {
  const resource = input.feature.resource
  if (!resource?.pool_id || !resource.success_lock) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Нет блокировки успеха',
    }
  }
  const pool = findFeatureResource(
    input.resources,
    input.classSlug,
    resource.pool_id,
    input.feature.classEntryId,
  )
  if (!pool) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Пул не синхронизирован',
    }
  }
  const reset: SheetResource['reset'] =
    resource.recharge === 'short_rest'
      ? 'short'
      : resource.recharge === 'manual'
        ? 'manual'
        : 'long'
  return {
    resources: input.resources.map((row) =>
      row.id === pool.id ? clampResource({ ...row, used: 0, reset }) : row,
    ),
    ok: true,
    via: 'pool',
    message: 'Блок снят — вмешательство снова доступно',
  }
}

/** Regain one spent die via recover_one auxiliary pool (Soulknife). */
export function recoverOneFromPool(input: {
  resources: SheetResource[]
  feature: UnlockedFeature
  classSlug: string
}): SpendFeatureResult {
  const resource = input.feature.resource
  if (!resource?.pool_id || !resource.recover_one) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Нет восстановления',
    }
  }
  const pool = findFeatureResource(
    input.resources,
    input.classSlug,
    resource.pool_id,
    input.feature.classEntryId,
  )
  const recover = findFeatureResource(
    input.resources,
    input.classSlug,
    recoverPoolId(resource.pool_id),
    input.feature.classEntryId,
  )
  if (!pool || !recover) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Пул не синхронизирован',
    }
  }
  if (pool.used <= 0) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Все кости уже доступны',
    }
  }
  if (spendRemaining(recover) <= 0) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Восстановление уже использовано (до отдыха)',
    }
  }
  return {
    resources: input.resources.map((row) => {
      if (row.id === pool.id) {
        return clampResource({ ...row, used: Math.max(0, row.used - 1) })
      }
      if (row.id === recover.id) {
        return clampResource({ ...row, used: row.used + 1 })
      }
      return row
    }),
    ok: true,
    via: 'pool',
    message: resource.recover_one.label_ru,
  }
}

/** Relentless / similar: if spend pool empty, regain 1 at initiative. */
export function grantOneOnInitiativeIfEmpty(input: {
  resources: SheetResource[]
  feature: UnlockedFeature
  classSlug: string
}): SpendFeatureResult {
  const resource = input.feature.resource
  if (!resource?.pool_id || !resource.grant_one_on_initiative_if_empty) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Нет правила инициативы',
    }
  }
  const pool = findFeatureResource(
    input.resources,
    input.classSlug,
    resource.pool_id,
    input.feature.classEntryId,
  )
  if (!pool) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Пул не синхронизирован',
    }
  }
  if (spendRemaining(pool) > 0) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Ещё есть кости — Неутомимый не срабатывает',
    }
  }
  if (pool.used <= 0) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: 'Нечего возвращать',
    }
  }
  const amount = Math.max(
    1,
    Math.floor(resource.grant_amount_on_initiative_if_empty ?? 1),
  )
  const restored = Math.min(amount, pool.used)
  return {
    resources: input.resources.map((row) =>
      row.id === pool.id
        ? clampResource({ ...row, used: Math.max(0, row.used - restored) })
        : row,
    ),
    ok: true,
    via: 'pool',
    message: `${pool.name}: +${restored} на инициативе`,
  }
}

/** Consume one stock (e.g. destroy soul trinket for question). */
export function consumeStock(input: {
  resources: SheetResource[]
  classSlug: string
  poolId: string
  classEntryId: string
}): SpendFeatureResult {
  const stock = findFeatureResource(
    input.resources,
    input.classSlug,
    input.poolId,
    input.classEntryId,
  )
  if (!stock || stockCurrent(stock) <= 0) {
    return {
      resources: input.resources,
      ok: false,
      via: null,
      message: `Нет запаса (${input.poolId})`,
    }
  }
  return {
    resources: input.resources.map((row) =>
      row.id === stock.id
        ? clampResource({ ...row, used: Math.max(0, row.used - 1) })
        : row,
    ),
    ok: true,
    via: 'pool',
    message: `${stock.name}: −1`,
  }
}

/** Death's Friend (2014): if stock empty after long rest, grant 1. */
export function grantStockOnLongRestIfEmpty(
  resources: SheetResource[],
  desired: DesiredFeatureResource[],
): SheetResource[] {
  const grants = new Set(
    desired.filter((row) => row.grantStockOnLongRestIfEmpty).map((row) => row.id),
  )
  const floors = new Map(
    desired
      .filter((row) => typeof row.longRestStockFloor === 'number' && row.longRestStockFloor > 0)
      .map((row) => [row.id, Math.floor(row.longRestStockFloor!)] as const),
  )
  if (grants.size === 0 && floors.size === 0) return resources
  return resources.map((row) => {
    const floor = floors.get(row.id)
    if (typeof floor === 'number' && row.track === 'stock') {
      const target = Math.min(row.max, floor)
      if (stockCurrent(row) >= target) return row
      return clampResource({ ...row, used: target })
    }
    if (!grants.has(row.id)) return row
    if (stockCurrent(row) > 0) return row
    return clampResource({ ...row, used: 1 })
  })
}
