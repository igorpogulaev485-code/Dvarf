/**
 * npx tsx frontend/src/shared/dnd/monk2014Features.selfcheck.ts
 */

import assert from 'node:assert/strict'
import {
  monkKiSaveDc2014,
  pickUnarmoredDefense2014,
  resolveUnarmoredDefenseCandidates2014,
} from './monk2014Features.ts'

assert.equal(monkKiSaveDc2014(16, 3), 8 + 3 + 3)

const barbMonk = resolveUnarmoredDefenseCandidates2014({
  unlocked: [{ id: 'unarmored_defense_barb' }, { id: 'unarmored_defense_monk' }],
  dexMod: 3,
  abilityMods: { dex: 3, con: 1, wis: 3 },
})
assert.equal(barbMonk.length, 2)
const picked = pickUnarmoredDefense2014({ candidates: barbMonk, shield: false })
assert.equal(picked.activeId, 'monk')
assert.equal(picked.defense?.secondMod, 'wis')

const withShield = pickUnarmoredDefense2014({ candidates: barbMonk, shield: true })
assert.equal(withShield.activeId, 'barb')

console.log('monk2014Features.selfcheck: ok')