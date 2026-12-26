import { getCharacter } from '../../../shared/api/characters'
import type { SheetModel } from './sheetModel'

/** Keep autosave/Economy in sync when the server bumps sheet_version outside PATCH. */
export function adoptServerSheetVersion(model: SheetModel, sheetVersion: number): void {
  if (!Number.isFinite(sheetVersion) || sheetVersion < 1) return
  model.sheetVersionRef.current = sheetVersion
  model.setSheetVersion(sheetVersion)
  const base = model.baseCharacterRef.current
  if (base.sheet_version === sheetVersion) return
  const next = { ...base, sheet_version: sheetVersion }
  model.baseCharacterRef.current = next
  model.setBaseCharacter(next)
}

export async function refreshSheetVersionFromServer(
  model: SheetModel,
): Promise<number | null> {
  const id = model.baseCharacterRef.current?.id
  if (!id) return null
  const fresh = await getCharacter(id)
  adoptServerSheetVersion(model, fresh.sheet_version)
  return fresh.sheet_version
}