import type { CatalogEntry } from '../api/catalog'
import { catalogSourceLabelRu } from './catalogSourceLabelRu'

function readSourceBooks(data: Record<string, unknown> | null | undefined): string | null {
  const raw = data?.source_books
  if (typeof raw !== 'string' || !raw.trim()) return null
  return raw.trim()
}

/** Badge for subclass catalog cards (e.g. DSotDQ on lunar sorcery). */
export function subclassCatalogSourceBadge(entry: CatalogEntry): string | null {
  const fromData = readSourceBooks(entry.data)
  if (fromData) {
    const first = fromData.split(/[/,]/)[0]?.trim()
    if (first) return catalogSourceLabelRu(first) ?? first
  }
  return catalogSourceLabelRu(entry.source)
}

export function subclassCatalogOptionLabel(entry: CatalogEntry): string {
  const badge = subclassCatalogSourceBadge(entry)
  if (!badge) return entry.name_ru
  return `${entry.name_ru} · ${badge}`
}