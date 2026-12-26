/**
 * L-16 / T-C26: campaign start `allowed_sources` gate for catalog rows and option lists.
 */

import type { CatalogEntry } from '../../shared/api/catalog'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import { FILTERED_CATALOG_KINDS, sourceMatchesAllowed, type StartRules } from './campaignRules'

export function campaignBookVisible(input: {
  /** null = sheet/create outside lobby rules — show everything. */
  allowedSources: string[] | null
  source: unknown
  /** Keep picked options / spells already on the sheet when the lobby book list shrinks. */
  keepIfAlreadySelected?: boolean
}): boolean {
  if (input.keepIfAlreadySelected) return true
  if (input.allowedSources === null) return true
  return sourceMatchesAllowed(input.source, input.allowedSources)
}

export function catalogEntryAllowedByStartRules(
  entry: Pick<CatalogEntry, 'source' | 'slug'>,
  start: StartRules | null,
  kind: string,
): boolean {
  if (!start || !FILTERED_CATALOG_KINDS.has(kind)) return true
  if (kind === 'race' && start.banned_races.includes(entry.slug)) return false
  if (kind === 'class' && start.banned_classes.includes(entry.slug)) return false
  return sourceMatchesAllowed(entry.source, start.allowed_sources)
}

export function filterCatalogByStartRules(
  rows: CatalogEntry[],
  start: StartRules | null,
  kind: string,
): CatalogEntry[] {
  return rows.filter((row) => catalogEntryAllowedByStartRules(row, start, kind))
}

export function resolveSpellCatalogSource(entry: CatalogEntry): unknown {
  const parsed = parseSpellCatalogData(entry.data ?? {})
  const fromData = parsed.source_book?.trim()
  if (fromData) return fromData
  const fromRow = entry.source?.trim()
  return fromRow || null
}

export function spellCatalogEntryAllowed(
  entry: CatalogEntry,
  allowedSources: string[] | null,
  keepCatalogIds: ReadonlySet<string>,
): boolean {
  if (keepCatalogIds.has(entry.id)) return true
  if (allowedSources === null) return true
  return campaignBookVisible({
    allowedSources,
    source: resolveSpellCatalogSource(entry),
  })
}