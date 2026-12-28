/** Изоляция оболочки v2: ?v2=1 / localStorage / html[data-v2]. Без флага — прод Wave A. */

export const V2_STORAGE_KEY = 'dvarf.v2'

export function persistV2FromSearch(search: string): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const raw = params.get('v2')
  try {
    if (raw === '1') localStorage.setItem(V2_STORAGE_KEY, '1')
    if (raw === '0') localStorage.removeItem(V2_STORAGE_KEY)
  } catch {
    /* ignore quota */
  }
}

export function isV2Enabled(search?: string): boolean {
  if (typeof window === 'undefined') return false
  const query = search ?? window.location.search
  persistV2FromSearch(query)
  const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query)
  if (params.get('v2') === '1') return true
  if (params.get('v2') === '0') return false
  if (document.documentElement.hasAttribute('data-v2')) return true
  try {
    return localStorage.getItem(V2_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function bootstrapV2Flag(): void {
  if (typeof window === 'undefined') return
  persistV2FromSearch(window.location.search)
  if (isV2Enabled()) {
    document.documentElement.setAttribute('data-v2', '')
  }
}
