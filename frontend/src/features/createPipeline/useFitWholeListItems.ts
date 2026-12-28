import { useLayoutEffect, type RefObject } from 'react'

type Box = { top: number; bottom: number }

function collectWholeUnits(root: HTMLElement): Box[] {
  const units: Box[] = []
  const chipSelector = '.ui-chip, .ui-toggle-chip, .create-pipeline__chip, .sheet-chip'
  const groups = root.querySelectorAll(
    '.create-pipeline__array-chips, .chip-row, .create-pipeline__chips, .create-2024__fighting-style, .create-2024__pick-grid, .create-pipeline__source-chips',
  )

  for (const group of groups) {
    if (!(group instanceof HTMLElement)) continue
    const chips = [...group.querySelectorAll(chipSelector)].filter(
      (node): node is HTMLElement => node instanceof HTMLElement,
    )
    const rows = new Map<number, Box>()
    for (const chip of chips) {
      const rect = chip.getBoundingClientRect()
      if (rect.height <= 0) continue
      const key = Math.round(rect.top / 4)
      const prev = rows.get(key)
      rows.set(key, {
        top: prev ? Math.min(prev.top, rect.top) : rect.top,
        bottom: prev ? Math.max(prev.bottom, rect.bottom) : rect.bottom,
      })
    }
    units.push(...rows.values())
  }

  const looseChips = [...root.querySelectorAll(chipSelector)].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  )
  for (const chip of looseChips) {
    const rect = chip.getBoundingClientRect()
    if (rect.height <= 0) continue
    units.push({ top: rect.top, bottom: rect.bottom })
  }

  const blocks = root.querySelectorAll(
    'h2, h3, p, li, input, select, textarea, .ui-input, .ui-button, .ui-text, .ui-field__label, .create-pipeline__detail-head, .create-pipeline__detail-section, .create-pipeline__section-title, .create-pipeline__race-facts, .create-pipeline__ability-row, .ui-stepper, .prepare-row--spell, .create-pipeline__card',
  )
  for (const block of blocks) {
    if (!(block instanceof HTMLElement)) continue
    if (block.closest('.create-pipeline__array-chips, .chip-row, .create-pipeline__chips, .ui-toggle-chip, .ui-chip, .sheet-chip')) continue
    if (block.closest('.create-pipeline__race-facts') && !block.classList.contains('create-pipeline__race-facts')) continue
    const rect = block.getBoundingClientRect()
    if (rect.height <= 0) continue
    units.push({ top: rect.top, bottom: rect.bottom })
  }

  return units.sort((a, b) => a.bottom - b.bottom || a.top - b.top)
}

function lastWholeBottom(
  units: Box[],
  fold: number,
  peekBottom: number,
  visibleTop = Number.NEGATIVE_INFINITY,
) {
  let lastWhole = 0
  let sliced = false
  let nextTop = 0
  const ordered = [...units].sort((a, b) => a.top - b.top || a.bottom - b.bottom)
  for (const unit of ordered) {
    if (unit.bottom <= visibleTop + 0.5) continue
    if (unit.bottom <= fold + 0.5) {
      lastWhole = Math.max(lastWhole, unit.bottom)
      continue
    }
    if (unit.top < peekBottom - 0.5) {
      sliced = true
      nextTop = unit.top
    }
    break
  }
  return { lastWhole, sliced, nextTop }
}

/** If the fold lands on a section label whose chips do not fit, hide the label too. */
function retractOrphanHeading(
  root: HTMLElement,
  lastWhole: number,
  nextTop: number,
): { lastWhole: number; nextTop: number } {
  if (!(nextTop > 0) || !(lastWhole > 0)) return { lastWhole, nextTop }
  const headings = root.querySelectorAll(
    '.ui-field__label, .create-pipeline__section-title, h3',
  )
  for (const heading of headings) {
    if (!(heading instanceof HTMLElement)) continue
    if (heading.closest('.create-pipeline__detail-head')) continue
    const rect = heading.getBoundingClientRect()
    if (rect.height <= 0) continue
    if (Math.abs(rect.bottom - lastWhole) > 2.5) continue
    if (nextTop + 0.5 < rect.bottom) continue
    if (nextTop - rect.bottom > 36) continue
    return { lastWhole: rect.top, nextTop: rect.top }
  }
  return { lastWhole, nextTop }
}

function catalogListBudget(list: HTMLElement): number {
  const catalog = list.closest('.v2-create__catalog')
  const boxEl = catalog instanceof HTMLElement ? catalog : list.parentElement
  if (!boxEl) return 0
  const style = getComputedStyle(boxEl)
  const padBottom = Number.parseFloat(style.paddingBottom) || 0
  const maxHeight = Number.parseFloat(style.maxHeight)
  const box = boxEl.getBoundingClientRect()
  const allocatedBottom = Number.isFinite(maxHeight) && maxHeight > 0
    ? box.top + maxHeight
    : box.bottom
  return allocatedBottom - Math.max(padBottom, 8) - list.getBoundingClientRect().top
}

function stageViewportBudget(detail: HTMLElement): number {
  const body = detail.closest('.v2-create__body')
  const box = detail.getBoundingClientRect()
  if (body instanceof HTMLElement) {
    return body.getBoundingClientRect().bottom - box.top
  }
  return detail.clientHeight
}

/** Keep a scrolling list viewport on whole cards/rows, without a sliced last item. */
export function useFitWholeListItems(
  listRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  revision: string | number,
) {
  useLayoutEffect(() => {
    if (!enabled) return
    const list = listRef.current
    if (!list) return

    const fit = () => {
      list.style.maxHeight = 'none'
      const available = catalogListBudget(list)
      if (available <= 0) return

      const items = Array.from(list.children) as HTMLElement[]
      const listTop = list.getBoundingClientRect().top
      let lastWhole = 0
      for (const item of items) {
        const bottom = item.getBoundingClientRect().bottom - listTop + list.scrollTop
        if (bottom <= available + 0.5) lastWhole = bottom
        else break
      }
      const sliced = items.some((item) => {
        const bottom = item.getBoundingClientRect().bottom - listTop + list.scrollTop
        return bottom > available + 0.5
      })
      if (sliced && lastWhole > 0) {
        list.style.maxHeight = `${Math.ceil(lastWhole)}px`
      }
    }

    fit()
    const frame = requestAnimationFrame(fit)
    const timer = window.setTimeout(fit, 60)
    const parent = list.parentElement
    const catalog = list.closest('.v2-create__catalog')
    const observer = new ResizeObserver(() => fit())
    if (parent) observer.observe(parent)
    if (catalog) observer.observe(catalog)
    observer.observe(list)
    window.addEventListener('resize', fit)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      observer.disconnect()
      window.removeEventListener('resize', fit)
      list.style.maxHeight = ''
    }
  }, [enabled, listRef, revision])
}

/** Cap a create-detail scroller so the last visible chip row or block stays whole. */
export function useFitWholeDetailViewport(
  detailRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  revision: string | number,
) {
  useLayoutEffect(() => {
    if (!enabled) return
    const detail = detailRef.current
    if (!detail) return

    const fit = () => {
      detail.style.maxHeight = 'none'
      const allocated = stageViewportBudget(detail)
      if (allocated <= 0) return
      detail.style.height = `${Math.floor(allocated)}px`
      const box = detail.getBoundingClientRect()
      const style = getComputedStyle(detail)
      const padBottom = Number.parseFloat(style.paddingBottom) || 0
      const borderBottom = Number.parseFloat(style.borderBottomWidth) || 0
      if (detail.clientHeight <= 0) return
      const padTop = Number.parseFloat(style.paddingTop) || 0
      const visibleTop = box.top + padTop
      const visibleBottom = box.bottom - borderBottom - padBottom
      const fold = visibleBottom
      const fitted = lastWholeBottom(
        collectWholeUnits(detail),
        fold,
        box.bottom - borderBottom,
        visibleTop,
      )
      const retracted = fitted.sliced
        ? retractOrphanHeading(detail, fitted.lastWhole, fitted.nextTop)
        : fitted
      const lastWhole = retracted.lastWhole
      const sliced = fitted.sliced
      const nextTop = retracted.nextTop
      if (sliced && lastWhole > 0) {
        const minCap = Math.ceil(lastWhole - box.top + padBottom + borderBottom)
        const hideNext = nextTop > 0 ? Math.floor(nextTop - box.top) : minCap
        const capPx = nextTop > 0 ? Math.min(minCap, hideNext) : minCap
        if (capPx + 0.5 < allocated) {
          const cap = `${capPx}px`
          detail.style.maxHeight = cap
          detail.style.height = cap
        }
      }
    }

    fit()
    const frame = requestAnimationFrame(fit)
    const timer = window.setTimeout(fit, 80)
    const observer = new ResizeObserver(() => fit())
    observer.observe(detail)
    const body = detail.closest('.v2-create__body')
    const catalog = detail.closest('.v2-create__body')?.querySelector('.v2-create__catalog')
    if (body) observer.observe(body)
    if (catalog) observer.observe(catalog)
    const mutations = new MutationObserver(() => fit())
    mutations.observe(detail, { childList: true, subtree: true, characterData: true })
    window.addEventListener('resize', fit)
    detail.addEventListener('scroll', fit, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      observer.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', fit)
      detail.removeEventListener('scroll', fit)
      detail.style.maxHeight = ''
      detail.style.height = ''
    }
  }, [detailRef, enabled, revision])
}
