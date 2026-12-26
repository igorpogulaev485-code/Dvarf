/** Single cantrip pick when cleric reaches level 4 or 10 (2014). */

import { useEffect, useMemo, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import { listCatalogEntries } from '../../shared/api/catalog'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import {
  clericCantripOptions,
  readClericCantripGainSlug,
  setClericCantripGainPick,
  type ClericCantripGainLevel2014,
} from './clericCantripLevelUp'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'
import type { SheetSpell } from './spells'
import { Field, Stack, Text } from '../../ui'

type Props = {
  classEntryId: string
  gainLevel: ClericCantripGainLevel2014
  edition: RulesEdition
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  knownSpells: SheetSpell[]
  onToast?: (message: string) => void
}

export function ClericCantripGainPicker({
  classEntryId,
  gainLevel,
  edition,
  featurePicks,
  onFeaturePicksChange,
  knownSpells,
  onToast,
}: Props) {
  const [catalog, setCatalog] = useState<FeatSpellCatalogRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    listCatalogEntries({ kind: 'spell', edition: edition || '2014' })
      .then((entries) => {
        if (!active) return
        setCatalog(
          (entries ?? []).map((row) => ({
            slug: row.slug,
            name_ru: row.name_ru,
            data: row.data as Record<string, unknown>,
          })),
        )
      })
      .catch(() => {
        if (active) setCatalog([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [edition])

  const knownSlugs = useMemo(() => {
    const slugs = new Set<string>()
    for (const spell of knownSpells) {
      if (spell.level > 0) continue
      if (spell.class_slug && spell.class_slug !== 'cleric') continue
      const id = String(spell.catalog_id || '').trim().toLowerCase()
      if (id) slugs.add(id)
    }
    return slugs
  }, [knownSpells])

  const options = useMemo(
    () => clericCantripOptions(catalog, knownSlugs),
    [catalog, knownSlugs],
  )
  const selected =
    readClericCantripGainSlug(featurePicks, classEntryId, gainLevel) ?? ''

  return (
    <Stack gap={10}>
      <Text tone="muted">
        Новый заговор жреца ({gainLevel} ур. класса). Заговор добавится на лист и в счётчик.
      </Text>
      <Field label="Заговор">
        <select
          className="play-select"
          value={selected}
          disabled={loading || options.length === 0}
          onChange={(event) => {
            const slug = event.target.value.trim()
            if (!slug) return
            onFeaturePicksChange(
              setClericCantripGainPick(featurePicks, classEntryId, gainLevel, slug),
            )
            onToast?.('Заговор записан')
          }}
        >
          <option value="">Выбери заговор…</option>
          {options.map((row) => (
            <option key={row.id} value={row.id}>
              {row.label}
            </option>
          ))}
        </select>
      </Field>
      {!loading && options.length === 0 ? (
        <Text tone="muted">Нет доступных заговоров (все уже известны).</Text>
      ) : null}
    </Stack>
  )
}