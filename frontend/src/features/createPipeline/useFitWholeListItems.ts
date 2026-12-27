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
      const key = Math.round(rect.top / 4)
      const prev = rows.get(key)
      rows.set(key, {
        top: prev ? Math.min(prev.top, rect.top) : rect.top,
        bottom: prev ? Math.max(prev.bottom, rect.bottom) : rect.bottom,
      })
    }
    units.push(...rows.values())
  }

  const blocks = root.querySelectorAll(
    'h2, h3, p, li, .create-pipeline__detail-head, .create-pipeline__detail-section, .create-pipeline__ability-row, .ui-stepper, .prepare-row--spell, .create-pipeline__card',
  )
  for (const block of blocks) {
    if (!(block instanceof HTMLElement)) continue
    if (block.closest('.create-pipeline__array-chips, .chip-row, .create-pipeline__chips')) continue
    const rect = block.getBoundingClientRect()
    if (rect.height <= 0) continue
    units.push({ top: rect.top, bottom: rect.bottom })
  }

  return units.sort((a, b) => a.bottom - b.bottom || a.top - b.top)
}

function lastWholeBottom(units: Box[], viewTop: number, available: number, scrollTop: number) {
  let lastWhole = 0
  let sliced = false
  for (const unit of units) {
    const top = unit.top - viewTop + scrollTop
    const bottom = unit.bottom - viewTop + scrollTop
    if (bottom <= available + 0.5) {
      lastWhole = Math.max(lastWhole, bottom)
      continue
    }
    if (top < available - 0.5) sliced = true
    break
  }
  return { lastWhole, sliced }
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
      const parent = list.parentElement
      if (!parent) return
      const parentBox = parent.getBoundingClientRect()
      const padBottom = Number.parseFloat(getComputedStyle(parent).paddingBottom) || 0
      const available = parentBox.bottom - padBottom - list.getBoundingClientRect().top
      if (available <= 0) return

      const items = Array.from(list.children) as HTMLElement[]
      const listTop = list.getBoundingClientRect().top
      let lastWhole = 0
      for (const item of items) {
        const bottom = item.getBoundingClientRect().bottom - listTop + list.scrollTop
        if (bottom <= available + 0.5) lastWhole = bottom
        else break
      }
      if (lastWhole > 0 && lastWhole + 0.5 < available) {
        list.style.maxHeight = `${Math.ceil(lastWhole)}px`
      }
    }

    fit()
    const frame = requestAnimationFrame(fit)
    const timer = window.setTimeout(fit, 60)
    const parent = list.parentElement
    const observer = new ResizeObserver(() => fit())
    if (parent) observer.observe(parent)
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
      detail.style.maxHeight = ''
      if (window.innerWidth >= 1024) return
      const box = detail.getBoundingClientRect()
      const padBottom = Number.parseFloat(getComputedStyle(detail).paddingBottom) || 0
      const available = detail.clientHeight
      if (available <= 0) return
      const { lastWhole, sliced } = lastWholeBottom(
        collectWholeUnits(detail),
        box.top,
        available,
        detail.scrollTop,
      )
      if (sliced && lastWhole > 0 && lastWhole + 0.5 < available) {
        detail.style.maxHeight = `${Math.ceil(lastWhole + padBottom)}px`
      }
    }

    fit()
    const frame = requestAnimationFrame(fit)
    const timer = window.setTimeout(fit, 80)
    const observer = new ResizeObserver(() => fit())
    observer.observe(detail)
    const mutations = new MutationObserver(() => fit())
    mutations.observe(detail, { childList: true, subtree: true, characterData: true })
    window.addEventListener('resize', fit)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      observer.disconnect()
      mutations.disconnect()
      window.removeEventListener('resize', fit)
      detail.style.maxHeight = ''
    }
  }, [detailRef, enabled, revision])
}
