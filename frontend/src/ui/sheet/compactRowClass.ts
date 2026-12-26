/** v2 kit row: Wave A BEM + `ui-sheet-row` (no page-level button sizes). */
export function sheetCompactRowClass(kitRows: boolean, waveClasses: string): string {
  if (!kitRows) return waveClasses
  return `${waveClasses} ui-sheet-row ui-sheet-compact-row`.trim()
}