import { apiRequest } from './client'
import type { RulesEdition } from './characters'

export type CatalogKind =
  | 'race'
  | 'class'
  | 'subclass'
  | 'background'
  | 'alignment'
  | 'skill'
  | 'feat'
  | 'spell'
  | 'weapon'
  | 'armor'
  | 'item'
  | 'condition'
  | 'bestiary'
  | 'bastion'

export type CatalogEntry = {
  id: string
  kind: CatalogKind
  slug: string
  name_ru: string
  name_en: string | null
  rules_edition: RulesEdition | 'both'
  parent_id: string | null
  source: string | null
  external_ref: Record<string, unknown> | null
  data: Record<string, unknown>
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

type CatalogListParams = {
  kind?: CatalogKind
  edition?: RulesEdition
  q?: string
  parentId?: string
  /** Public catalog API max is 500; combobox omits this (server defaults bestiary to 40). */
  limit?: number
}

/** Full bestiary for Wild Shape / summons / familiar pickers (~2380 rows in 2014). */
export const BESTIARY_PICKER_LIMIT = 500

const CACHE_TTL_MS = 5 * 60 * 1000

type CacheEntry = {
  at: number
  promise: Promise<CatalogEntry[]>
}

const listCache = new Map<string, CacheEntry>()

function cacheKey(params: CatalogListParams): string {
  return [
    params.kind ?? '',
    params.edition ?? '',
    params.q?.trim() ?? '',
    params.parentId ?? '',
    params.limit != null ? String(params.limit) : '',
  ].join('|')
}

/** Drop in-flight / remembered catalog lists (e.g. after logout). */
export function clearCatalogCache(): void {
  listCache.clear()
}

/**
 * Await `promise` but reject if `signal` aborts — without cancelling the shared fetch.
 * (React StrictMode remount must not poison the catalog cache with an aborted in-flight.)
 */
function raceWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (err: unknown) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      },
    )
  })
}

/**
 * List catalog rows. Concurrent callers with the same filter share one request;
 * successful results are reused for a few minutes (sheet + create both need race/bg).
 */
export async function listCatalogEntries(
  params: CatalogListParams,
  signal?: AbortSignal,
): Promise<CatalogEntry[]> {
  const key = cacheKey(params)
  const now = Date.now()
  const hit = listCache.get(key)
  if (hit && now - hit.at < CACHE_TTL_MS) {
    return raceWithSignal(hit.promise, signal)
  }

  const search = new URLSearchParams()
  if (params.kind) search.set('kind', params.kind)
  if (params.edition) search.set('edition', params.edition)
  if (params.q?.trim()) search.set('q', params.q.trim())
  if (params.parentId) search.set('parent_id', params.parentId)
  if (params.limit != null) search.set('limit', String(params.limit))
  const query = search.toString()

  // Shared in-flight must not take a caller AbortSignal — StrictMode abort of the first
  // mount would otherwise cancel the cached promise for every later subscriber.
  const promise = apiRequest<CatalogEntry[]>(`/catalog${query ? `?${query}` : ''}`).catch(
    (err: unknown) => {
      const current = listCache.get(key)
      if (current?.promise === promise) listCache.delete(key)
      throw err
    },
  )

  listCache.set(key, { at: now, promise })
  return raceWithSignal(promise, signal)
}

/** Wild Shape, Animal Friendship, Find Familiar, etc. — not the 40-row combobox cap. */
export function listBestiaryForPicker(
  edition: RulesEdition,
  signal?: AbortSignal,
): Promise<CatalogEntry[]> {
  return listCatalogEntries(
    { kind: 'bestiary', edition, limit: BESTIARY_PICKER_LIMIT },
    signal,
  )
}
