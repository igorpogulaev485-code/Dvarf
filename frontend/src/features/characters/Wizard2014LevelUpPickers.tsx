/** Wizard 2014 level-up cantrip pick (UIZ-10). */

import { useEffect, useMemo, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import { listCatalogEntries } from '../../shared/api/catalog'
import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { getFeaturePick, setFeaturePick, type FeaturePicksState } from '../../shared/dnd/featurePicks'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import { wizard2014SpellOnClassList } from '../../shared/dnd/tceAdditionalWizardSpells'
import { TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID } from '../../shared/dnd/tceAdditionalWizardSpells'
import { isReplacementTaken } from '../../shared/dnd/featureReplacement'
import type { SheetSpell } from './spells'
import { wizardCantripGainFeatureId } from './wizardLevelUp2014'
import { Field, Stack, Text } from '../../ui'

type WizardStep = Extract<GuidedWizardStep, { kind: 'wizard_cantrip_gain' }>

type Props = {
  step: WizardStep
  edition: RulesEdition
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  knownSpells: SheetSpell[]
}

export function wizard2014LevelUpStepReady(
  step: WizardStep,
  featurePicks: FeaturePicksState,
): boolean {
  return Boolean(
    getFeaturePick(featurePicks, step.classEntryId, wizardCantripGainFeatureId(step.gainLevel)),
  )
}

export function Wizard2014LevelUpPickers({
  step,
  edition,
  featurePicks,
  onFeaturePicksChange,
  knownSpells,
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

  const additionalOn = isReplacementTaken(
    featurePicks,
    step.classEntryId,
    TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID,
  )

  const knownSlugs = useMemo(() => {
    const slugs = new Set<string>()
    for (const spell of knownSpells) {
      if (spell.class_entry_id !== step.classEntryId) continue
      const id = String(spell.catalog_id || '').trim().toLowerCase()
      if (id) slugs.add(id)
    }
    return slugs
  }, [knownSpells, step.classEntryId])

  const options = useMemo(() => {
    const rows: Array<{ id: string; label: string }> = []
    for (const row of catalog) {
      const parsed = parseSpellCatalogData(row.data)
      if (parsed.level !== 0) continue
      if (knownSlugs.has(row.slug)) continue
      if (
        !wizard2014SpellOnClassList({
          spellSlug: row.slug,
          classes: parsed.classes,
          tceAdditionalClasses: parsed.tce_additional_classes,
          additionalWizardSpellsOn: additionalOn,
        })
      ) {
        continue
      }
      rows.push({ id: row.slug, label: row.name_ru || row.slug })
    }
    return rows.sort((a, b) => a.label.localeCompare(b.label, 'ru'))
  }, [catalog, knownSlugs, additionalOn])

  const fid = wizardCantripGainFeatureId(step.gainLevel)
  const selected = getFeaturePick(featurePicks, step.classEntryId, fid) ?? ''

  if (loading) {
    return <Text tone="muted">Загрузка списка заговоров…</Text>
  }

  return (
    <Stack gap={8}>
      <Text>Новый заговор волшебника (уровень {step.gainLevel}).</Text>
      <Field label="Заговор">
        <select
          className="play-select"
          value={selected}
          onChange={(e) =>
            onFeaturePicksChange(
              setFeaturePick(featurePicks, step.classEntryId, fid, e.target.value || null),
            )
          }
        >
          <option value="">Выбери…</option>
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