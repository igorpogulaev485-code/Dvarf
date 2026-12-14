/** Lobby book and UA gates for the feat picker. Outside a lobby, books are open. */

import { canonicalizeSource, sourceMatchesAllowed } from '../../features/lobby/campaignRules'

export type FeatLobbyFilter = {
  /** Null means the character is not in a lobby: every official book stays visible. */
  allowedSources: string[] | null
  /** UA feats stay hidden unless a lobby switch turns them on. */
  allowUa: boolean
}

export function isUaFeatSource(source: unknown): boolean {
  const text = String(source ?? '')
    .trim()
    .toLowerCase()
  if (!text) return false
  if (text === 'ua' || text === 'unearthed arcana' || text.startsWith('ua ')) return true
  return canonicalizeSource(source) === 'ua'
}

export function featAllowedByLobby(
  source: unknown,
  filter: FeatLobbyFilter,
): boolean {
  if (isUaFeatSource(source)) return filter.allowUa
  if (!filter.allowedSources) return true
  return sourceMatchesAllowed(source, filter.allowedSources)
}

export function featComboboxLabel(nameRu: string, source: unknown): string {
  if (!isUaFeatSource(source)) return nameRu
  if (/\bua\b/i.test(nameRu)) return nameRu
  return `${nameRu} · UA`
}
