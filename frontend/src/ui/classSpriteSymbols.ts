import spriteRaw from '../assets/classes-sprite.svg?raw'

const symbolInnerById = new Map<string, string>()

for (const match of spriteRaw.matchAll(/<symbol id="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/g)) {
  symbolInnerById.set(match[1], match[2].trim())
}

/** Inner SVG markup for one class engraving symbol (paths only). */
export function getClassSymbolInner(symbolId: string): string | null {
  return symbolInnerById.get(symbolId) ?? null
}