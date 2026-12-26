/** Druid 2014 TCE cantrip versatility in guided wizard. */
import { useEffect, useMemo, useState } from 'react'
import { listCatalogEntries } from '../../shared/api/catalog'
import type { RulesEdition } from '../../shared/api/characters'
import { getFeaturePick } from '../../shared/dnd/featurePicks'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'
import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { isReplacementTaken } from '../../shared/dnd/featureReplacement'
import { TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID } from '../../shared/dnd/tceAdditionalDruidSpells'
import { Field, Stack, Text } from '../../ui'
import type { SpellsState } from './spells'
import {
  druidCantripOptions,
  druidCantripVersatilityFeatureId,
  isDruidLevelUpPickComplete,
  setDruidLevelUpPick,
} from './druidLevelUp2014'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'

type Props = {
  step: Extract<GuidedWizardStep, { kind: 'druid_cantrip_versatility' }>
  edition: RulesEdition
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  knownSpells: SpellsState['known']
}

export function druidCantripVersatilityStepComplete(
  step: Extract<GuidedWizardStep, { kind: 'druid_cantrip_versatility' }>,
  featurePicks: FeaturePicksState,
): boolean {
  return isDruidLevelUpPickComplete(
    featurePicks,
    step.classEntryId,
    druidCantripVersatilityFeatureId(step.classLevel),
  )
}

export function Druid2014LevelUpPickers({
  step,
  edition,
  featurePicks,
  onFeaturePicksChange,
  knownSpells,
}: Props) {
  const [catalog, setCatalog] = useState<FeatSpellCatalogRow[]>([])
  const [loading, setLoading] = useState(true)
  const [fromSlug, setFromSlug] = useState('')
  const [toSlug, setToSlug] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    listCatalogEntries({ kind: 'spell', edition })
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

  const additionalOn = isReplacementTaken(
    featurePicks,
    step.classEntryId,
    TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID,
  )

  const knownCantrips = useMemo(
    () =>
      knownSpells.filter(
        (spell) => spell.class_entry_id === step.classEntryId && spell.level === 0,
      ),
    [knownSpells, step.classEntryId],
  )

  const options = useMemo(() => {
    const knownSlugs = new Set(
      knownCantrips.map((s) => String(s.catalog_id || '').trim().toLowerCase()).filter(Boolean),
    )
    return druidCantripOptions(catalog, { knownSlugs, additionalDruidSpellsOn: additionalOn })
  }, [catalog, knownCantrips, additionalOn])

  const fid = druidCantripVersatilityFeatureId(step.classLevel)

  if (loading) {
    return <Text tone="muted">Загрузка заговоров друида…</Text>
  }

  return (
    <Stack gap={8}>
      <Text>
        Универсальность заговоров (TCE): замени один известный заговор друида на другой из списка
        друида.
      </Text>
      <Field label="Снять">
        <select
          className="play-select"
          value={fromSlug}
          onChange={(e) => setFromSlug(e.target.value)}
        >
          <option value="">—</option>
          {knownCantrips.map((spell) => (
            <option key={spell.id} value={String(spell.catalog_id || '')}>
              {spell.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Взять вместо">
        <select className="play-select" value={toSlug} onChange={(e) => setToSlug(e.target.value)}>
          <option value="">—</option>
          {options.map((row) => (
            <option key={row.id} value={row.id}>
              {row.label}
            </option>
          ))}
        </select>
      </Field>
      <button
        type="button"
        className="sheet-chip"
        onClick={() =>
          onFeaturePicksChange(
            setDruidLevelUpPick(
              featurePicks,
              step.classEntryId,
              fid,
              fromSlug && toSlug ? `${fromSlug}>${toSlug}` : 'skip',
            ),
          )
        }
      >
        {fromSlug && toSlug ? 'Зафиксировать замену' : 'Пропустить замену'}
      </button>
      <Text tone="muted">
        Текущий выбор:{' '}
        {getFeaturePick(featurePicks, step.classEntryId, fid) === 'skip'
          ? 'без замены'
          : getFeaturePick(featurePicks, step.classEntryId, fid) || 'не зафиксировано'}
      </Text>
    </Stack>
  )
}