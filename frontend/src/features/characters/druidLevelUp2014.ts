/**
 * PHB 2014 druid: TCE cantrip versatility on ASI (optional feature).
 */

import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import {
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { isReplacementTaken } from '../../shared/dnd/featureReplacement'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import type { SpellsState } from './spells'
import { druid2014SpellOnClassList } from '../../shared/dnd/tceAdditionalDruidSpells'

const ASI_LEVELS_DRUID_2014 = [4, 8, 12, 16, 19] as const

export function isDruidClassName(className: string): boolean {
  return /друид|druid/i.test(className)
}

export function druidCantripVersatilityFeatureId(atLevel: number): string {
  return `cantrip_versatility_druid_${atLevel}`
}

function versatilityStep(input: {
  classEntryId: string
  className: string
  classLevel: number
}): Extract<GuidedWizardStep, { kind: 'druid_cantrip_versatility' }> {
  return {
    id: `druid-cantrip-versatility-${input.classLevel}:${input.classEntryId}`,
    kind: 'druid_cantrip_versatility',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Друид',
    classLevel: input.classLevel,
  }
}

function readSlug(picks: FeaturePicksState, classEntryId: string, featureId: string): string | null {
  const raw = getFeaturePick(picks, classEntryId, featureId)
  return raw?.trim().toLowerCase() || null
}

export function isDruidLevelUpPickComplete(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
): boolean {
  return Boolean(readSlug(picks, classEntryId, featureId))
}

export function withDruidLevelUpSteps(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
  },
): GuidedWizardStep[] {
  if (!isDruidClassName(input.className)) return steps
  const level = Math.max(1, Math.floor(input.classLevel) || 1)
  if (
    !(ASI_LEVELS_DRUID_2014 as readonly number[]).includes(level) ||
    !isReplacementTaken(input.featurePicks, input.classEntryId, 'cantrip_versatility_druid')
  ) {
    return steps
  }
  const fid = druidCantripVersatilityFeatureId(level)
  if (isDruidLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
    return steps
  }
  const has = steps.some(
    (row) =>
      row.kind === 'druid_cantrip_versatility' &&
      row.classEntryId === input.classEntryId &&
      row.classLevel === level,
  )
  if (has) return steps
  return [...steps, versatilityStep(input)]
}

export function druidCantripOptions(
  catalog: FeatSpellCatalogRow[],
  input: {
    knownSlugs: Set<string>
    additionalDruidSpellsOn: boolean
  },
): Array<{ id: string; label: string }> {
  return catalog
    .filter((row) => {
      const parsed = parseSpellCatalogData(row.data)
      if (parsed.level !== 0) return false
      return druid2014SpellOnClassList({
        spellSlug: row.slug,
        classes: parsed.classes,
        tceAdditionalClasses: parsed.tce_additional_classes,
        additionalDruidSpellsOn: input.additionalDruidSpellsOn,
      })
    })
    .map((row) => ({ id: row.slug, label: row.name_ru?.trim() || row.slug }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}

export function setDruidLevelUpPick(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
  value: string | null,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, featureId, value)
}

export function syncDruidLevelUpSpells(input: {
  spells: SpellsState
  featurePicks: FeaturePicksState
  classes: Array<{ id: string; name: string; level: number }>
  resolveSpell: (slug: string) => { slug: string; nameRu: string; catalogId?: string | null; level: number } | null
}): { spells: SpellsState; changed: boolean } {
  let known = [...input.spells.known]
  let changed = false

  for (const row of input.classes) {
    if (!isDruidClassName(row.name) || row.level <= 0) continue
    for (const asiLevel of ASI_LEVELS_DRUID_2014) {
      if (row.level < asiLevel) continue
      const fid = druidCantripVersatilityFeatureId(asiLevel)
      const raw = getFeaturePick(input.featurePicks, row.id, fid)
      if (!raw?.includes('>')) continue
      const [from, to] = raw.split('>')
      const fromSlug = from?.trim().toLowerCase()
      const toSlug = to?.trim().toLowerCase()
      if (!fromSlug || !toSlug || fromSlug === toSlug) continue
      const idx = known.findIndex(
        (spell) =>
          spell.class_entry_id === row.id &&
          spell.level === 0 &&
          String(spell.catalog_id || '').trim().toLowerCase() === fromSlug,
      )
      if (idx < 0) continue
      const resolved = input.resolveSpell(toSlug)
      if (!resolved) continue
      known[idx] = {
        ...known[idx]!,
        name: resolved.nameRu,
        catalog_id: resolved.catalogId ?? toSlug,
        level: 0,
      }
      changed = true
    }
  }

  if (!changed) return { spells: input.spells, changed: false }
  return { spells: { ...input.spells, known }, changed: true }
}

export function resolveDruidSpellFromCatalogRow(
  row: FeatSpellCatalogRow,
): { slug: string; nameRu: string; catalogId?: string | null; level: number } | null {
  const slug = row.slug?.trim()
  if (!slug) return null
  const parsed = parseSpellCatalogData(row.data)
  return {
    slug,
    nameRu: row.name_ru?.trim() || slug,
    catalogId: slug,
    level: parsed.level,
  }
}