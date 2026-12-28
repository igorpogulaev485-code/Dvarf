/** Catalog fixtures for Stage 4 live screenshots (from backend seed specs). */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = join(here, '../..')

type CatalogRow = {
  id: string
  kind: string
  slug: string
  name_ru: string
  name_en: string | null
  rules_edition: '2014' | '2024' | 'both'
  parent_id: string | null
  source: string | null
  external_ref: null
  data: Record<string, unknown>
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

const NOW = '2026-12-26T00:00:00Z'

function uuidFrom(slug: string, salt: string): string {
  const hex = Buffer.from(`${salt}:${slug}`).toString('hex').padEnd(32, '0')
  const clipped = hex.length <= 32 ? hex.slice(0, 32) : `${hex.slice(0, 16)}${hex.slice(-16)}`
  return `${clipped.slice(0, 8)}-${clipped.slice(8, 12)}-4${clipped.slice(13, 16)}-8${clipped.slice(17, 20)}-${clipped.slice(20, 32)}`
}

function row(
  kind: string,
  edition: '2014' | '2024',
  slug: string,
  name_ru: string,
  name_en: string | null,
  source: string | null,
  data: Record<string, unknown>,
  sort_order: number,
  parent_id: string | null = null,
): CatalogRow {
  return {
    id: uuidFrom(slug, `${edition}:${kind}`),
    kind,
    slug,
    name_ru,
    name_en,
    rules_edition: edition,
    parent_id,
    source,
    external_ref: null,
    data,
    sort_order,
    is_active: true,
    created_at: NOW,
    updated_at: NOW,
  }
}

function loadJson(rel: string): unknown {
  return JSON.parse(readFileSync(join(repo, rel), 'utf8'))
}

export function catalog2014(): CatalogRow[] {
  const racesSpec = loadJson('backend/data/races/phb2014_race_catalog_spec.json') as {
    races: Array<Record<string, unknown>>
  }
  const classSpec = loadJson('backend/data/classes/phb2014_class_catalog_spec.json') as {
    classes: Array<Record<string, unknown>>
  }
  const bgSpec = loadJson('backend/data/backgrounds/phb2014_background_catalog_spec.json') as {
    backgrounds: Array<Record<string, unknown>>
  }
  const races = racesSpec.races
    .filter((r) => r.selectable !== false && !r.parent_slug && String(r.source ?? 'phb') === 'phb')
    .map((r, i) =>
      row(
        'race',
        '2014',
        String(r.slug),
        String(r.name_ru),
        (r.name_en as string) ?? null,
        (r.source as string) ?? 'phb',
        r,
        Number(r.sort_order ?? i * 10),
      ),
    )
  const raceBySlug = new Map(races.map((entry) => [entry.slug, entry]))
  const subraces = racesSpec.races
    .filter(
      (r) =>
        r.selectable !== false &&
        Boolean(r.parent_slug) &&
        raceBySlug.has(String(r.parent_slug)) &&
        String(r.source ?? 'phb') === 'phb',
    )
    .map((r, i) =>
      row(
        'race',
        '2014',
        String(r.slug),
        String(r.name_ru),
        (r.name_en as string) ?? null,
        (r.source as string) ?? 'phb',
        r,
        Number(r.sort_order ?? 1000 + i),
        raceBySlug.get(String(r.parent_slug))!.id,
      ),
    )
  const classes = classSpec.classes
    .filter((c) => String(c.source ?? 'phb') === 'phb')
    .map((c, i) =>
    row(
      'class',
      '2014',
      String(c.slug),
      String(c.name_ru),
      (c.name_en as string) ?? null,
      (c.source as string) ?? 'phb',
      c,
      Number(c.sort_order ?? i * 10),
    ),
  )
  const backgrounds = bgSpec.backgrounds
    .filter((b) => !b.parent_slug && String(b.source ?? 'phb') === 'phb')
    .map((b, i) =>
      row(
        'background',
        '2014',
        String(b.slug),
        String(b.name_ru),
        (b.name_en as string) ?? null,
        (b.source as string) ?? 'phb',
        (b.data as Record<string, unknown>) ?? b,
        Number(b.sort_order ?? i * 10),
      ),
    )
  const featSpec = loadJson('backend/data/feats/phb2014_feat_catalog_spec.json') as {
    feats: Array<Record<string, unknown>>
  }
  const feats = featSpec.feats
    .filter((entry) => String(entry.source ?? 'phb') === 'phb')
    .map((entry, i) =>
      row(
        'feat',
        '2014',
        String(entry.slug),
        String(entry.name_ru),
        (entry.name_en as string) ?? null,
        (entry.source as string) ?? 'phb',
        (entry.data as Record<string, unknown>) ?? entry,
        Number(entry.sort_order ?? i * 10),
      ),
    )
  const spells = (loadJson('frontend/public/spells-2014.json') as CatalogRow[]).filter(
    (entry) => entry.kind === 'spell',
  )
  const classBySlug = new Map(classes.map((entry) => [entry.slug, entry]))
  const subclassSpec = loadJson('backend/data/classes/phb2014_subclass_catalog_spec.json') as {
    classes: Array<{
      parent_slug: string
      subclasses: Array<Record<string, unknown>>
    }>
  }
  const subclasses = subclassSpec.classes.flatMap((group, groupIndex) => {
    const parent = classBySlug.get(group.parent_slug)
    if (!parent) return []
    return group.subclasses.map((entry, i) =>
      row(
        'subclass',
        '2014',
        String(entry.slug),
        String(entry.name_ru),
        (entry.name_en as string) ?? null,
        (entry.source as string) ?? 'phb',
        {
          ...entry,
          summary_ru: typeof entry.notes_ru === 'string' ? entry.notes_ru : undefined,
        },
        Number(entry.sort_order ?? groupIndex * 100 + i),
        parent.id,
      ),
    )
  })
  return [...races, ...subraces, ...classes, ...backgrounds, ...feats, ...subclasses, ...spells]
}

type PackFile = {
  entries: Array<{
    kind: string
    slug: string
    name_ru: string
    name_en?: string | null
    source?: string | null
    sort_order?: number
    data?: Record<string, unknown>
  }>
}

function rowsFromPack(rel: string, kind: string, catalogKind = kind): CatalogRow[] {
  const pack = loadJson(rel) as PackFile
  return pack.entries
    .filter((entry) => entry.kind === kind)
    .map((entry, i) =>
      row(
        catalogKind,
        '2024',
        entry.slug,
        entry.name_ru,
        entry.name_en ?? null,
        'ph24',
        entry.data ?? {},
        Number(entry.sort_order ?? (i + 1) * 10),
      ),
    )
    .sort((a, b) => a.sort_order - b.sort_order)
}

export function catalog2024(): CatalogRow[] {
  const species = rowsFromPack(
    'frontend/src/shared/dnd/data/edition2024/species_srd.json',
    'race',
  )
  const classes = rowsFromPack('frontend/src/shared/dnd/data/edition2024/classes_srd.json', 'class')
  const backgrounds = rowsFromPack(
    'frontend/src/shared/dnd/data/edition2024/backgrounds_srd.json',
    'background',
  )
  const feats = [
    ...rowsFromPack('frontend/src/shared/dnd/data/edition2024/feats_srd.json', 'feat'),
    ...rowsFromPack('frontend/src/shared/dnd/data/edition2024/feats_ph24.json', 'feat'),
  ]
  const weapons = rowsFromPack('frontend/src/shared/dnd/data/edition2024/weapons_srd.json', 'weapon')
  const armor = rowsFromPack('frontend/src/shared/dnd/data/edition2024/armor_srd.json', 'armor')
  const items = rowsFromPack('frontend/src/shared/dnd/data/edition2024/equipment_srd.json', 'item')
  const spells = [
    ...rowsFromPack('frontend/src/shared/dnd/data/edition2024/spells_srd.json', 'spell'),
    ...rowsFromPack('frontend/src/shared/dnd/data/edition2024/spells_ph24.json', 'spell'),
  ]
  return [...species, ...classes, ...backgrounds, ...feats, ...weapons, ...armor, ...items, ...spells]
}

export function languages2024() {
  return {
    common_id: 'lang-common',
    choice_count: 2,
    languages: [
      { id: 'lang-common', name_ru: 'Общий', kind: 'standard' },
      { id: 'lang-dwarvish', name_ru: 'Дварфийский', kind: 'standard' },
      { id: 'lang-elvish', name_ru: 'Эльфийский', kind: 'standard' },
    ],
    class_special: [],
  }
}

export function filterCatalog(
  rows: CatalogRow[],
  kind: string | null,
  edition: string | null,
  parentId: string | null = null,
): CatalogRow[] {
  return rows.filter((item) => {
    if (kind && item.kind !== kind) return false
    if (edition && item.rules_edition !== edition && item.rules_edition !== 'both') return false
    if (parentId && item.parent_id !== parentId) return false
    return true
  })
}
