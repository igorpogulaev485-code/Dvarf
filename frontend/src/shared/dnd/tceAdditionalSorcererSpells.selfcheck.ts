import assert from 'node:assert/strict'
import {
  TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID,
  TCE_ADDITIONAL_SORCERER_SPELL_SLUGS_2014,
  sorcerer2014SpellOnClassList,
} from './tceAdditionalSorcererSpells'

assert.equal(TCE_ADDITIONAL_SORCERER_SPELLS_FEATURE_ID, 'additional_sorcerer_spells')
assert.equal(TCE_ADDITIONAL_SORCERER_SPELL_SLUGS_2014.length, 21)

assert.equal(
  sorcerer2014SpellOnClassList({
    spellSlug: 'flame_blade',
    classes: ['wizard'],
    tceAdditionalClasses: ['sorcerer'],
    additionalSorcererSpellsOn: false,
  }),
  false,
)

assert.equal(
  sorcerer2014SpellOnClassList({
    spellSlug: 'flame_blade',
    classes: ['wizard'],
    tceAdditionalClasses: ['sorcerer'],
    additionalSorcererSpellsOn: true,
  }),
  true,
)

console.log('tceAdditionalSorcererSpells.selfcheck ok')