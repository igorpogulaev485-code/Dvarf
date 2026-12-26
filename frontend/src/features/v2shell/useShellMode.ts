import { useEffect, useState } from 'react'

export type ShellMode = 'wide' | 'rail' | 'tablet' | 'phone'

function modeFromWidth(width: number): ShellMode {
  if (width >= 1440) return 'wide'
  if (width >= 1024) return 'rail'
  if (width >= 768) return 'tablet'
  return 'phone'
}

export type UseShellModeOptions = {
  /** Play Desk: компактный rail 72px по умолчанию даже на ≥1440 (Фигма листа). */
  desk?: boolean
}

function resolveMode(width: number, forced?: ShellMode, desk?: boolean): ShellMode {
  let mode = forced ?? modeFromWidth(width)
  if (desk && mode === 'wide') mode = 'rail'
  return mode
}

/** 1440 wide (список) / лист desk → rail / 1024 rail / 768 tablet / 390 phone. */
export function useShellMode(forced?: ShellMode, options?: UseShellModeOptions): ShellMode {
  const desk = options?.desk === true
  const [mode, setMode] = useState<ShellMode>(() =>
    forced ?? resolveMode(typeof window === 'undefined' ? 1440 : window.innerWidth, undefined, desk),
  )

  useEffect(() => {
    if (forced) {
      setMode(resolveMode(window.innerWidth, forced, desk))
      return
    }
    function onResize() {
      setMode(resolveMode(window.innerWidth, undefined, desk))
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [forced, desk])

  return mode
}

export function shellModeFromWidth(width: number): ShellMode {
  return modeFromWidth(width)
}

export function shellModeFromWidthForDesk(width: number): ShellMode {
  return resolveMode(width, undefined, true)
}
