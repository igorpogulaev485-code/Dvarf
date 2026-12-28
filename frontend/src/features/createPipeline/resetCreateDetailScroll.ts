/** After an inline pick lands, keep the v2 detail column at the top of the choice. */
export function resetCreateDetailScroll() {
  if (typeof document === 'undefined') return
  const apply = () => {
    for (const selector of [
      '.create-pipeline__detail',
      '.create-pipeline__body',
      '.create-pipeline__cards',
      '.v2-create__stage',
      '.v2-create__stage-scroll',
      '.v2-create__body',
      '.v2-create__catalog',
    ]) {
      const el = document.querySelector(selector)
      if (el instanceof HTMLElement) el.scrollTop = 0
    }
  }
  apply()
  requestAnimationFrame(() => {
    apply()
    requestAnimationFrame(apply)
  })
  window.setTimeout(apply, 0)
  window.setTimeout(apply, 60)
}
