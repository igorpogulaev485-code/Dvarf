/**
 * One-shot class catalog heal on sheet open (2014 wave): names, descriptions,
 * resource formulas. Player notes and gold stay untouched.
 */

import type { CatalogEntry } from '../../shared/api/catalog'
import type { ClassLevelEntry } from '../../shared/dnd/classLevels'
import { totalCharacterLevel } from '../../shared/dnd/classLevels'
import type { UnlockedFeature } from '../../shared/dnd/classFeatures'
import {
  desiredResourcesFromFeatures,
  disambiguateFeatureResourceNames,
  syncFeatureResources,
} from '../../shared/dnd/featureResources'
import { resolveClassSlug } from '../../shared/dnd/multiclassRules'
import type { CompanionEntry } from './companions'
import type { IdentityExtras } from './identity'
import type { InventoryState } from './inventory'
import type { PlayState } from './play'
import { sheetSpellFromCatalog, type SheetSpell, type SpellsState } from './spells'
import type { TextBlock } from './textBlocks'
import type { CustomFeature } from './customFeatures'

export type ClassSheetHealDraftSlice = {
  classes: ClassLevelEntry[]
  identity: IdentityExtras
  spells: SpellsState
  play: PlayState
  companions: CompanionEntry[]
  inventory: InventoryState
  textBlocks: TextBlock[]
  customFeatures: CustomFeature[]
}

function catalogByIdAndSlug(rows: readonly CatalogEntry[]): {
  byId: Map<string, CatalogEntry>
  bySlug: Map<string, CatalogEntry>
} {
  const byId = new Map<string, CatalogEntry>()
  const bySlug = new Map<string, CatalogEntry>()
  for (const row of rows) {
    byId.set(row.id, row)
    bySlug.set(row.slug, row)
  }
  return { byId, bySlug }
}

function resolveCatalogEntry(
  maps: { byId: Map<string, CatalogEntry>; bySlug: Map<string, CatalogEntry> },
  id: string | null | undefined,
  slug: string | null | undefined,
): CatalogEntry | null {
  const key = (id ?? '').trim()
  if (key) {
    const hit = maps.byId.get(key) ?? maps.bySlug.get(key)
    if (hit) return hit
  }
  const slugKey = (slug ?? '').trim()
  if (slugKey) return maps.bySlug.get(slugKey) ?? maps.byId.get(slugKey) ?? null
  return null
}

function refreshClassDisplayNames(input: {
  classes: ClassLevelEntry[]
  classCatalog: { byId: Map<string, CatalogEntry>; bySlug: Map<string, CatalogEntry> }
  subclassCatalog: { byId: Map<string, CatalogEntry>; bySlug: Map<string, CatalogEntry> }
  identity: IdentityExtras
}): { classes: ClassLevelEntry[]; identity: IdentityExtras; changed: boolean } {
  let changed = false
  const classes = input.classes.map((row) => {
    const entry = resolveCatalogEntry(
      input.classCatalog,
      row.catalog_id,
      resolveClassSlug(row.name),
    )
    let next = row
    if (entry && entry.name_ru.trim() && entry.name_ru !== row.name) {
      next = { ...next, name: entry.name_ru, catalog_id: entry.id }
      changed = true
    }
    const subEntry = resolveCatalogEntry(
      input.subclassCatalog,
      row.subclass_catalog_id,
      row.subclass_catalog_id,
    )
    if (subEntry && subEntry.name_ru.trim() && subEntry.name_ru !== row.subclass_name) {
      next = { ...next, subclass_name: subEntry.name_ru, subclass_catalog_id: subEntry.id }
      changed = true
    }
    return next
  })

  const primary = classes[0]
  const primarySubclass = primary?.subclass_name?.trim() ?? ''
  const identity =
    primarySubclass && primarySubclass !== input.identity.subclassName
      ? { ...input.identity, subclassName: primarySubclass }
      : input.identity
  if (identity !== input.identity) changed = true
  return { classes, identity, changed }
}

function isClassGrantedSpell(spell: SheetSpell): boolean {
  if (spell.source_kind === 'custom') return false
  return spell.source_kind === 'feature' || spell.source_kind === 'subclass'
}

function mergeCatalogSpellFields(
  spell: SheetSpell,
  fromCatalog: SheetSpell,
): SheetSpell {
  return {
    ...spell,
    catalog_id: spell.catalog_id ?? fromCatalog.catalog_id,
    name: fromCatalog.name || spell.name,
    level: Number.isFinite(spell.level) ? spell.level : fromCatalog.level,
    casting_time: fromCatalog.casting_time || spell.casting_time,
    range: fromCatalog.range || spell.range,
    attack_or_save: fromCatalog.attack_or_save || spell.attack_or_save,
    damage: fromCatalog.damage || spell.damage,
    damage_at_character_level:
      fromCatalog.damage_at_character_level ?? spell.damage_at_character_level,
    damage_at_slot_level: fromCatalog.damage_at_slot_level ?? spell.damage_at_slot_level,
    higher_levels: fromCatalog.higher_levels || spell.higher_levels,
    description: fromCatalog.description || spell.description,
    duration: fromCatalog.duration || spell.duration,
    concentration: Boolean(spell.concentration || fromCatalog.concentration),
    ritual: spell.ritual ?? fromCatalog.ritual,
    school: fromCatalog.school || spell.school,
    source_book: spell.source_book || fromCatalog.source_book,
    components: fromCatalog.components ?? spell.components,
    // Player notes on the spell row are manual — never overwrite.
    notes: spell.notes,
  }
}

function refreshClassGrantedSpells(input: {
  spells: SpellsState
  spellCatalog: { byId: Map<string, CatalogEntry>; bySlug: Map<string, CatalogEntry> }
}): { spells: SpellsState; changed: boolean } {
  let changed = false
  const known = input.spells.known.map((spell) => {
    if (!isClassGrantedSpell(spell)) return spell
    const entry = resolveCatalogEntry(
      input.spellCatalog,
      spell.catalog_id,
      spell.catalog_id,
    )
    if (!entry) return spell
    const fromCatalog = sheetSpellFromCatalog({
      id: entry.id,
      name_ru: entry.name_ru,
      slug: entry.slug,
      data: entry.data as Record<string, unknown>,
    })
    const next = mergeCatalogSpellFields(spell, fromCatalog)
    if (
      next.name === spell.name &&
      next.description === spell.description &&
      next.damage === spell.damage &&
      next.attack_or_save === spell.attack_or_save &&
      next.higher_levels === spell.higher_levels
    ) {
      return spell
    }
    changed = true
    return next
  })
  if (!changed) return { spells: input.spells, changed: false }
  return { spells: { ...input.spells, known }, changed: true }
}

function featureById(
  features: UnlockedFeature[],
): Map<string, UnlockedFeature> {
  const map = new Map<string, UnlockedFeature>()
  for (const row of features) {
    map.set(`${row.classEntryId}:${row.id}`, row)
  }
  return map
}

function refreshFeatureSummons(input: {
  companions: CompanionEntry[]
  features: UnlockedFeature[]
}): { companions: CompanionEntry[]; changed: boolean } {
  const byKey = featureById(input.features)
  let changed = false
  const companions = input.companions.map((row) => {
    const source = row.source
    if (source?.kind !== 'feature' || !source.classEntryId || !source.feature) return row
    const feature = byKey.get(`${source.classEntryId}:${source.feature}`)
    const summon = feature?.summon
    if (!feature || !summon) return row
    const name = summon.name_ru.trim()
    const notes = summon.notes_ru?.trim() ?? ''
    const actions = summon.actions_ru?.trim() ?? ''
    const labelRu = name || source.labelRu
    if (
      row.name === name &&
      row.notes === notes &&
      row.actions === actions &&
      source.labelRu === labelRu
    ) {
      return row
    }
    changed = true
    return {
      ...row,
      name: name || row.name,
      notes,
      actions,
      source: { ...source, labelRu },
      bestiary_name_ru:
        source.feature === 'summon_wildfire_spirit' ? name || row.bestiary_name_ru : row.bestiary_name_ru,
    }
  })
  return { companions, changed }
}

function refreshFeatureResourceFormulas(input: {
  play: PlayState
  features: UnlockedFeature[]
  characterLevel: number
  abilities: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>
  classSlugByEntryId: Record<string, string | null | undefined>
  featurePicks?: import('../../shared/dnd/featurePicks').FeaturePicksState
}): { play: PlayState; changed: boolean } {
  const desired = disambiguateFeatureResourceNames(
    desiredResourcesFromFeatures({
      features: input.features,
      characterLevel: input.characterLevel,
      abilities: input.abilities,
      classSlugByEntryId: input.classSlugByEntryId,
      featurePicks: input.featurePicks,
    }),
  )
  const nextResources = syncFeatureResources(input.play.resources, desired)
  const same =
    nextResources.length === input.play.resources.length &&
    nextResources.every((row, index) => {
      const cur = input.play.resources[index]
      return (
        cur &&
        cur.id === row.id &&
        cur.name === row.name &&
        cur.max === row.max &&
        cur.used === row.used &&
        cur.reset === row.reset
      )
    })
  if (same) return { play: input.play, changed: false }
  return { play: { ...input.play, resources: nextResources }, changed: true }
}

/**
 * Refresh class/subclass display names, class-granted spell snapshots, summon
 * card text, and feature pool names/max from current JSON. Does not touch gold,
 * inventory (except companion text), custom features, or custom note blocks.
 */
export function refreshClassCatalogOnOpen(input: {
  draft: ClassSheetHealDraftSlice
  classCatalog: readonly CatalogEntry[]
  subclassCatalog: readonly CatalogEntry[]
  spellCatalog: readonly CatalogEntry[]
  /** All unlocked rows — summon card text. */
  unlockedFeatures: UnlockedFeature[]
  /** Pools aligned with play desk (optional toggles off). Defaults to unlockedFeatures. */
  resourceFeatures?: UnlockedFeature[]
  abilities: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>
  classSlugByEntryId: Record<string, string | null | undefined>
  featurePicks?: import('../../shared/dnd/featurePicks').FeaturePicksState
}): ClassSheetHealDraftSlice {
  if (!input.draft.classes.length) return input.draft

  const classMaps = catalogByIdAndSlug(input.classCatalog)
  const subclassMaps = catalogByIdAndSlug(input.subclassCatalog)
  const spellMaps = catalogByIdAndSlug(input.spellCatalog)
  const characterLevel = totalCharacterLevel(input.draft.classes)

  const names = refreshClassDisplayNames({
    classes: input.draft.classes,
    classCatalog: classMaps,
    subclassCatalog: subclassMaps,
    identity: input.draft.identity,
  })

  const spells = refreshClassGrantedSpells({
    spells: input.draft.spells,
    spellCatalog: spellMaps,
  })

  const resourceFeatures = input.resourceFeatures ?? input.unlockedFeatures
  const resources = refreshFeatureResourceFormulas({
    play: input.draft.play,
    features: resourceFeatures,
    characterLevel,
    abilities: input.abilities,
    classSlugByEntryId: input.classSlugByEntryId,
    featurePicks: input.featurePicks,
  })

  const companions = refreshFeatureSummons({
    companions: input.draft.companions,
    features: input.unlockedFeatures,
  })

  if (
    !names.changed &&
    !spells.changed &&
    !resources.changed &&
    !companions.changed
  ) {
    return input.draft
  }

  return {
    ...input.draft,
    classes: names.classes,
    identity: names.identity,
    spells: spells.spells,
    play: resources.play,
    companions: companions.companions,
    // textBlocks, customFeatures, inventory (incl. coins) intentionally unchanged
  }
}