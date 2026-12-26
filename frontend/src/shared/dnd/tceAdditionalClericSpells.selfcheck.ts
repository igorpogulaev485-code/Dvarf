/** Quick node selfcheck: npx tsx src/shared/dnd/tceAdditionalClericSpells.selfcheck.ts */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  cleric2014SpellOnClassList,
  isTceAdditionalClericSpellSlug2014,
  TCE_ADDITIONAL_CLERIC_SPELL_SLUGS_2014,
  TCE_ADDITIONAL_CLERIC_SPELLS_FEATURE_ID,
} from './tceAdditionalClericSpells.ts'

const here = dirname(fileURLToPath(import.meta.url))
const spells = JSON.parse(
  readFileSync(join(here, '../../../public/spells-2014.json'), 'utf-8'),
) as Array<{ slug: string; data?: Record<string, unknown> }>

assert.equal(TCE_ADDITIONAL_CLERIC_SPELLS_FEATURE_ID, 'additional_cleric_spells')
assert.equal(TCE_ADDITIONAL_CLERIC_SPELL_SLUGS_2014.length, 8)
assert.ok(isTceAdditionalClericSpellSlug2014('sunbeam'))
assert.equal(isTceAdditionalClericSpellSlug2014('fireball'), false)

for (const slug of TCE_ADDITIONAL_CLERIC_SPELL_SLUGS_2014) {
  const row = spells.find((entry) => entry.slug === slug)
  assert.ok(row, `${slug} in spells-2014.json`)
  const data = row.data ?? {}
  const tce = (data.tce_additional_classes as string[]) ?? []
  assert.ok(tce.includes('cleric'), `${slug} tce_additional_classes`)
}

assert.equal(
  cleric2014SpellOnClassList({
    spellSlug: 'sunbeam',
    classes: ['druid', 'cleric'],
    tceAdditionalClasses: ['cleric'],
    additionalClericSpellsOn: true,
  }),
  true,
)
assert.equal(
  cleric2014SpellOnClassList({
    spellSlug: 'sunbeam',
    classes: ['druid'],
    tceAdditionalClasses: ['cleric'],
    additionalClericSpellsOn: false,
  }),
  false,
)

console.log('tceAdditionalClericSpells.selfcheck: ok')