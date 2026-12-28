import { createContext, useContext } from 'react'

export type V2SheetActions = {
  classicLabel: string
  onClassic: () => void
  onLobby: () => void
  onHelp: () => void
}

/** Есть только внутри оболочки v2 на странице листа. */
export const V2SheetContext = createContext<V2SheetActions | null>(null)

export function useV2SheetActions(): V2SheetActions | null {
  return useContext(V2SheetContext)
}
