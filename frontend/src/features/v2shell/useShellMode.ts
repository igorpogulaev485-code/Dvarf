import { useEffect, useState } from 'react'

export type ShellMode = 'wide' | 'rail' | 'tablet' | 'phone'

/** Единые брейкпоинты каркаса v2 (утверждены 28.12.2026). */
export const SHELL_BREAKPOINTS = {
  wide: 1440,
  rail: 1024,
  tablet: 768,
  phone: 390,
} as const

function modeFromWidth(width: number): ShellMode {
  if (width >= SHELL_BREAKPOINTS.wide) return 'wide'
  if (width >= SHELL_BREAKPOINTS.rail) return 'rail'
  if (width >= SHELL_BREAKPOINTS.tablet) return 'tablet'
  return 'phone'
}

/** 1440 сайдбар 260 / 1024 рельс 72 / 768 и 390 мобильный каркас с TabBar. */
export function useShellMode(forced?: ShellMode): ShellMode {
  const [mode, setMode] = useState<ShellMode>(() =>
    forced ?? (typeof window === 'undefined' ? 'wide' : modeFromWidth(window.innerWidth)),
  )

  useEffect(() => {
    if (forced) return
    function onResize() {
      setMode(modeFromWidth(window.innerWidth))
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [forced])

  return forced ?? mode
}

export function shellModeFromWidth(width: number): ShellMode {
  return modeFromWidth(width)
}
