/**
 * PHB 2014 sorcerer: spells known / cantrips on level-up (sheet guided wizard).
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
import { enrichAlwaysPreparedSheetSpell } from './alwaysPreparedSpellEnrichment'
import { createSheetSpell, type SpellsState } from './spells'
import { sorcerer2014SpellOnClassList } from '../../shared/dnd/tceAdditionalSorcererSpells'
import {
  isSorcererOriginSpellSwapComplete,
  sorcererOriginPackFromSubclass,
  type SorcererOriginPackSlug,
} from './sorcererOriginSpellSwap2014'

const SORCERER_CANTRIPS: number[] = [
  4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6,
]
const SORCERER_LEVELED_KNOWN: number[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15,
]

export const SORCERER_CANTROP_GAIN_LEVELS_2014 = [4, 10] as const
export type SorcererCantripGainLevel2014 = (typeof SORCERER_CANTROP_GAIN_LEVELS_2014)[number]

const ASI_LEVELS_SORCERER_2014 = [4, 8, 12, 16, 19] as const

export function isSorcererClassName(className: string): boolean {
  return /чародей|sorcerer/i.test(className)
}

function tableAt(level: number, table: number[]): number {
  const lv = Math.max(1, Math.min(20, Math.floor(level) || 1))
  return table[lv - 1] ?? table[table.length - 1] ?? 0
}

export function sorcererCantripsAtLevel(level: number): number {
  return tableAt(level, SORCERER_CANTRIPS)
}

export function sorcererLeveledKnownAtLevel(level: number): number {
  return tableAt(level, SORCERER_LEVELED_KNOWN)
}

export function sorcererLeveledGainFeatureId(atLevel: number): string {
  return `sorcerer_leveled_known_${atLevel}`
}

export function sorcererCantripGainFeatureId(gainLevel: SorcererCantripGainLevel2014): string {
  return `sorcerer_cantrip_gain_${gainLevel}`
}

export function sorcererSpellSwapFeatureId(atLevel: number): string {
  return `sorcerer_spell_swap_${atLevel}`
}

export function sorcerousVersatilityFeatureId(atLevel: number): string {
  return `sorcerous_versatility_${atLevel}`
}

function readSlug(picks: FeaturePicksState, classEntryId: string, featureId: string): string | null {
  const raw = getFeaturePick(picks, classEntryId, featureId)
  return raw?.trim().toLowerCase() || null
}

export function isSorcererLevelUpPickComplete(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
): boolean {
  return Boolean(readSlug(picks, classEntryId, featureId))
}

function sorcererCantripStep(input: {
  classEntryId: string
  className: string
  classLevel: number
  gainLevel: SorcererCantripGainLevel2014
}): Extract<GuidedWizardStep, { kind: 'sorcerer_cantrip_gain' }> {
  return {
    id: `sorcerer-cantrip-${input.gainLevel}:${input.classEntryId}`,
    kind: 'sorcerer_cantrip_gain',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Чародей',
    classLevel: input.classLevel,
    gainLevel: input.gainLevel,
  }
}

function sorcererLeveledStep(input: {
  classEntryId: string
  className: string
  classLevel: number
  picksNeeded: number
}): Extract<GuidedWizardStep, { kind: 'sorcerer_leveled_known' }> {
  return {
    id: `sorcerer-leveled-${input.classLevel}:${input.classEntryId}`,
    kind: 'sorcerer_leveled_known',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Чародей',
    classLevel: input.classLevel,
    picksNeeded: input.picksNeeded,
  }
}

function sorcererOriginSwapStep(input: {
  classEntryId: string
  className: string
  classLevel: number
  originPackSlug: SorcererOriginPackSlug
}): Extract<GuidedWizardStep, { kind: 'sorcerer_origin_spell_swap' }> {
  return {
    id: `sorcerer-origin-swap-${input.classLevel}:${input.classEntryId}`,
    kind: 'sorcerer_origin_spell_swap',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Чародей',
    classLevel: input.classLevel,
    originPackSlug: input.originPackSlug,
  }
}

function sorcererSwapStep(input: {
  classEntryId: string
  className: string
  classLevel: number
}): Extract<GuidedWizardStep, { kind: 'sorcerer_spell_swap' }> {
  return {
    id: `sorcerer-swap-${input.classLevel}:${input.classEntryId}`,
    kind: 'sorcerer_spell_swap',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Чародей',
    classLevel: input.classLevel,
  }
}

function versatilityStep(input: {
  classEntryId: string
  className: string
  classLevel: number
}): Extract<GuidedWizardStep, { kind: 'sorcerous_versatility' }> {
  return {
    id: `sorcerous-versatility-${input.classLevel}:${input.classEntryId}`,
    kind: 'sorcerous_versatility',
    classEntryId: input.classEntryId,
    className: input.className.trim() || 'Чародей',
    classLevel: input.classLevel,
  }
}

export function withSorcererLevelUpSteps(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
    subclassSlug?: string | null
  },
): GuidedWizardStep[] {
  if (!isSorcererClassName(input.className)) return steps
  const level = Math.max(1, Math.floor(input.classLevel) || 1)
  let next = steps

  const prevLevel = level - 1
  const knownDelta =
    prevLevel >= 1 ? sorcererLeveledKnownAtLevel(level) - sorcererLeveledKnownAtLevel(prevLevel) : 0
  if (knownDelta > 0) {
    const fid = sorcererLeveledGainFeatureId(level)
    if (!isSorcererLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      const has = next.some(
        (row) => row.kind === 'sorcerer_leveled_known' && row.classEntryId === input.classEntryId && row.classLevel === level,
      )
      if (!has) {
        next = [
          ...next,
          sorcererLeveledStep({
            ...input,
            picksNeeded: knownDelta,
          }),
        ]
      }
    }
  }

  const gainLevel = SORCERER_CANTROP_GAIN_LEVELS_2014.find((row) => row === level)
  if (gainLevel) {
    const fid = sorcererCantripGainFeatureId(gainLevel)
    if (!isSorcererLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      const has = next.some(
        (row) =>
          row.kind === 'sorcerer_cantrip_gain' &&
          row.classEntryId === input.classEntryId &&
          row.gainLevel === gainLevel,
      )
      if (!has) {
        next = [...next, sorcererCantripStep({ ...input, gainLevel })]
      }
    }
  }

  const originPack = sorcererOriginPackFromSubclass(input.subclassSlug)
  if (level >= 2 && originPack) {
    if (
      !isSorcererOriginSpellSwapComplete(input.featurePicks, input.classEntryId, level)
    ) {
      const has = next.some(
        (row) =>
          row.kind === 'sorcerer_origin_spell_swap' &&
          row.classEntryId === input.classEntryId &&
          row.classLevel === level,
      )
      if (!has) {
        next = [
          ...next,
          sorcererOriginSwapStep({
            ...input,
            originPackSlug: originPack,
          }),
        ]
      }
    }
  }

  if (level >= 2) {
    const swapId = sorcererSpellSwapFeatureId(level)
    if (!getFeaturePick(input.featurePicks, input.classEntryId, swapId)) {
      const has = next.some(
        (row) =>
          row.kind === 'sorcerer_spell_swap' &&
          row.classEntryId === input.classEntryId &&
          row.classLevel === level,
      )
      if (!has) {
        next = [...next, sorcererSwapStep(input)]
      }
    }
  }

  if (
    (ASI_LEVELS_SORCERER_2014 as readonly number[]).includes(level) &&
    isReplacementTaken(input.featurePicks, input.classEntryId, 'sorcerous_versatility')
  ) {
    const fid = sorcerousVersatilityFeatureId(level)
    if (!isSorcererLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      const has = next.some(
        (row) =>
          row.kind === 'sorcerous_versatility' &&
          row.classEntryId === input.classEntryId &&
          row.classLevel === level,
      )
      if (!has) {
        next = [...next, versatilityStep(input)]
      }
    }
  }

  return next
}

export function sorcererSpellOptions(
  catalog: FeatSpellCatalogRow[],
  input: {
    level: number
    knownSlugs: Set<string>
    additionalSorcererSpellsOn: boolean
  },
): Array<{ id: string; label: string }> {
  return catalog
    .filter((row) => {
      const parsed = parseSpellCatalogData(row.data)
      if (parsed.level !== input.level) return false
      return sorcerer2014SpellOnClassList({
        spellSlug: row.slug,
        classes: parsed.classes,
        tceAdditionalClasses: parsed.tce_additional_classes,
        additionalSorcererSpellsOn: input.additionalSorcererSpellsOn,
      })
    })
    .filter((row) => !input.knownSlugs.has(row.slug.trim().toLowerCase()))
    .map((row) => ({ id: row.slug, label: row.name_ru?.trim() || row.slug }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}

export function setSorcererLevelUpPick(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
  value: string | null,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, featureId, value)
}

function managedSpellId(prefix: string, classEntryId: string, slug: string): string {
  return `feature-spell:${prefix}:${classEntryId}:${slug}`
}

export function syncSorcererLevelUpSpells(input: {
  spells: SpellsState
  featurePicks: FeaturePicksState
  classes: Array<{ id: string; name: string; level: number }>
  resolveSpell: (slug: string) => { slug: string; nameRu: string; catalogId?: string | null; level: number } | null
}): { spells: SpellsState; changed: boolean } {
  let known = [...input.spells.known]
  let changed = false

  for (const row of input.classes) {
    if (!isSorcererClassName(row.name) || row.level <= 0) continue
    for (let lv = 2; lv <= Math.min(20, row.level); lv += 1) {
      const swapRaw = getFeaturePick(input.featurePicks, row.id, sorcererSpellSwapFeatureId(lv))
      if (swapRaw?.includes('>')) {
        const [from, to] = swapRaw.split('>')
        const fromSlug = from?.trim().toLowerCase()
        const toSlug = to?.trim().toLowerCase()
        if (fromSlug && toSlug && fromSlug !== toSlug) {
          const idx = known.findIndex(
            (spell) =>
              spell.class_entry_id === row.id &&
              spell.level > 0 &&
              String(spell.catalog_id || '').trim().toLowerCase() === fromSlug,
          )
          if (idx >= 0) {
            const resolved = input.resolveSpell(toSlug)
            if (resolved) {
              known[idx] = {
                ...known[idx]!,
                name: resolved.nameRu,
                catalog_id: resolved.catalogId ?? toSlug,
                level: resolved.level,
              }
              changed = true
            }
          }
        }
      }
    }

    for (let lv = 2; lv <= Math.min(20, row.level); lv += 1) {
      const fid = sorcererLeveledGainFeatureId(lv)
      const slug = readSlug(input.featurePicks, row.id, fid)
      if (!slug) continue
      const resolved = input.resolveSpell(slug)
      if (!resolved || resolved.level <= 0) continue
      const id = managedSpellId(fid, row.id, slug)
      if (known.some((spell) => spell.id === id)) continue
      known.push(
        enrichAlwaysPreparedSheetSpell(
          {
            ...createSheetSpell(),
            id,
            name: resolved.nameRu,
            level: resolved.level,
            catalog_id: resolved.catalogId ?? slug,
            class_slug: 'sorcerer',
            class_entry_id: row.id,
            prepared: true,
            source_kind: 'feature',
          },
          resolved.nameRu,
        ),
      )
      changed = true
    }

    for (const gainLevel of SORCERER_CANTROP_GAIN_LEVELS_2014) {
      if (row.level < gainLevel) continue
      const fid = sorcererCantripGainFeatureId(gainLevel)
      const slug = readSlug(input.featurePicks, row.id, fid)
      if (!slug) continue
      const resolved = input.resolveSpell(slug)
      if (!resolved) continue
      const id = managedSpellId(fid, row.id, slug)
      if (known.some((spell) => spell.id === id)) continue
      known.push(
        enrichAlwaysPreparedSheetSpell(
          {
            ...createSheetSpell(),
            id,
            name: resolved.nameRu,
            level: 0,
            catalog_id: resolved.catalogId ?? slug,
            class_slug: 'sorcerer',
            class_entry_id: row.id,
            prepared: true,
            source_kind: 'feature',
          },
          resolved.nameRu,
        ),
      )
      changed = true
    }
  }

  if (!changed) return { spells: input.spells, changed: false }
  return { spells: { ...input.spells, known }, changed: true }
}

export function resolveSorcererSpellFromCatalogRow(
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