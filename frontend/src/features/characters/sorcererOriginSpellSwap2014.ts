/**
 * C-74: Aberrant Mind / Clockwork Soul — one optional origin-spell swap per sorcerer level.
 */

import type { FeaturePicksState } from '../../shared/dnd/featurePicks'
import { getFeaturePick } from '../../shared/dnd/featurePicks'
import { parseSpellCatalogData } from '../../shared/dnd/spellCatalog'
import { sorcerer2014SpellOnClassList } from '../../shared/dnd/tceAdditionalSorcererSpells'
import { spellKeyFromName, type SheetSpell } from './spells'

export type SorcererOriginPackSlug = 'aberrant_mind' | 'clockwork_soul'

const PACKS: Record<
  SorcererOriginPackSlug,
  { labelRu: string; schools: readonly string[] }
> = {
  aberrant_mind: {
    labelRu: 'Аберрантный разум',
    schools: ['divination', 'enchantment'],
  },
  clockwork_soul: {
    labelRu: 'Заводная душа',
    schools: ['abjuration', 'transmutation'],
  },
}

export function sorcererOriginPackFromSubclass(
  subclassSlug: string | null | undefined,
): SorcererOriginPackSlug | null {
  const slug = (subclassSlug ?? '').trim().toLowerCase()
  if (slug === 'aberrant_mind') return 'aberrant_mind'
  if (slug === 'clockwork_soul') return 'clockwork_soul'
  return null
}

export function sorcererOriginSpellSwapFeatureId(atLevel: number): string {
  return `sorcerer_origin_spell_swap_${atLevel}`
}

export function originSwapSchoolsForPack(pack: SorcererOriginPackSlug): readonly string[] {
  return PACKS[pack].schools
}

export function originPackLabelRu(pack: SorcererOriginPackSlug): string {
  return PACKS[pack].labelRu
}

export function spellSchoolAllowedForOriginSwap(
  school: string,
  pack: SorcererOriginPackSlug,
): boolean {
  const key = school.trim().toLowerCase()
  return originSwapSchoolsForPack(pack).includes(key)
}

export function isOriginManagedSpellForPack(spell: SheetSpell, pack: SorcererOriginPackSlug): boolean {
  return spell.id.includes(`:${pack}:`) && spell.prepared_locked === true
}

/** Origin slot key (from sheet id suffix) → catalog slug replacement. */
export function collectOriginSpellOverrides(input: {
  featurePicks: FeaturePicksState
  classEntryId: string
  throughLevel: number
}): Record<string, string> {
  const out: Record<string, string> = {}
  const cap = Math.min(20, Math.max(1, Math.floor(input.throughLevel) || 1))
  for (let lv = 2; lv <= cap; lv += 1) {
    const raw = getFeaturePick(
      input.featurePicks,
      input.classEntryId,
      sorcererOriginSpellSwapFeatureId(lv),
    )
    if (!raw || raw === 'skip' || !raw.includes('>')) continue
    const [fromKey, toSlug] = raw.split('>')
    const key = fromKey?.trim().toLowerCase()
    const slug = toSlug?.trim().toLowerCase()
    if (key && slug) out[key] = slug
  }
  return out
}

export function isSorcererOriginSpellSwapComplete(
  featurePicks: FeaturePicksState,
  classEntryId: string,
  classLevel: number,
): boolean {
  const raw = getFeaturePick(
    featurePicks,
    classEntryId,
    sorcererOriginSpellSwapFeatureId(classLevel),
  )
  return raw === 'skip' || Boolean(raw?.includes('>'))
}

export function originSpellOptionsForSwap(input: {
  catalog: Array<{ slug: string; name_ru: string; data: Record<string, unknown> }>
  pack: SorcererOriginPackSlug
  spellLevel: number
  knownSlugs: Set<string>
  replacingSlug: string | null
  additionalSorcererSpellsOn: boolean
}): Array<{ id: string; label: string }> {
  const level = Math.floor(input.spellLevel)
  const replace = input.replacingSlug?.trim().toLowerCase() || null
  const out: Array<{ id: string; label: string }> = []
  for (const row of input.catalog) {
    const parsed = parseSpellCatalogData(row.data)
    if (parsed.level !== level) continue
    if (
      !sorcerer2014SpellOnClassList({
        spellSlug: row.slug,
        classes: parsed.classes,
        tceAdditionalClasses: parsed.tce_additional_classes,
        additionalSorcererSpellsOn: input.additionalSorcererSpellsOn,
      })
    ) {
      continue
    }
    if (!spellSchoolAllowedForOriginSwap(parsed.school, input.pack)) continue
    const slug = row.slug.trim().toLowerCase()
    if (input.knownSlugs.has(slug) && slug !== replace) continue
    out.push({
      id: slug,
      label: `${row.name_ru?.trim() || slug} · ${level} ур.`,
    })
  }
  return out.sort((a, b) => a.label.localeCompare(b.label, 'ru'))
}

export function originSpellKeyFromSheetId(spell: SheetSpell, pack: SorcererOriginPackSlug): string | null {
  const marker = `:${pack}:`
  const idx = spell.id.indexOf(marker)
  if (idx < 0) return null
  return spell.id.slice(idx + marker.length).trim().toLowerCase() || null
}

export function defaultOriginKeyFromRowName(name: string): string {
  return spellKeyFromName(name).trim().toLowerCase()
}