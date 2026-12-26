/** One-shot catalog heal stamp stored on sheet.migrations. */

export const CATALOG_SHEET_HEAL_ID = 'catalog_sheet_heal'
/** Race and background stay on this version. A feat text pass must not reopen them. */
export const CATALOG_SHEET_HEAL_VERSION = 2
/** Feat name and rules text. Version 1 stamps refresh once more, then stay put. */
export const CATALOG_SHEET_FEAT_HEAL_VERSION = 2
/** Class feature names, descriptions, and pool formulas from JSON/catalog. */
export const CATALOG_SHEET_CLASS_HEAL_VERSION = 1

export type CatalogHealSide = 'race' | 'background' | 'feat' | 'class'

function healRow(
  migrations: Array<Record<string, unknown>> | null | undefined,
): Record<string, unknown> | null {
  if (!Array.isArray(migrations)) return null
  return (
    migrations.find((row) => row && row.id === CATALOG_SHEET_HEAL_ID) ?? null
  )
}

function featHealVersion(row: Record<string, unknown>): number {
  if (typeof row.featVersion === 'number') return row.featVersion
  // Stamps written before the text pass stored only the shared version.
  return row.feat === true ? 1 : 0
}

function classHealVersion(row: Record<string, unknown>): number {
  if (typeof row.classVersion === 'number') return row.classVersion
  return row.class === true ? 1 : 0
}

export function catalogSheetHealDone(
  migrations: Array<Record<string, unknown>> | null | undefined,
  side: CatalogHealSide,
): boolean {
  const row = healRow(migrations)
  if (!row) return false
  if (side === 'feat') {
    return row.feat === true && featHealVersion(row) === CATALOG_SHEET_FEAT_HEAL_VERSION
  }
  if (side === 'class') {
    return row.class === true && classHealVersion(row) === CATALOG_SHEET_CLASS_HEAL_VERSION
  }
  if (row.version !== CATALOG_SHEET_HEAL_VERSION) return false
  return row[side] === true
}

/** True when feats were healed before the current text pass. */
export function catalogSheetFeatTextRefreshDue(
  migrations: Array<Record<string, unknown>> | null | undefined,
): boolean {
  const row = healRow(migrations)
  if (!row || row.feat !== true) return false
  return featHealVersion(row) !== CATALOG_SHEET_FEAT_HEAL_VERSION
}

/** Mark one side healed. The other side keeps its previous flag. */
export function stampCatalogSheetHeal(
  migrations: Array<Record<string, unknown>> | null | undefined,
  side: CatalogHealSide,
): Array<Record<string, unknown>> {
  const current = Array.isArray(migrations) ? migrations : []
  const prev = healRow(current)
  const prevVersion = typeof prev?.version === 'number' ? prev.version : 0
  const sameRaceVersion = prevVersion === CATALOG_SHEET_HEAL_VERSION
  const preserveClass =
    side === 'class' ? false : sameRaceVersion && prev?.class === true
  const nextRow: Record<string, unknown> = {
    id: CATALOG_SHEET_HEAL_ID,
    // Feat / class text passes must not raise a stale race/background version.
    version:
      side === 'feat' || side === 'class'
        ? prevVersion || CATALOG_SHEET_HEAL_VERSION
        : CATALOG_SHEET_HEAL_VERSION,
    race: side === 'race' ? true : sameRaceVersion && prev?.race === true,
    background:
      side === 'background' ? true : sameRaceVersion && prev?.background === true,
    feat: side === 'feat' ? true : prev?.feat === true,
    class: side === 'class' ? true : preserveClass,
    featVersion:
      side === 'feat'
        ? CATALOG_SHEET_FEAT_HEAL_VERSION
        : typeof prev?.featVersion === 'number'
          ? prev.featVersion
          : prev?.feat === true
            ? 1
            : 0,
    classVersion:
      side === 'class'
        ? CATALOG_SHEET_CLASS_HEAL_VERSION
        : typeof prev?.classVersion === 'number'
          ? prev.classVersion
          : preserveClass
            ? CATALOG_SHEET_CLASS_HEAL_VERSION
            : 0,
  }
  return [...current.filter((row) => row.id !== CATALOG_SHEET_HEAL_ID), nextRow]
}
