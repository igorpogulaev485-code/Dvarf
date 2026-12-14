/** Background catalog feat grant: slug(s) → auto package or setup dialog. */

import type { CatalogEntry } from '../api/catalog'
import { normalizeCampaignRules } from '../../features/lobby/campaignRules'
import {
  buildAppliedFeatPackage,
  emptyFeatPicks,
  featGrantDefFromCatalog,
  type FeatGrantDef,
  type FeatGrantPicks,
  type FeatGrantsPackage,
} from './featGrants'

export type BackgroundFeatSetupStored = {
  entry: {
    id: string
    slug: string
    name_ru: string
    name_en: string | null
    parent_id: string | null
    data: Record<string, unknown>
    source?: string | null
  }
  picks: FeatGrantPicks
  applied: FeatGrantsPackage
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** One slug, or a choice list. Empty when the background grants no feat. */
export function grantedFeatSlugsFromCatalog(
  entry: Pick<CatalogEntry, 'data'> | { data?: Record<string, unknown> | null },
): string[] {
  const data = asRecord(entry.data)
  const many = data.granted_feat_slugs
  const out: string[] = []
  const seen = new Set<string>()
  const push = (raw: unknown) => {
    if (typeof raw !== 'string') return
    const slug = raw.trim()
    if (!slug || seen.has(slug)) return
    seen.add(slug)
    out.push(slug)
  }
  if (Array.isArray(many)) {
    for (const row of many) push(row)
  }
  if (!out.length) push(data.granted_feat_slug)
  return out
}

/**
 * PHB optional rule «Черты вместо повышения характеристик».
 * No campaign → feats stay allowed (same default as campaign rules).
 */
export function featsAllowedByCampaignRules(raw: unknown): boolean {
  return normalizeCampaignRules(raw).edition_2014.feats_instead_of_asi
}

export function featGrantNeedsPlayerChoices(def: FeatGrantDef | null): boolean {
  if (!def) return true
  return def.choices.some((choice) => choice.type !== 'note')
}

export function backgroundFeatNeedsSetupDialog(input: {
  slugs: string[]
  featDef: FeatGrantDef | null
}): boolean {
  if (input.slugs.length === 0) return false
  if (input.slugs.length > 1) return true
  return featGrantNeedsPlayerChoices(input.featDef)
}

export function backgroundFeatAlreadyGranted(input: {
  featGrants: Array<{ slug: string; source: { kind: string; backgroundSlug?: string } }>
  backgroundSlug: string
  slugs: string[]
}): boolean {
  const allowed = new Set(input.slugs)
  return input.featGrants.some(
    (row) =>
      row.source.kind === 'background' &&
      row.source.backgroundSlug === input.backgroundSlug &&
      allowed.has(row.slug),
  )
}

export function buildChoicelessBackgroundFeatSetup(input: {
  entry: CatalogEntry
  characterLevel?: number
  proficientSkills?: string[]
}): BackgroundFeatSetupStored | null {
  const def = featGrantDefFromCatalog({
    slug: input.entry.slug,
    nameRu: input.entry.name_ru,
    data: input.entry.data,
  })
  if (!def || featGrantNeedsPlayerChoices(def)) return null
  const picks = emptyFeatPicks()
  return {
    entry: {
      id: input.entry.id,
      slug: input.entry.slug,
      name_ru: input.entry.name_ru,
      name_en: input.entry.name_en,
      parent_id: input.entry.parent_id,
      data: input.entry.data ?? {},
      source: input.entry.source,
    },
    picks,
    applied: buildAppliedFeatPackage({
      def,
      picks,
      characterLevel: input.characterLevel ?? 1,
      proficientSkills: input.proficientSkills,
    }),
  }
}

const STRIXHAVEN_COLLEGE_BY_BACKGROUND: Record<string, string> = {
  'lorehold-student': 'lorehold',
  'prismari-student': 'prismari',
  'quandrix-student': 'quandrix',
  'silverquill-student': 'silverquill',
  'witherbloom-student': 'witherbloom',
}

/** College enum for Strixhaven Initiate when the background already names the faculty. */
export function backgroundFeatPresetEnumIds(
  backgroundSlug: string | null | undefined,
): Record<string, string> | null {
  const college = STRIXHAVEN_COLLEGE_BY_BACKGROUND[(backgroundSlug ?? '').trim()]
  return college ? { college } : null
}

export function findFeatCatalogEntry(
  rows: CatalogEntry[],
  slug: string,
): CatalogEntry | null {
  const want = slug.trim().toLowerCase()
  return rows.find((row) => row.slug.trim().toLowerCase() === want) ?? null
}
