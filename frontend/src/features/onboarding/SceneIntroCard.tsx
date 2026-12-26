import { useEffect, useState } from 'react'
import { Coachmark } from './Coachmark'
import { SCENE_INTRO } from './copy.ru'
import type { SceneIntroId } from './types'

const SCENE_PANEL_ANCHOR: Record<SceneIntroId, string> = {
  explore: '.inventory-panel',
  social: '.text-panel',
  features: '.features-panel',
  companions: '.companions-panel',
}

/** Smaller spotlight on the active scene tab when possible — avoids covering hot bar / turn row. */
function sceneIntroAnchor(id: SceneIntroId): string {
  const tab = `[data-desk-mode="${id}"]`
  if (typeof window !== 'undefined' && window.matchMedia('(max-width: 959px)').matches) {
    return `.mobile-scene-nav__tab${tab}`
  }
  return `${SCENE_PANEL_ANCHOR[id]}, .play-desk__mode${tab}`
}

type SceneIntroCardProps = {
  /** Current Play Desk scene. */
  mode: string
  /** Whether segment allows intros (dnd_new / product_new). */
  enabled: boolean
  /** Hide while the 5-step sheet tour (or ready bridge) is active. */
  blocked?: boolean
  seen: SceneIntroId[]
  onDismiss: (id: SceneIntroId) => void
}

function asIntroId(mode: string): SceneIntroId | null {
  if (mode === 'explore' || mode === 'social' || mode === 'features' || mode === 'companions') {
    return mode
  }
  return null
}

export function SceneIntroCard({
  mode,
  enabled,
  blocked = false,
  seen,
  onDismiss,
}: SceneIntroCardProps) {
  const [armed, setArmed] = useState<SceneIntroId | null>(null)

  useEffect(() => {
    if (!enabled || blocked) {
      setArmed(null)
      return
    }
    const id = asIntroId(mode)
    if (!id || seen.includes(id)) {
      setArmed(null)
      return
    }
    // Settle scene layout before spotlight (tabs / bottom nav).
    const t = window.setTimeout(() => setArmed(id), 120)
    return () => window.clearTimeout(t)
  }, [mode, enabled, blocked, seen])

  if (!armed) return null

  const copy = SCENE_INTRO[armed]

  return (
    <Coachmark
      open
      anchorSelector={sceneIntroAnchor(armed)}
      title={copy.title}
      body={copy.body}
      stepLabel="Что здесь"
      primaryLabel="Понятно"
      placement="below-start"
      onPrimary={() => {
        onDismiss(armed)
        setArmed(null)
      }}
    />
  )
}
