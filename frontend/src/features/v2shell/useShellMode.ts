import { useEffect, useState } from 'react'

export type ShellMode = 'wide' | 'rail' | 'tablet' | 'phone'

function modeFromWidth(width: number): ShellMode {
  if (width >= 1440) return 'wide'
  if (width >= 1024) return 'rail'
  if (width >= 768) return 'tablet'
  return 'phone'
}

/** 1440 wide / 1024 rail / 768 tablet / 390 phone. */
export function useShellMode(forced?: ShellMode): ShellMode {
  const [mode, setMode] = useState<ShellMode>(() =>
    forced ?? (typeof window === 'undefined' ? 'wide' : modeFromWidth(window.innerWidth)),
  )

  useEffect(() => {
    if (forced) {
      setMode(forced)
      return
    }
    function onResize() {
      setMode(modeFromWidth(window.innerWidth))
    }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [forced])

  return mode
}

export function shellModeFromWidth(width: number): ShellMode {
  return modeFromWidth(width)
}
