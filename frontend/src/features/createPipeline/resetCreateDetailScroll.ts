/** After an inline pick lands, keep the v2 detail column at the top of the choice. */
export function resetCreateDetailScroll() {
  if (typeof document === 'undefined') return
  for (const selector of ['.create-pipeline__detail', '.create-pipeline__body']) {
    const el = document.querySelector(selector)
    if (el instanceof HTMLElement) el.scrollTop = 0
  }
}
