import { useEffect, useState } from 'react'

const SPRITE_URL = '/assets/classes-sprite.svg'

/** Один раз встраивает symbols из sprite в DOM для `<use href="#cls-…">`. */
export function ClassArtDefs() {
  const [symbols, setSymbols] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void fetch(SPRITE_URL)
      .then((res) => res.text())
      .then((text) => {
        if (cancelled) return
        const inner = text.replace(/<\/?svg[^>]*>/g, '').trim()
        setSymbols(inner)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (!symbols) return null

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs dangerouslySetInnerHTML={{ __html: symbols }} />
    </svg>
  )
}