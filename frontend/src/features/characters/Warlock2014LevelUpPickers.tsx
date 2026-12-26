/** Warlock 2014 level-up steps in guided wizard. */

import { useEffect, useMemo, useState } from 'react'
import { listCatalogEntries } from '../../shared/api/catalog'
import type { RulesEdition } from '../../shared/api/characters'
import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { getFeaturePick, type FeaturePicksState } from '../../shared/dnd/featurePicks'
import { isReplacementTaken } from '../../shared/dnd/featureReplacement'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import { Field, Stack, Text } from '../../ui'
import type { SheetSpell } from './spells'
import {
  applyWarlockInvocationGainPick,
  eldritchVersatilityFeatureId,
  setWarlockLevelUpPick,
  warlockCantripGainFeatureId,
  warlockLeveledGainFeatureId,
  warlockSpellOptions,
  warlockInvocationSwapFeatureId,
  warlockSpellSwapFeatureId,
} from './warlockLevelUp2014'
import { TCE_ADDITIONAL_WARLOCK_SPELLS_FEATURE_ID } from '../../shared/dnd/tceAdditionalWarlockSpells'
import {
  invocationLabel,
  warlockInvocationPickerIds,
} from '../../shared/dnd/warlockInvocations'
import { getPactBoonId } from './pactTomeEffects'
import {
  invocationIsSelectable,
  invocationPrerequisiteError,
  warlockInvocationPrerequisiteContext,
} from '../../shared/dnd/pack04SorcererWarlock'

type WarlockStep =
  | Extract<GuidedWizardStep, { kind: 'warlock_cantrip_gain' }>
  | Extract<GuidedWizardStep, { kind: 'warlock_leveled_known' }>
  | Extract<GuidedWizardStep, { kind: 'warlock_invocation_gain' }>
  | Extract<GuidedWizardStep, { kind: 'warlock_spell_swap' }>
  | Extract<GuidedWizardStep, { kind: 'warlock_invocation_swap' }>
  | Extract<GuidedWizardStep, { kind: 'eldritch_versatility' }>

type Props = {
  step: WarlockStep
  edition: RulesEdition
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  knownSpells: SheetSpell[]
  subclassSlug?: string | null
}

export function warlock2014LevelUpStepReady(step: WarlockStep, featurePicks: FeaturePicksState): boolean {
  if (step.kind === 'warlock_cantrip_gain') {
    return Boolean(getFeaturePick(featurePicks, step.classEntryId, warlockCantripGainFeatureId(step.gainLevel)))
  }
  if (step.kind === 'warlock_leveled_known') {
    return Boolean(getFeaturePick(featurePicks, step.classEntryId, warlockLeveledGainFeatureId(step.classLevel)))
  }
  if (step.kind === 'warlock_invocation_gain') {
    return Boolean(getFeaturePick(featurePicks, step.classEntryId, `warlock_invocation_gain_${step.classLevel}`))
  }
  if (step.kind === 'warlock_spell_swap') {
    const raw = getFeaturePick(featurePicks, step.classEntryId, warlockSpellSwapFeatureId(step.classLevel))
    return raw === 'skip' || Boolean(raw?.includes('>'))
  }
  if (step.kind === 'warlock_invocation_swap') {
    const raw = getFeaturePick(featurePicks, step.classEntryId, warlockInvocationSwapFeatureId(step.classLevel))
    return raw === 'skip' || Boolean(raw?.includes('>'))
  }
  if (step.kind === 'eldritch_versatility') {
    return Boolean(getFeaturePick(featurePicks, step.classEntryId, eldritchVersatilityFeatureId(step.classLevel)))
  }
  return false
}

export function Warlock2014LevelUpPickers({
  step,
  edition,
  featurePicks,
  onFeaturePicksChange,
  knownSpells,
  subclassSlug = null,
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
      .catch(() => active && setCatalog([]))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [edition])

  const additionalOn = isReplacementTaken(
    featurePicks,
    step.classEntryId,
    TCE_ADDITIONAL_WARLOCK_SPELLS_FEATURE_ID,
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

  const pact = getPactBoonId(featurePicks, step.classEntryId)
  const prereqCtx = warlockInvocationPrerequisiteContext({
    knownSpellSlugs: [...knownSlugs],
    subclassSlug,
  })

  if (loading) return <Text tone="muted">Загрузка списка заклинаний…</Text>

  if (step.kind === 'warlock_cantrip_gain' || step.kind === 'warlock_leveled_known') {
    const fid =
      step.kind === 'warlock_cantrip_gain'
        ? warlockCantripGainFeatureId(step.gainLevel)
        : warlockLeveledGainFeatureId(step.classLevel)
    const options =
      step.kind === 'warlock_cantrip_gain'
        ? warlockSpellOptions(catalog, { level: 0, knownSlugs, additionalWarlockSpellsOn: additionalOn, subclassSlug })
        : (() => {
            const maxCircle = Math.min(9, Math.max(1, step.classLevel))
            const rows: Array<{ id: string; label: string }> = []
            for (let circle = 1; circle <= maxCircle; circle += 1) {
              rows.push(
                ...warlockSpellOptions(catalog, {
                  level: circle,
                  knownSlugs,
                  additionalWarlockSpellsOn: additionalOn,
                  subclassSlug,
                }),
              )
            }
            return rows
          })()
    const selected = getFeaturePick(featurePicks, step.classEntryId, fid) ?? ''
    return (
      <Stack gap={8}>
        <Text>
          {step.kind === 'warlock_cantrip_gain'
            ? `Новый заговор колдуна (ур. ${step.gainLevel})`
            : `Новое заклинание колдуна (ур. ${step.classLevel})`}
        </Text>
        <Field label="Заклинание">
          <select
            className="play-select"
            value={selected}
            onChange={(e) =>
              onFeaturePicksChange(
                setWarlockLevelUpPick(featurePicks, step.classEntryId, fid, e.target.value || null),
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

  if (step.kind === 'warlock_invocation_gain') {
    const fid = `warlock_invocation_gain_${step.classLevel}`
    const selected = getFeaturePick(featurePicks, step.classEntryId, fid) ?? ''
    const ids = warlockInvocationPickerIds()
    return (
      <Stack gap={8}>
        <Text>Новое таинственное воззвание</Text>
        <Field label="Воззвание">
          <select
            className="play-select"
            value={selected}
            onChange={(e) =>
              onFeaturePicksChange(
                applyWarlockInvocationGainPick(
                  featurePicks,
                  step.classEntryId,
                  step.classLevel,
                  e.target.value,
                ),
              )
            }
          >
            <option value="">Выбери…</option>
            {ids.map((id) => {
              const blocked = !invocationIsSelectable(id, step.classLevel, pact, prereqCtx)
              return (
                <option key={id} value={id} disabled={blocked}>
                  {invocationLabel(id)}
                  {blocked
                    ? ` — ${invocationPrerequisiteError(id, step.classLevel, pact, prereqCtx)}`
                    : ''}
                </option>
              )
            })}
          </select>
        </Field>
      </Stack>
    )
  }

  if (step.kind === 'warlock_spell_swap' || step.kind === 'warlock_invocation_swap') {
    const fid =
      step.kind === 'warlock_spell_swap'
        ? warlockSpellSwapFeatureId(step.classLevel)
        : warlockInvocationSwapFeatureId(step.classLevel)
    return (
      <Stack gap={8}>
        <Text>Замена {step.kind === 'warlock_spell_swap' ? 'заклинания' : 'воззвания'} (необязательно)</Text>
        <button
          type="button"
          className="sheet-chip"
          onClick={() =>
            onFeaturePicksChange(setWarlockLevelUpPick(featurePicks, step.classEntryId, fid, 'skip'))
          }
        >
          Пропустить замену
        </button>
      </Stack>
    )
  }

  if (step.kind === 'eldritch_versatility') {
    const fid = eldritchVersatilityFeatureId(step.classLevel)
    return (
      <Stack gap={8}>
        <Text>Мистическая универсальность (TCE): замена заговора, дара договора или арканума.</Text>
        <button
          type="button"
          className="sheet-chip"
          onClick={() =>
            onFeaturePicksChange(setWarlockLevelUpPick(featurePicks, step.classEntryId, fid, 'skip'))
          }
        >
          Без замены
        </button>
      </Stack>
    )
  }

  return null
}