/**
 * PHB 2014 warlock: spells / cantrips / invocations on level-up (sheet guided wizard).
 */

import type { GuidedWizardStep } from '../../shared/dnd/pendingFeatureChoices'
import {
  getFeaturePick,
  getFeaturePickList,
  setFeaturePick,
  toggleFeaturePickInList,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { isReplacementTaken } from '../../shared/dnd/featureReplacement'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import type { FeatSpellCatalogRow } from '../../shared/dnd/featSpellListOptions'
import { enrichAlwaysPreparedSheetSpell } from './alwaysPreparedSpellEnrichment'
import { createSheetSpell, type SpellsState } from './spells'
import { invocationKnownCount } from '../../shared/dnd/warlockInvocations'
import { warlock2014SpellOnClassList } from '../../shared/dnd/tceAdditionalWarlockSpells'
import { pack04ExtraClassList } from '../../shared/dnd/pack04SorcererWarlock'

const WARLOCK_CANTROPS: number[] = [
  2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
]
const WARLOCK_LEVELED_KNOWN: number[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15,
]

export const WARLOCK_CANTROP_GAIN_LEVELS_2014 = [4, 10] as const
const ASI_LEVELS_WARLOCK_2014 = [4, 8, 12, 16, 19] as const

export function isWarlockClassName(className: string): boolean {
  return /колдун|warlock/i.test(className)
}

function tableAt(level: number, table: number[]): number {
  const lv = Math.max(1, Math.min(20, Math.floor(level) || 1))
  return table[lv - 1] ?? table[table.length - 1] ?? 0
}

export function warlockCantripsAtLevel(level: number): number {
  return tableAt(level, WARLOCK_CANTROPS)
}

export function warlockLeveledKnownAtLevel(level: number): number {
  return tableAt(level, WARLOCK_LEVELED_KNOWN)
}

export function warlockLeveledGainFeatureId(atLevel: number): string {
  return `warlock_leveled_known_${atLevel}`
}

export function warlockCantripGainFeatureId(atLevel: number): string {
  return `warlock_cantrip_gain_${atLevel}`
}

export function warlockInvocationGainFeatureId(atLevel: number): string {
  return `warlock_invocation_gain_${atLevel}`
}

export function warlockSpellSwapFeatureId(atLevel: number): string {
  return `warlock_spell_swap_${atLevel}`
}

export function warlockInvocationSwapFeatureId(atLevel: number): string {
  return `warlock_invocation_swap_${atLevel}`
}

export function eldritchVersatilityFeatureId(atLevel: number): string {
  return `eldritch_versatility_${atLevel}`
}

function readSlug(picks: FeaturePicksState, classEntryId: string, featureId: string): string | null {
  const raw = getFeaturePick(picks, classEntryId, featureId)
  return raw?.trim().toLowerCase() || null
}

export function isWarlockLevelUpPickComplete(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
): boolean {
  return Boolean(readSlug(picks, classEntryId, featureId))
}

export function withWarlockLevelUpSteps(
  steps: GuidedWizardStep[],
  input: {
    classEntryId: string
    className: string
    classLevel: number
    featurePicks: FeaturePicksState
    subclassSlug?: string | null
    genieKind?: string | null
  },
): GuidedWizardStep[] {
  if (!isWarlockClassName(input.className)) return steps
  const level = Math.max(1, Math.floor(input.classLevel) || 1)
  let next = steps
  const prevLevel = level - 1

  const knownDelta =
    prevLevel >= 1
      ? warlockLeveledKnownAtLevel(level) - warlockLeveledKnownAtLevel(prevLevel)
      : 0
  if (knownDelta > 0) {
    const fid = warlockLeveledGainFeatureId(level)
    if (!isWarlockLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      if (!next.some((r) => r.kind === 'warlock_leveled_known' && r.classLevel === level)) {
        next = [
          ...next,
          {
            id: `warlock-leveled-${level}:${input.classEntryId}`,
            kind: 'warlock_leveled_known',
            classEntryId: input.classEntryId,
            className: input.className.trim() || 'Колдун',
            classLevel: level,
            picksNeeded: knownDelta,
          },
        ]
      }
    }
  }

  const cantripGain = WARLOCK_CANTROP_GAIN_LEVELS_2014.find((row) => row === level)
  if (cantripGain) {
    const fid = warlockCantripGainFeatureId(cantripGain)
    if (!isWarlockLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      if (!next.some((r) => r.kind === 'warlock_cantrip_gain' && r.gainLevel === cantripGain)) {
        next = [
          ...next,
          {
            id: `warlock-cantrip-${cantripGain}:${input.classEntryId}`,
            kind: 'warlock_cantrip_gain',
            classEntryId: input.classEntryId,
            className: input.className.trim() || 'Колдун',
            classLevel: level,
            gainLevel: cantripGain,
          },
        ]
      }
    }
  }

  const invDelta =
    prevLevel >= 1 ? invocationKnownCount(level) - invocationKnownCount(prevLevel) : 0
  if (invDelta > 0) {
    const fid = warlockInvocationGainFeatureId(level)
    if (!isWarlockLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      if (!next.some((r) => r.kind === 'warlock_invocation_gain' && r.classLevel === level)) {
        next = [
          ...next,
          {
            id: `warlock-invocation-${level}:${input.classEntryId}`,
            kind: 'warlock_invocation_gain',
            classEntryId: input.classEntryId,
            className: input.className.trim() || 'Колдун',
            classLevel: level,
            picksNeeded: invDelta,
          },
        ]
      }
    }
  }

  if (level >= 2) {
    const swapId = warlockSpellSwapFeatureId(level)
    if (!getFeaturePick(input.featurePicks, input.classEntryId, swapId)) {
      if (!next.some((r) => r.kind === 'warlock_spell_swap' && r.classLevel === level)) {
        next = [
          ...next,
          {
            id: `warlock-spell-swap-${level}:${input.classEntryId}`,
            kind: 'warlock_spell_swap',
            classEntryId: input.classEntryId,
            className: input.className.trim() || 'Колдун',
            classLevel: level,
          },
        ]
      }
    }
    const invSwapId = warlockInvocationSwapFeatureId(level)
    if (!getFeaturePick(input.featurePicks, input.classEntryId, invSwapId)) {
      if (!next.some((r) => r.kind === 'warlock_invocation_swap' && r.classLevel === level)) {
        next = [
          ...next,
          {
            id: `warlock-invocation-swap-${level}:${input.classEntryId}`,
            kind: 'warlock_invocation_swap',
            classEntryId: input.classEntryId,
            className: input.className.trim() || 'Колдун',
            classLevel: level,
          },
        ]
      }
    }
  }

  if (
    (ASI_LEVELS_WARLOCK_2014 as readonly number[]).includes(level) &&
    isReplacementTaken(input.featurePicks, input.classEntryId, 'eldritch_versatility')
  ) {
    const fid = eldritchVersatilityFeatureId(level)
    if (!isWarlockLevelUpPickComplete(input.featurePicks, input.classEntryId, fid)) {
      if (!next.some((r) => r.kind === 'eldritch_versatility' && r.classLevel === level)) {
        next = [
          ...next,
          {
            id: `eldritch-versatility-${level}:${input.classEntryId}`,
            kind: 'eldritch_versatility',
            classEntryId: input.classEntryId,
            className: input.className.trim() || 'Колдун',
            classLevel: level,
          },
        ]
      }
    }
  }

  return next
}

export function warlockSpellOptions(
  catalog: FeatSpellCatalogRow[],
  input: {
    level: number
    knownSlugs: Set<string>
    additionalWarlockSpellsOn: boolean
    subclassSlug?: string | null
    genieKind?: string | null
  },
): Array<{ id: string; label: string }> {
  return catalog
    .filter((row) => {
      const parsed = parseSpellCatalogData(row.data)
      if (parsed.level !== input.level) return false
      const onList =
        warlock2014SpellOnClassList({
          spellSlug: row.slug,
          classes: parsed.classes,
          tceAdditionalClasses: parsed.tce_additional_classes,
          additionalWarlockSpellsOn: input.additionalWarlockSpellsOn,
        }) ||
        pack04ExtraClassList({
          catalogClasses: parsed.classes,
          spellSlug: row.slug,
          shelfSlug: 'warlock',
          subclassSlug: input.subclassSlug,
          genieKind: input.genieKind,
        })
      return onList
    })
    .filter((row) => !input.knownSlugs.has(row.slug.trim().toLowerCase()))
    .map((row) => ({ id: row.slug, label: row.name_ru?.trim() || row.slug }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}

export function setWarlockLevelUpPick(
  picks: FeaturePicksState,
  classEntryId: string,
  featureId: string,
  value: string | null,
): FeaturePicksState {
  return setFeaturePick(picks, classEntryId, featureId, value)
}

export function applyWarlockInvocationGainPick(
  picks: FeaturePicksState,
  classEntryId: string,
  atLevel: number,
  invocationId: string,
): FeaturePicksState {
  const fid = warlockInvocationGainFeatureId(atLevel)
  const trimmed = invocationId.trim()
  let next = setFeaturePick(picks, classEntryId, fid, trimmed)
  if (trimmed) {
    const list = getFeaturePickList(picks, classEntryId, 'eldritch_invocations')
    if (!list.includes(trimmed)) {
      next = toggleFeaturePickInList(
        next,
        classEntryId,
        'eldritch_invocations',
        trimmed,
        invocationKnownCount(atLevel),
      )
    }
  }
  return next
}

function managedSpellId(prefix: string, classEntryId: string, slug: string): string {
  return `feature-spell:${prefix}:${classEntryId}:${slug}`
}

/** Apply TCE Eldritch Versatility pick from ASI level-up (cantrip / pact / invocation). */
export function applyEldritchVersatilityPick(
  picks: FeaturePicksState,
  classEntryId: string,
  atLevel: number,
): FeaturePicksState {
  const raw = getFeaturePick(picks, classEntryId, eldritchVersatilityFeatureId(atLevel))
  if (!raw || raw === 'skip') return picks
  if (raw.startsWith('pact:')) {
    const boon = raw.slice('pact:'.length).trim()
    if (boon === 'blade' || boon === 'chain' || boon === 'tome' || boon === 'talisman') {
      return setFeaturePick(picks, classEntryId, 'pact_boon', boon)
    }
    return picks
  }
  if (raw.startsWith('invocation:')) {
    const body = raw.slice('invocation:'.length)
    const [from, to] = body.split('>')
    const fromId = from?.trim()
    const toId = to?.trim()
    if (!fromId || !toId || fromId === toId) return picks
    const list = getFeaturePickList(picks, classEntryId, 'eldritch_invocations')
    const idx = list.indexOf(fromId)
    if (idx < 0) return picks
    const nextList = [...list]
    nextList[idx] = toId
    return setFeaturePick(
      picks,
      classEntryId,
      'eldritch_invocations',
      nextList.length ? nextList.join(',') : null,
    )
  }
  return picks
}

export function syncWarlockLevelUpSpells(input: {
  spells: SpellsState
  featurePicks: FeaturePicksState
  classes: Array<{ id: string; name: string; level: number }>
  resolveSpell: (slug: string) => { slug: string; nameRu: string; catalogId?: string | null; level: number } | null
}): { spells: SpellsState; featurePicks: FeaturePicksState; changed: boolean } {
  let known = [...input.spells.known]
  let featurePicks = input.featurePicks
  let changed = false

  for (const row of input.classes) {
    if (!isWarlockClassName(row.name) || row.level <= 0) continue
    for (const asiLevel of ASI_LEVELS_WARLOCK_2014) {
      if (row.level < asiLevel) continue
      const nextPicks = applyEldritchVersatilityPick(featurePicks, row.id, asiLevel)
      if (nextPicks !== featurePicks) {
        featurePicks = nextPicks
        changed = true
      }
      const versaRaw = getFeaturePick(featurePicks, row.id, eldritchVersatilityFeatureId(asiLevel))
      if (versaRaw?.startsWith('cantrip:')) {
        const body = versaRaw.slice('cantrip:'.length)
        const [from, to] = body.split('>')
        const fromSlug = from?.trim().toLowerCase()
        const toSlug = to?.trim().toLowerCase()
        if (fromSlug && toSlug && fromSlug !== toSlug) {
          const idx = known.findIndex(
            (spell) =>
              spell.class_entry_id === row.id &&
              spell.level === 0 &&
              String(spell.catalog_id || '').trim().toLowerCase() === fromSlug,
          )
          if (idx >= 0) {
            const resolved = input.resolveSpell(toSlug)
            if (resolved) {
              known[idx] = {
                ...known[idx]!,
                name: resolved.nameRu,
                catalog_id: resolved.catalogId ?? toSlug,
                level: 0,
              }
              changed = true
            }
          }
        }
      }
    }
    for (let lv = 2; lv <= Math.min(20, row.level); lv += 1) {
      const swapRaw = getFeaturePick(input.featurePicks, row.id, warlockSpellSwapFeatureId(lv))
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
      const invSwapRaw = getFeaturePick(featurePicks, row.id, warlockInvocationSwapFeatureId(lv))
      if (invSwapRaw?.includes('>')) {
        const [from, to] = invSwapRaw.split('>')
        const fromId = from?.trim()
        const toId = to?.trim()
        if (fromId && toId && fromId !== toId) {
          const list = getFeaturePickList(featurePicks, row.id, 'eldritch_invocations')
          const idx = list.indexOf(fromId)
          if (idx >= 0) {
            const nextList = [...list]
            nextList[idx] = toId
            featurePicks = setFeaturePick(
              featurePicks,
              row.id,
              'eldritch_invocations',
              nextList.join(','),
            )
            changed = true
          }
        }
      }
    }

    for (let lv = 1; lv <= Math.min(20, row.level); lv += 1) {
      const fid = warlockLeveledGainFeatureId(lv)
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
            class_slug: 'warlock',
            class_entry_id: row.id,
            prepared: true,
            source_kind: 'feature',
          },
          resolved.nameRu,
        ),
      )
      changed = true
    }

    for (const gainLevel of WARLOCK_CANTROP_GAIN_LEVELS_2014) {
      if (row.level < gainLevel) continue
      const fid = warlockCantripGainFeatureId(gainLevel)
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
            class_slug: 'warlock',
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

  if (!changed) {
    return { spells: input.spells, featurePicks: input.featurePicks, changed: false }
  }
  return {
    spells: { ...input.spells, known },
    featurePicks,
    changed: true,
  }
}

export function resolveWarlockSpellFromCatalogRow(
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