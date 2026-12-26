/**
 * UF-23: feat-only magic visible on combat (split + mobile tab).
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/uf23FeatMagic.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  characterHasMagicSources,
  characterProminentFeatMagic,
} from './magicSources.ts'
import type { SheetSpell } from './spells.ts'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../../..')
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

function spell(partial: Partial<SheetSpell> & Pick<SheetSpell, 'id' | 'name'>): SheetSpell {
  return {
    catalog_id: null,
    level: 0,
    prepared: true,
    notes: '',
    casting_time: '',
    range: '',
    attack_or_save: '',
    damage: '',
    concentration: false,
    ...partial,
  }
}

const fighter = {
  id: '1',
  name: 'Воин',
  catalog_id: null as string | null,
  level: 4,
  subclass_name: '',
  subclass_catalog_id: null as string | null,
}

const featKnown = [
  spell({
    id: 'feat-spell:mi:burning_hands',
    name: 'Огненные ладони',
    source_kind: 'feat',
    feat_grant: 'innate',
    level: 1,
  }),
]

assert.equal(
  characterProminentFeatMagic({ classes: [fighter], known: featKnown }),
  true,
  'fighter + magic initiate',
)
assert.equal(
  characterProminentFeatMagic({
    classes: [{ ...fighter, level: 3, subclass_name: 'Мистический рыцарь' }],
    known: [],
  }),
  false,
  'EK is a caster — not feat-prominent',
)
assert.equal(
  characterHasMagicSources({ classes: [fighter], known: featKnown }),
  true,
)

assert.match(read('src/features/characters/minimalSheet/PlayDeskLayout.tsx'), />\s*Магия\s*</)
assert.match(read('src/features/characters/minimalSheet/useSheetEditorPart4.ts'), /prominentFeatMagic/)
assert.match(read('src/features/characters/magicSources.ts'), /characterProminentFeatMagic/)

console.log('uf23FeatMagic.selfcheck: ok')