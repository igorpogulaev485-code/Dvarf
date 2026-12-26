import spriteRaw from '../assets/classes-sprite.svg?raw'

const SYMBOLS = spriteRaw.replace(/<\/?svg[^>]*>/g, '').trim()

/** Hidden sprite registry (legacy `<use href="#cls-…">`); tiles render inline paths via ClassArt. */
export function ClassArtDefs() {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
      dangerouslySetInnerHTML={{ __html: SYMBOLS }}
    />
  )
}