/** Russian A→Я sort for create pipeline and setup dialogs. */
export function compareRu(a: string, b: string): number {
  return a.localeCompare(b, 'ru', { sensitivity: 'base' })
}

export function sortByRu<T>(items: readonly T[], label: (item: T) => string): T[] {
  return [...items].sort((left, right) => compareRu(label(left), label(right)))
}

export function sortStringsRu(items: readonly string[]): string[] {
  return [...items].sort(compareRu)
}