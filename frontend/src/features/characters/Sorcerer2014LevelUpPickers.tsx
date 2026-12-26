/** Sorcerer 2014 level-up spell / versatility picks in guided wizard. */

import { useEffect, useMemo, useState } from 'react'
import type { RulesEdition } from '../../shared/api/characters'
import { listCatalogEntries } from '../../shared/api/catalog'
import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import { getFeaturePick, type FeaturePicksState } from '../../shared/dnd/featurePicks'
import { isReplacementTaken } from '../../shared/dnd/featureReplacement'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import { SORCERER_METAMAGIC } from '../../shared/dnd/sorcererMetamagic'
import type { SheetSpell } from './spells'
import {
  sorcererCantripGainFeatureId,
  sorcererLeveledGainFeatureId,
  sorcererSpellOptions,
  sorcererSpellSwapFeatureId,
  sorcerousVersatilityFeatureId,
  setSorcererLevelUpPick,
  type SorcererCantripGainLevel2014,
} from './sorcererLevelUp2014'
import { TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID } from '../../shared/dnd/tceAdditionalSorcererSpells'
import { spellSchoolLabelRu } from '../../shared/dnd/spellCatalog'
import { Field, Stack, Text } from '../../ui'
import {
  isOriginManagedSpellForPack,
  isSorcererOriginSpellSwapComplete,
  originPackLabelRu,
  originSpellKeyFromSheetId,
  originSpellOptionsForSwap,
  originSwapSchoolsForPack,
  sorcererOriginSpellSwapFeatureId,
} from './sorcererOriginSpellSwap2014'

type SorcererStep =
  | Extract<GuidedWizardStep, { kind: 'sorcerer_cantrip_gain' }>
  | Extract<GuidedWizardStep, { kind: 'sorcerer_leveled_known' }>
  | Extract<GuidedWizardStep, { kind: 'sorcerer_origin_spell_swap' }>
  | Extract<GuidedWizardStep, { kind: 'sorcerer_spell_swap' }>
  | Extract<GuidedWizardStep, { kind: 'sorcerous_versatility' }>

type Props = {
  step: SorcererStep
  edition: RulesEdition
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  knownSpells: SheetSpell[]
}

export function sorcerer2014LevelUpStepReady(
  step: SorcererStep,
  featurePicks: FeaturePicksState,
): boolean {
  if (step.kind === 'sorcerer_cantrip_gain') {
    return Boolean(
      getFeaturePick(featurePicks, step.classEntryId, sorcererCantripGainFeatureId(step.gainLevel)),
    )
  }
  if (step.kind === 'sorcerer_leveled_known') {
    return Boolean(
      getFeaturePick(featurePicks, step.classEntryId, sorcererLeveledGainFeatureId(step.classLevel)),
    )
  }
  if (step.kind === 'sorcerer_origin_spell_swap') {
    return isSorcererOriginSpellSwapComplete(
      featurePicks,
      step.classEntryId,
      step.classLevel,
    )
  }
  if (step.kind === 'sorcerer_spell_swap') {
    const raw = getFeaturePick(featurePicks, step.classEntryId, sorcererSpellSwapFeatureId(step.classLevel))
    return raw === 'skip' || Boolean(raw?.includes('>'))
  }
  if (step.kind === 'sorcerous_versatility') {
    return Boolean(
      getFeaturePick(featurePicks, step.classEntryId, sorcerousVersatilityFeatureId(step.classLevel)),
    )
  }
  return false
}

export function Sorcerer2014LevelUpPickers({
  step,
  edition,
  featurePicks,
  onFeaturePicksChange,
  knownSpells,
}: Props) {
  const [catalog, setCatalog] = useState<FeatSpellCatalogRow[]>([])
  const [loading, setLoading] = useState(true)
  const [swapFrom, setSwapFrom] = useState('')
  const [swapTo, setSwapTo] = useState('')
  const [versaMode, setVersaMode] = useState<'cantrip' | 'metamagic'>('metamagic')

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
    TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID,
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

  const leveledKnown = useMemo(
    () =>
      knownSpells.filter(
        (spell) =>
          spell.class_entry_id === step.classEntryId && spell.level > 0 && spell.catalog_id,
      ),
    [knownSpells, step.classEntryId],
  )

  const metamagicOptions = SORCERER_METAMAGIC

  if (loading) {
    return <Text tone="muted">Загрузка списка заклинаний…</Text>
  }

  if (step.kind === 'sorcerer_cantrip_gain') {
    const gainLevel = step.gainLevel as SorcererCantripGainLevel2014
    const fid = sorcererCantripGainFeatureId(gainLevel)
    const options = sorcererSpellOptions(catalog, {
      level: 0,
      knownSlugs,
      additionalSorcererSpellsOn: additionalOn,
    })
    const selected = getFeaturePick(featurePicks, step.classEntryId, fid) ?? ''
    return (
      <Stack gap={8}>
        <Text>Новый заговор чародея (уровень {gainLevel}).</Text>
        <Field label="Заговор">
          <select
            className="play-select"
            value={selected}
            onChange={(e) =>
              onFeaturePicksChange(
                setSorcererLevelUpPick(featurePicks, step.classEntryId, fid, e.target.value || null),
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

  if (step.kind === 'sorcerer_leveled_known') {
    const fid = sorcererLeveledGainFeatureId(step.classLevel)
    const maxCircle = Math.min(9, Math.max(1, step.classLevel))
    const options: Array<{ id: string; label: string }> = []
    for (let circle = 1; circle <= maxCircle; circle += 1) {
      for (const row of sorcererSpellOptions(catalog, {
        level: circle,
        knownSlugs,
        additionalSorcererSpellsOn: additionalOn,
      })) {
        options.push(row)
      }
    }
    const selected = getFeaturePick(featurePicks, step.classEntryId, fid) ?? ''
    return (
      <Stack gap={8}>
        <Text>+{step.picksNeeded} известное заклинание чародея.</Text>
        <Field label="Заклинание">
          <select
            className="play-select"
            value={selected}
            onChange={(e) =>
              onFeaturePicksChange(
                setSorcererLevelUpPick(featurePicks, step.classEntryId, fid, e.target.value || null),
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

  if (step.kind === 'sorcerer_origin_spell_swap') {
    const pack = step.originPackSlug
    const fid = sorcererOriginSpellSwapFeatureId(step.classLevel)
    const originSpells = knownSpells.filter(
      (spell) =>
        spell.class_entry_id === step.classEntryId &&
        isOriginManagedSpellForPack(spell, pack),
    )
    const schools = originSwapSchoolsForPack(pack)
    const schoolHint = schools.map((s) => spellSchoolLabelRu(s)).join(' / ')
    const fromSpell = originSpells.find((spell) => spell.id === swapFrom) ?? null
    const fromKey = fromSpell ? originSpellKeyFromSheetId(fromSpell, pack) : null
    const fromLevel = fromSpell?.level ?? -1
    const toOptions =
      fromKey && fromLevel >= 0
        ? originSpellOptionsForSwap({
            catalog,
            pack,
            spellLevel: fromLevel,
            knownSlugs,
            replacingSlug: fromSpell?.catalog_id ? String(fromSpell.catalog_id) : null,
            additionalSorcererSpellsOn: additionalOn,
          })
        : []
    return (
      <Stack gap={8}>
        <Text>
          {originPackLabelRu(pack)}: замена одного заклинания происхождения (тот же круг, список
          чародея, школы: {schoolHint}).
        </Text>
        <Text tone="muted">Можно пропустить, если замена не нужна.</Text>
        <Field label="Снять с листа происхождения">
          <select
            className="play-select"
            value={swapFrom}
            onChange={(e) => {
              setSwapFrom(e.target.value)
              setSwapTo('')
            }}
          >
            <option value="">—</option>
            {originSpells.map((spell) => (
              <option key={spell.id} value={spell.id}>
                {spell.name}
                {spell.level > 0 ? ` · ${spell.level} ур.` : ' · заговор'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Добавить вместо">
          <select
            className="play-select"
            value={swapTo}
            disabled={!fromKey}
            onChange={(e) => setSwapTo(e.target.value)}
          >
            <option value="">—</option>
            {toOptions.map((row) => (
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
              setSorcererLevelUpPick(
                featurePicks,
                step.classEntryId,
                fid,
                fromKey && swapTo ? `${fromKey}>${swapTo}` : 'skip',
              ),
            )
          }
        >
          {fromKey && swapTo ? 'Зафиксировать замену' : 'Пропустить замену'}
        </button>
      </Stack>
    )
  }

  if (step.kind === 'sorcerer_spell_swap') {
    const fid = sorcererSpellSwapFeatureId(step.classLevel)
    return (
      <Stack gap={8}>
        <Text tone="muted">
          Замена одного известного заклинания (можно пропустить). После повышения свободная замена
          через гримуар недоступна.
        </Text>
        <Field label="Снять">
          <select className="play-select" value={swapFrom} onChange={(e) => setSwapFrom(e.target.value)}>
            <option value="">—</option>
            {leveledKnown.map((spell) => (
              <option key={spell.id} value={String(spell.catalog_id)}>
                {spell.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Добавить вместо">
          <select className="play-select" value={swapTo} onChange={(e) => setSwapTo(e.target.value)}>
            <option value="">—</option>
            {sorcererSpellOptions(catalog, { level: 1, knownSlugs, additionalSorcererSpellsOn: additionalOn })
              .concat(
                sorcererSpellOptions(catalog, { level: 2, knownSlugs, additionalSorcererSpellsOn: additionalOn }),
              )
              .map((row) => (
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
              setSorcererLevelUpPick(
                featurePicks,
                step.classEntryId,
                fid,
                swapFrom && swapTo ? `${swapFrom}>${swapTo}` : 'skip',
              ),
            )
          }
        >
          {swapFrom && swapTo ? 'Зафиксировать замену' : 'Пропустить замену'}
        </button>
      </Stack>
    )
  }

  const fid = sorcerousVersatilityFeatureId(step.classLevel)
  const knownCantrips = knownSpells.filter(
    (spell) => spell.class_entry_id === step.classEntryId && spell.level === 0,
  )
  return (
    <Stack gap={8}>
      <Text>Универсальность чародея: замени один заговор или один вариант метамагии.</Text>
      <div className="chip-row">
        <button
          type="button"
          className={`sheet-chip${versaMode === 'metamagic' ? ' is-on' : ''}`}
          onClick={() => setVersaMode('metamagic')}
        >
          Метамагия
        </button>
        <button
          type="button"
          className={`sheet-chip${versaMode === 'cantrip' ? ' is-on' : ''}`}
          onClick={() => setVersaMode('cantrip')}
        >
          Заговор
        </button>
      </div>
      {versaMode === 'cantrip' ? (
        <Field label="Новый заговор вместо старого">
          <select
            className="play-select"
            onChange={(e) => {
              const slug = e.target.value
              if (!slug) return
              const from = knownCantrips[0]?.catalog_id ?? ''
              onFeaturePicksChange(
                setSorcererLevelUpPick(
                  featurePicks,
                  step.classEntryId,
                  fid,
                  `cantrip:${from}>${slug}`,
                ),
              )
            }}
          >
            <option value="">Выбери…</option>
            {sorcererSpellOptions(catalog, { level: 0, knownSlugs, additionalSorcererSpellsOn: additionalOn }).map(
              (row) => (
                <option key={row.id} value={row.id}>
                  {row.label}
                </option>
              ),
            )}
          </select>
        </Field>
      ) : (
        <Field label="Новая метамагия (id)">
          <select
            className="play-select"
            onChange={(e) => {
              const id = e.target.value
              if (!id) return
              onFeaturePicksChange(
                setSorcererLevelUpPick(featurePicks, step.classEntryId, fid, `metamagic:${id}`),
              )
            }}
          >
            <option value="">Выбери…</option>
            {metamagicOptions.map((row) => (
              <option key={row.id} value={row.id}>
                {row.nameRu}
              </option>
            ))}
          </select>
        </Field>
      )}
    </Stack>
  )
}