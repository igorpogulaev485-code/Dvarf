import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  isTceAdditionalDruidSpellSlug2014,
  TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014,
  TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID,
  TCE_ADDITIONAL_DRUID_SPELLS_NAME_RU,
} from './tceAdditionalDruidSpells.ts'

assert.equal(TCE_ADDITIONAL_DRUID_SPELLS_NAME_RU, 'Дополнительные заклинания друида')
assert.equal(TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID, 'additional_druid_spells')
assert.equal(TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014.length, 10)
assert.ok(isTceAdditionalDruidSpellSlug2014('revivify'))
assert.ok(isTceAdditionalDruidSpellSlug2014('Revivify'))
assert.equal(isTceAdditionalDruidSpellSlug2014('fireball'), false)
assert.equal(isTceAdditionalDruidSpellSlug2014(''), false)

const here = dirname(fileURLToPath(import.meta.url))
const spellsPath = join(here, '../../../public/spells-2014.json')
const spells = JSON.parse(readFileSync(spellsPath, 'utf8')) as Array<{
  slug?: string
  data?: { classes?: string[]; tce_additional_classes?: string[] }
}>
const bySlug = new Map(spells.map((row) => [row.slug, row]))
for (const slug of TCE_ADDITIONAL_DRUID_SPELL_SLUGS_2014) {
  const row = bySlug.get(slug)
  assert.ok(row, `missing spell ${slug}`)
  assert.ok(row.data?.classes?.includes('druid'), `${slug} must list druid`)
  assert.ok(
    row.data?.tce_additional_classes?.includes('druid'),
    `${slug} must mark tce_additional_classes`,
  )
}

const druidPack = JSON.parse(
  readFileSync(join(here, 'data/druid_2014.json'), 'utf8'),
) as { features: Array<{ id?: string; optional?: boolean; source_book?: string }> }
const additional = druidPack.features.find((f) => f.id === 'additional_druid_spells')
assert.ok(additional, 'druid_2014 feature additional_druid_spells')
assert.equal(additional.optional, true)
assert.equal(additional.source_book, 'tcoe')

console.log('tceAdditionalDruidSpells.selfcheck: ok')
