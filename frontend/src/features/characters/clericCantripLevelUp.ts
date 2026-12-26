/**
 * PHB 2014 cleric: +1 cantrip known at class levels 4 and 10 (guided level-up pick).
 */

import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import {
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import { spellOptionsForClassList } from '../../shared/dnd/featSpellListOptions'
import { enrichAlwaysPreparedSheetSpell } from './alwaysPreparedSpellEnrichment'
import { createSheetSpell, type SpellsState } from './spells'

export const CLERIC_CANTROP_GAIN_LEVELS_2014 = [4, 10] as const
export type ClericCantripGainLevel2014 = (typeof CLERIC_CANTROP_GAIN_LEVELS_2014)[number]

export function isClericClassName(className: string): boolean {
  return /жрец|cleric/i.test(className)
}

export function clericCantripGainFeatureId(gainLevel: ClericCantripGainLevel2014): string {
  return `cleric_cantrip_gain_${gainLevel}`
}

export function readClericCantripGainSlug(
  picks: FeaturePicksState,
  classEntryId: string,
  gainLevel: ClericCantripGainLevel2014,
): string | null {
  const raw = getFeaturePick(picks, classEntryId, clericCantripGainFeatureId(gainLevel))
  return raw?.trim().toLowerCase() || null
}

export function isClericCantripGainComplete(
  picks: FeaturePicksState,
  classEntryId: string,
  gainLevel: ClericCantripGainLevel2014,
): boolean {
  return Boolean(readClericCantripGainSlug(picks, classEntryId, gainLevel))
}

export function clericCantripGainWizardStep(input: {
  classEntryId: string
  className: string
  classLevel: number
  gainLevel: ClericCantripGainLevel2014
}): Extract<GuidedWizardStep, { kind: 'cleric_cantrip_gain' }> {
  return {
    id: `cleric-cantrip-${input.gainLevel}:${input.classEntryId}`,
    kind: 'cleric_cantrip_gain',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Жрец',
    classLevel: Math.max(1, Math.floor(input.classLevel) || 1),
    gainLevel: input.gainLevel,
  }
}

export function withClericCantripGainStep(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
  },
): GuidedWizardStep[] {
  if (!isClericClassName(input.className)) return steps
  const level = Math.max(1, Math.floor(input.classLevel) || 1)
  const gainLevel = CLERIC_CANTROP_GAIN_LEVELS_2014.find((row) => row === level)
  if (!gainLevel) return steps
  if (isClericCantripGainComplete(input.featurePicks, input.classEntryId, gainLevel)) {
    return steps
  }
  if (
    steps.some(
      (row) =>
        row.kind === 'cleric_cantrip_gain' &&
        row.classEntryId === input.classEntryId &&
        row.gainLevel === gainLevel,
    )
  ) {
    return steps
  }
  return [...steps, clericCantripGainWizardStep({ ...input, gainLevel })]
}

export type ClericCantripResolved = {
  slug: string
  nameRu: string
  catalogId?: string | null
}

function managedCantripId(classEntryId: string, gainLevel: ClericCantripGainLevel2014): string {
  return `feature-spell:${clericCantripGainFeatureId(gainLevel)}:${classEntryId}`
}

export function clericCantripOptions(
  catalog: FeatSpellCatalogRow[],
  knownSlugs: Set<string>,
): Array<{ id: string; label: string }> {
  return spellOptionsForClassList({
    spells: catalog,
    classSlug: 'cleric',
    level: 0,
  })
    .filter((row) => !knownSlugs.has(row.id))
    .map((row) => ({ id: row.id, label: row.label_ru }))
}

export function setClericCantripGainPick(
  picks: FeaturePicksState,
  classEntryId: string,
  gainLevel: ClericCantripGainLevel2014,
  slug: string | null,
): FeaturePicksState {
  return setFeaturePick(
    picks,
    classEntryId,
    clericCantripGainFeatureId(gainLevel),
    slug,
  )
}

export function syncClericCantripGains(input: {
  spells: SpellsState
  featurePicks: FeaturePicksState
  classes: Array<{ id: string; name: string; level: number }>
  resolveSpell: (slug: string) => ClericCantripResolved | null
}): { spells: SpellsState; changed: boolean } {
  let known = [...input.spells.known]
  let changed = false
  const managedPrefix = 'feature-spell:cleric_cantrip_gain_'
  const before = known.length
  known = known.filter((row) => !row.id.startsWith(managedPrefix))
  if (known.length !== before) changed = true

  for (const row of input.classes) {
    if (!isClericClassName(row.name) || row.level <= 0) continue
    for (const gainLevel of CLERIC_CANTROP_GAIN_LEVELS_2014) {
      if (row.level < gainLevel) continue
      const slug = readClericCantripGainSlug(input.featurePicks, row.id, gainLevel)
      if (!slug) continue
      const resolved = input.resolveSpell(slug)
      if (!resolved) continue
      const id = managedCantripId(row.id, gainLevel)
      const existing = input.spells.known.find((spell) => spell.id === id)
      const created = enrichAlwaysPreparedSheetSpell(
        {
          ...(existing ?? createSheetSpell()),
          id,
          name: resolved.nameRu,
          level: 0,
          catalog_id: resolved.catalogId ?? slug,
          class_slug: 'cleric',
          class_entry_id: row.id,
          prepared: true,
          source_kind: 'feature',
        },
        resolved.nameRu,
      )
      if (
        !existing ||
        existing.name !== created.name ||
        existing.catalog_id !== created.catalog_id
      ) {
        changed = true
      }
      known.push(created)
    }
  }

  if (!changed) return { spells: input.spells, changed: false }
  return { spells: { ...input.spells, known }, changed: true }
}

export function resolveClericCantripFromCatalogRow(
  row: FeatSpellCatalogRow,
): ClericCantripResolved | null {
  const slug = row.slug?.trim()
  if (!slug) return null
  const parsed = parseSpellCatalogData(row.data)
  if (parsed.level !== 0) return null
  return {
    slug,
    nameRu: row.name_ru?.trim() || slug,
    catalogId: slug,
  }
}