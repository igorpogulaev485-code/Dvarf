import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { compareRu } from '../../shared/localeSortRu'
import { Chip, EmptyState, Field, Input } from '../../ui'
import { catalogSourceChipLabel } from '../../shared/dnd/catalogSourceLabelRu'
import { isV2Enabled } from '../v2shell/v2Flag'
import { useFitWholeListItems } from './useFitWholeListItems'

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
  /** 2024 PH24 catalogs: Figma keeps source chips open. */
  sourcesAlwaysOpen?: boolean
  /** 2024 class cards in Figma omit the source line; filters still use `source`. */
  showCardSource?: boolean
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
  sourcesAlwaysOpen = false,
  showCardSource = true,
}: CatalogCardListProps) {
  const [query, setQuery] = useState('')
  const [sources, setSources] = useState<string[]>([])
  /** Phone: source chips collapsed until opened (MOB-FIX create race density). */
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const v2 = typeof document !== 'undefined' && isV2Enabled()
  const chipsAlwaysOpen = Boolean(sourcesAlwaysOpen)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (resetToken === undefined) return
    setQuery('')
    setSources([])
    setSourcesOpen(false)
  }, [resetToken])

  useEffect(() => {
    if (!v2 || !selectedId) return
    const resetCatalogChrome = () => {
      for (const selector of [
        '.create-pipeline__detail',
        '.create-pipeline__body',
        '.create-pipeline__cards',
        '.v2-create__stage',
        '.v2-create__stage-scroll',
        '.v2-create__body',
        '.v2-create__catalog',
        '.create-pipeline__catalog-list',
        '.create-pipeline__card-list',
      ]) {
        const el = document.querySelector(selector)
        if (el instanceof HTMLElement) el.scrollTop = 0
      }
    }
    resetCatalogChrome()
    const frame = requestAnimationFrame(resetCatalogChrome)
    const timer = window.setTimeout(resetCatalogChrome, 60)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [selectedId, v2])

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
    }).sort((a, b) => (v2 ? 0 : compareRu(a.title, b.title)))
  }, [items, query, sources])

  useFitWholeListItems(
    listRef,
    v2,
    `${resetToken ?? ''}:${filtered.length}:${query}:${sources.join(',')}:${sourcesOpen ? 1 : 0}`,
  )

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
              {chipsAlwaysOpen ? (
                <p className="create-pipeline__source-label">Источники</p>
              ) : (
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
              )}
              {chipsAlwaysOpen || sourcesOpen || sources.length > 0 ? (
                <div className="create-pipeline__source-chips" role="group" aria-label="Источники">
                  {chipsAlwaysOpen ? (
                    <Chip
                      className={sources.length === 0 ? 'is-on' : ''}
                      labelProps={{
                        onClick: () => setSources([]),
                        'aria-pressed': sources.length === 0,
                      }}
                    >
                      Все
                    </Chip>
                  ) : null}
                  {sourceOptions.map((source) => {
                    const active = sources.includes(source)
                    if (v2) {
                      return (
                        <Chip
                          key={source}
                          className={active ? 'is-on' : ''}
                          labelProps={{
                            onClick: () => toggleSource(source),
                            'aria-pressed': active,
                          }}
                        >
                          {catalogSourceChipLabel(source) ?? source}
                        </Chip>
                      )
                    }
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
                  {!chipsAlwaysOpen && sources.length > 0 ? (
                    v2 ? (
                      <Chip labelProps={{ onClick: () => setSources([]) }}>Все</Chip>
                    ) : (
                      <button
                        type="button"
                        className="create-pipeline__chip create-pipeline__chip--clear"
                        onClick={() => setSources([])}
                      >
                        Все
                      </button>
                    )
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
        <ul ref={listRef} className="create-pipeline__card-list">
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
                  {item.source && showCardSource ? (
                    <span className="create-pipeline__card-source">
                      {v2 ? catalogSourceChipLabel(item.source) : item.source}
                    </span>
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
