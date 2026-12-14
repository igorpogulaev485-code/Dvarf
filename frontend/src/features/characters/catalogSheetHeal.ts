/** One-shot catalog heal stamp stored on sheet.migrations. */

export const CATALOG_SHEET_HEAL_ID = 'catalog_sheet_heal'
export const CATALOG_SHEET_HEAL_VERSION = 1

export type CatalogHealSide = 'race' | 'background' | 'feat'

function healRow(
  migrations: Array<Record<string, unknown>> | null | undefined,
): Record<string, unknown> | null {
  if (!Array.isArray(migrations)) return null
  return (
    migrations.find((row) => row && row.id === CATALOG_SHEET_HEAL_ID) ?? null
  )
}

export function catalogSheetHealDone(
  migrations: Array<Record<string, unknown>> | null | undefined,
  side: CatalogHealSide,
): boolean {
  const row = healRow(migrations)
  if (!row) return false
  if (row.version !== CATALOG_SHEET_HEAL_VERSION) return false
  return row[side] === true
}

/** Mark one side healed. The other side keeps its previous flag. */
export function stampCatalogSheetHeal(
  migrations: Array<Record<string, unknown>> | null | undefined,
  side: CatalogHealSide,
): Array<Record<string, unknown>> {
  const current = Array.isArray(migrations) ? migrations : []
  const prev = healRow(current)
  const nextRow: Record<string, unknown> = {
    id: CATALOG_SHEET_HEAL_ID,
    version: CATALOG_SHEET_HEAL_VERSION,
    race: side === 'race' ? true : prev?.race === true,
    background: side === 'background' ? true : prev?.background === true,
    feat: side === 'feat' ? true : prev?.feat === true,
  }
  return [...current.filter((row) => row.id !== CATALOG_SHEET_HEAL_ID), nextRow]
}
