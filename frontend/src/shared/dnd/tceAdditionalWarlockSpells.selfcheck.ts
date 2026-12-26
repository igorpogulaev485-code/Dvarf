/** npx tsx src/shared/dnd/tceAdditionalWarlockSpells.selfcheck.ts */

import assert from 'node:assert/strict'
import {
  TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS_2014,
  isTceAdditionalWarlockSpellSlug2014,
  warlock2014SpellOnClassList,
} from './tceAdditionalWarlockSpells.ts'

assert.equal(TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS_2014.length, 20)
assert(isTceAdditionalWarlockSpellSlug2014('gate'))
assert(!warlock2014SpellOnClassList({
  spellSlug: 'gate',
  classes: [],
  tceAdditionalClasses: ['warlock'],
  additionalWarlockSpellsOn: false,
}))
assert(
  warlock2014SpellOnClassList({
    spellSlug: 'gate',
    classes: [],
    tceAdditionalClasses: ['warlock'],
    additionalWarlockSpellsOn: true,
  }),
)

console.log('tceAdditionalWarlockSpells.selfcheck: ok')