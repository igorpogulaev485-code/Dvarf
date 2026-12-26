/** Artificer 2014 level-up cantrip pick. */

import { useEffect, useMemo, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import { listCatalogEntries } from '../../shared/api/catalog'
import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { getFeaturePick, setFeaturePick, type FeaturePicksState } from '../../shared/dnd/featurePicks'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import { artificerCantripGainFeatureId } from '../../shared/dnd/artificer2014Features'
import { Field, Stack, Text } from '../../ui'

type ArtificerCantripStep = Extract<GuidedWizardStep, { kind: 'artificer_cantrip_gain' }>

type Props = {
  step: ArtificerCantripStep
  edition: RulesEdition
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
}

function onArtificerList(data: Record<string, unknown>): boolean {
  const classes = data.classes
  if (Array.isArray(classes)) {
    return classes.some((row) => String(row).toLowerCase() === 'artificer')
  }
  return false
}

export function artificer2014CantripStepReady(
  step: ArtificerCantripStep,
  featurePicks: FeaturePicksState,
): boolean {
  return Boolean(
    getFeaturePick(
      featurePicks,
      step.classEntryId,
      artificerCantripGainFeatureId(step.gainLevel),
    ),
  )
}

export function Artificer2014LevelUpPickers({
  step,
  edition,
  featurePicks,
  onFeaturePicksChange,
}: Props) {
  const [catalog, setCatalog] = useState<FeatSpellCatalogRow[]>([])
  const [loading, setLoading] = useState(true)
  const pickKey = artificerCantripGainFeatureId(step.gainLevel)
  const selected = getFeaturePick(featurePicks, step.classEntryId, pickKey) ?? ''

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

  const options = useMemo(() => {
    return catalog
      .filter((row) => {
        const data = parseSpellCatalogData(row.data)
        return data.level === 0 && onArtificerList(row.data)
      })
      .map((row) => ({ id: row.slug, label: row.name_ru || row.slug }))
      .sort((a, b) => a.label.localeCompare(b.label, 'ru'))
  }, [catalog])

  return (
    <Stack gap={12}>
      <Text tone="muted">
        Новый заговор изобретателя · {step.className} {step.classLevel} ур.
      </Text>
      {loading ? <Text tone="muted">Загрузка списка…</Text> : null}
      <Field label="Заговор">
        <select
          className="play-select"
          value={selected}
          onChange={(e) => {
            const slug = e.target.value.trim()
            onFeaturePicksChange(
              setFeaturePick(
                featurePicks,
                step.classEntryId,
                pickKey,
                slug || null,
              ),
            )
          }}
        >
          <option value="">— выбрать —</option>
          {options.map((row) => (
            <option key={row.id} value={row.id}>
              {row.label}
            </option>
          ))}
        </select>
      </Field>
    </Stack>
  )
}