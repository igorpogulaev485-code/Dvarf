import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { compareRu } from '../../shared/localeSortRu'
import { EmptyState, Field, Input } from '../../ui'

export type CatalogCardItem = {
  id: string
  title: string
  subtitle?: string
  source?: string | null
  /** One-line marker: ASI/speed/DV, skills, etc. */
  meta?: string | null
  disabled?: boolean
}

type CatalogCardListProps = {
  items: CatalogCardItem[]
  selectedId: string | null
  /** Multi-pick lists (spells, languages): extra highlighted ids besides `selectedId`. */
  selectedIds?: readonly string[]
  /** Rendered above search / source filters (counters, tabs). */
  headerSlot?: ReactNode
  /** When set, each card gets `data-testid={prefix}-{id}` (e2e hooks). */
  cardTestIdPrefix?: string
  onSelect: (id: string) => void
  emptyText?: string
  /** Show name search + source chips. Default true. */
  enableFilters?: boolean
  searchPlaceholder?: string
  /**
   * When this changes (create-pipeline step), clear search + source filters.
   * Prefer passing the pipeline step id from the parent.
   */
  resetToken?: string | number
}

function normalize(value: string): string {
  return value.trim().toLowerCase()
}

export function CatalogCardList({
  items,
  selectedId,
  selectedIds,
  headerSlot,
  cardTestIdPrefix,
  onSelect,
  emptyText = 'Ничего не найдено',
  enableFilters = true,
  searchPlaceholder = 'Поиск по имени…',
  resetToken,
}: CatalogCardListProps) {
  const [query, setQuery] = useState('')
  const [sources, setSources] = useState<string[]>([])
  /** Phone: source chips collapsed until opened (MOB-FIX create race density). */
  const [sourcesOpen, setSourcesOpen] = useState(false)

  useEffect(() => {
    if (resetToken === undefined) return
    setQuery('')
    setSources([])
    setSourcesOpen(false)
  }, [resetToken])

  const sourceOptions = useMemo(() => {
    const set = new Set<string>()
    for (const item of items) {
      const src = item.source?.trim()
      if (src) set.add(src)
    }
    return [...set].sort(compareRu)
  }, [items])

  const filtered = useMemo(() => {
    const q = normalize(query)
    return items.filter((item) => {
      if (sources.length > 0) {
        const src = item.source?.trim() ?? ''
        if (!sources.includes(src)) return false
      }
      if (!q) return true
      const hay = `${item.title} ${item.subtitle ?? ''} ${item.source ?? ''} ${item.meta ?? ''}`
      return normalize(hay).includes(q)
    }).sort((a, b) => compareRu(a.title, b.title))
  }, [items, query, sources])

  function toggleSource(source: string) {
    setSources((prev) =>
      prev.includes(source) ? prev.filter((row) => row !== source) : [...prev, source],
    )
  }

  return (
    <div className="create-pipeline__catalog-list">
      {headerSlot}
      {enableFilters ? (
        <div className="create-pipeline__filters">
          <Field label="Поиск">
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
            />
          </Field>
          {sourceOptions.length > 0 ? (
            <div className="create-pipeline__source-block">
              <button
                type="button"
                className={`create-pipeline__source-toggle${sourcesOpen || sources.length ? ' is-open' : ''}`}
                aria-expanded={sourcesOpen || sources.length > 0}
                onClick={() => setSourcesOpen((v) => !v)}
              >
                Источники
                {sources.length ? ` (${sources.length})` : ''}
                <span aria-hidden="true">{sourcesOpen || sources.length ? '▴' : '▾'}</span>
              </button>
              {sourcesOpen || sources.length > 0 ? (
                <div className="create-pipeline__source-chips" role="group" aria-label="Источники">
                  {sourceOptions.map((source) => {
                    const active = sources.includes(source)
                    return (
                      <button
                        key={source}
                        type="button"
                        className={
                          active
                            ? 'create-pipeline__chip create-pipeline__chip--active'
                            : 'create-pipeline__chip'
                        }
                        onClick={() => toggleSource(source)}
                      >
                        {source}
                      </button>
                    )
                  })}
                  {sources.length > 0 ? (
                    <button
                      type="button"
                      className="create-pipeline__chip create-pipeline__chip--clear"
                      onClick={() => setSources([])}
                    >
                      Все
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {!filtered.length ? (
        <EmptyState title="Пока пусто" description={emptyText} />
      ) : (
        <ul className="create-pipeline__card-list">
          {filtered.map((item) => {
            const selected = item.id === selectedId || Boolean(selectedIds?.includes(item.id))
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={
                    selected
                      ? 'create-pipeline__card create-pipeline__card--selected'
                      : 'create-pipeline__card'
                  }
                  disabled={item.disabled}
                  aria-pressed={selected}
                  data-testid={cardTestIdPrefix ? `${cardTestIdPrefix}-${item.id}` : undefined}
                  onClick={() => onSelect(item.id)}
                >
                  <span className="create-pipeline__card-title">{item.title}</span>
                  {item.subtitle ? (
                    <span className="create-pipeline__card-sub">{item.subtitle}</span>
                  ) : null}
                  {item.meta ? (
                    <span className="create-pipeline__card-meta">{item.meta}</span>
                  ) : null}
                  {item.source ? (
                    <span className="create-pipeline__card-source">{item.source}</span>
                  ) : null}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
