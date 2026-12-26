/** Run: npx tsx src/shared/dnd/tceAdditionalWizardSpells.selfcheck.ts */
import assert from 'node:assert/strict'
import {
  TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID,
  TCE_ADDITIONAL_WIZARD_SPELL_SLUGS_2014,
  wizard2014SpellOnClassList,
} from './tceAdditionalWizardSpells'

assert.equal(TCE_ADDITIONAL_WIZARD_SPELLS_FEATURE_ID, 'additional_wizard_spells')
assert.equal(TCE_ADDITIONAL_WIZARD_SPELL_SLUGS_2014.length, 23)

assert.equal(
  wizard2014SpellOnClassList({
    spellSlug: 'fireball',
    classes: ['wizard'],
    tceAdditionalClasses: [],
    additionalWizardSpellsOn: false,
  }),
  true,
)
assert.equal(
  wizard2014SpellOnClassList({
    spellSlug: 'augury',
    classes: ['cleric'],
    tceAdditionalClasses: ['wizard'],
    additionalWizardSpellsOn: false,
  }),
  false,
)
assert.equal(
  wizard2014SpellOnClassList({
    spellSlug: 'augury',
    classes: ['cleric'],
    tceAdditionalClasses: ['wizard'],
    additionalWizardSpellsOn: true,
  }),
  true,
)

console.log('tceAdditionalWizardSpells.selfcheck: ok')