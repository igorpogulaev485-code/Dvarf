/**
 * Run: npx tsx --tsconfig tsconfig.app.json src/shared/dnd/tceAdditionalPaladinSpells.selfcheck.ts
 */
import assert from 'node:assert/strict'
import {
  TCE_ADDITIONAL_PALADIN_SPELLS_FEATURE_ID,
  isTceAdditionalPaladinSpellSlug2014,
  paladin2014SpellOnClassList,
} from './tceAdditionalPaladinSpells.ts'

assert.equal(TCE_ADDITIONAL_PALADIN_SPELLS_FEATURE_ID, 'additional_paladin_spells')
assert.ok(isTceAdditionalPaladinSpellSlug2014('spirit_shroud'))
assert.equal(isTceAdditionalPaladinSpellSlug2014('fireball'), false)

assert.equal(
  paladin2014SpellOnClassList({
    spellSlug: 'spirit_shroud',
    classes: [],
    tceAdditionalClasses: ['paladin'],
    additionalPaladinSpellsOn: true,
  }),
  true,
)
assert.equal(
  paladin2014SpellOnClassList({
    spellSlug: 'spirit_shroud',
    classes: ['paladin'],
    tceAdditionalClasses: [],
    additionalPaladinSpellsOn: false,
  }),
  false,
)

console.log('tceAdditionalPaladinSpells.selfcheck ok')