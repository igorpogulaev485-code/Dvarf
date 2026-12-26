import assert from 'node:assert/strict'
import {
  applyDiscipleOfLifeToEffect2014,
  discipleOfLifeBonus2014,
  isDiscipleOfLifeHealingSpell2014,
} from './cleric2014Features.ts'

assert.equal(discipleOfLifeBonus2014(1), 3)
assert.equal(discipleOfLifeBonus2014(3), 5)
assert.ok(
  isDiscipleOfLifeHealingSpell2014(
    { level: 1, damage: '1d8+MOD', catalog_id: 'cure_wounds' },
    1,
  ),
)
assert.ok(
  !isDiscipleOfLifeHealingSpell2014({ level: 0, damage: '1d10', catalog_id: 'sacred_flame' }, 0),
)
assert.match(
  applyDiscipleOfLifeToEffect2014('1d8+3 (МУД)', 3),
  /\+3 \(Поборник жизни\)/,
)
console.log('cleric2014Features.selfcheck ok')