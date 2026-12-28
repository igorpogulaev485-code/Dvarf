import { useEffect, useState } from 'react'
import { listCatalogEntries, type CatalogEntry } from '../../shared/api/catalog'
import type { RulesEdition } from '../../shared/api/characters'
import { subclassCatalogSourceBadge } from '../../shared/dnd/subclassCatalogLabel'
import { presentSubclassCopy } from '../../shared/dnd/subclassPlayerCopy'
import { Stack, Text } from '../../ui'

function catalogBlurb(entry: CatalogEntry): string | null {
  const data = entry.data ?? {}
  const summary =
    (typeof data.summary_ru === 'string' && data.summary_ru) ||
    (typeof data.description_ru === 'string' && data.description_ru) ||
    (typeof data.feature_text_ru === 'string' && data.feature_text_ru) ||
    (typeof data.notes_ru === 'string' && data.notes_ru) ||
    null
  const presented = presentSubclassCopy(summary)
  if (!presented) return null
  if (!/[А-Яа-яЁё]/.test(presented) && /[A-Za-z]/.test(presented)) return null
  return presented.length > 180 ? `${presented.slice(0, 180)}…` : presented
}

type Props = {
  edition: RulesEdition
  parentId: string | null
  selectedName: string
  disabled?: boolean
  filterEntry?: (entry: CatalogEntry) => boolean
  onPick: (entry: CatalogEntry) => void
}

/** Wave 2: archetype / patron / college as kit cards, not a dropdown. */
export function V2SubclassCardList({
  edition,
  parentId,
  selectedName,
  disabled,
  filterEntry,
  onPick,
}: Props) {
  const [entries, setEntries] = useState<CatalogEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!parentId) {
      setEntries([])
      return
    }
    let cancelled = false
    void listCatalogEntries({
      kind: 'subclass',
      edition,
      parentId,
      limit: 80,
    })
      .then((rows) => {
        if (cancelled) return
        setEntries(filterEntry ? rows.filter(filterEntry) : rows)
        setError(null)
      })
      .catch(() => {
        if (!cancelled) setError('Не удалось загрузить архетипы')
      })
    return () => {
      cancelled = true
    }
  }, [edition, parentId, filterEntry])

  if (!parentId) {
    return (
      <Text tone="muted">Сначала зафиксируй класс из справочника — иначе архетипы не отфильтруются.</Text>
    )
  }

  if (error) return <Text tone="danger">{error}</Text>

  return (
    <Stack gap={8} className="v2-create__subclass-cards">
      <ul className="create-pipeline__card-list">
        {entries.map((entry) => {
          const selected = entry.name_ru === selectedName
          const badge = subclassCatalogSourceBadge(entry)
          const blurb = catalogBlurb(entry)
          return (
            <li key={entry.id}>
              <button
                type="button"
                className={
                  selected
                    ? 'create-pipeline__card create-pipeline__card--selected'
                    : 'create-pipeline__card'
                }
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => onPick(entry)}
              >
                <span className="create-pipeline__card-title">{entry.name_ru}</span>
                {entry.name_en ? (
                  <span className="create-pipeline__card-sub">{entry.name_en}</span>
                ) : null}
                {blurb ? <span className="create-pipeline__card-meta">{blurb}</span> : null}
                {badge ? <span className="create-pipeline__card-source">{badge}</span> : null}
              </button>
            </li>
          )
        })}
      </ul>
    </Stack>
  )
}
