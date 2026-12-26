/**
 * PHB 2014 barbarian subclass gates (SCAG battlerager dwarf, BGG giant language).
 */

const DWARF_RACE_SLUGS = new Set([
  'dwarf',
  'hill_dwarf',
  'mountain_dwarf',
  'dwarf_scag',
  'duergar',
])

function slugLooksDwarf(slug: string | null | undefined): boolean {
  const key = (slug ?? '').trim().toLowerCase()
  if (!key) return false
  if (DWARF_RACE_SLUGS.has(key)) return true
  return key.includes('dwarf') || key.includes('dwarv') || key.includes('дварф')
}

/** SCAG: Path of the Battlerager is dwarf-only. */
export function barbarianSubclassRaceError(
  subclassSlug: string | null | undefined,
  raceSlugs: Array<string | null | undefined>,
): string | null {
  if ((subclassSlug ?? '').trim() !== 'path_of_the_battlerager') return null
  if (raceSlugs.some((slug) => slugLooksDwarf(slug))) return null
  return 'Путь бушующего в бою доступен только дварфам (SCAG).'
}

export const GIANT_LANGUAGE_RU = 'Великаний'