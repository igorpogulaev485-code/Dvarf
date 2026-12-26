/** Quick node selfcheck: npx tsx src/shared/dnd/tceAdditionalDruidSpells.selfcheck.ts */
import {
  TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID,
  druid2014SpellOnClassList,
  isTceAdditionalDruidSpellSlug2014,
} from './tceAdditionalDruidSpells'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

assert(TCE_ADDITIONAL_DRUID_SPELLS_FEATURE_ID === 'additional_druid_spells', 'feature id')
assert(isTceAdditionalDruidSpellSlug2014('revivify'))
assert(!isTceAdditionalDruidSpellSlug2014('cure_wounds'))

assert(
  druid2014SpellOnClassList({
    spellSlug: 'aura_of_vitality',
    classes: ['paladin'],
    tceAdditionalClasses: ['druid'],
    additionalDruidSpellsOn: false,
  }) === false,
  'gated off',
)
assert(
  druid2014SpellOnClassList({
    spellSlug: 'aura_of_vitality',
    classes: [],
    tceAdditionalClasses: ['druid'],
    additionalDruidSpellsOn: true,
  }),
)

console.log('tceAdditionalDruidSpells.selfcheck ok')