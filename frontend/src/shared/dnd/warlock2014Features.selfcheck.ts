/** npx tsx src/shared/dnd/warlock2014Features.selfcheck.ts */

import assert from 'node:assert/strict'
import {
  applyLongRestFeaturePicks2014,
  applyWarlock2014FeatureUse,
  readLongRestLock,
  LIMITED_WISH_LOCK_PICK,
  rollWarlockLongRestLockD4,
} from './warlock2014Features.ts'
import { setFeaturePick } from './featurePicks.ts'

const classId = 'warlock-1'
let picks = setFeaturePick({ values: {} }, classId, LIMITED_WISH_LOCK_PICK, '2')
assert.equal(readLongRestLock(picks, classId, LIMITED_WISH_LOCK_PICK), 2)
picks = applyLongRestFeaturePicks2014(picks)
assert.equal(readLongRestLock(picks, classId, LIMITED_WISH_LOCK_PICK), 1)

const blocked = applyWarlock2014FeatureUse({
  featureId: 'limited_wish',
  classEntryId: classId,
  resources: [{ id: 'x:limited_wish', label: 'wish', max: 1, used: 0, recharge: 'long_rest' }],
  featurePicks: picks,
  poolId: 'limited_wish',
  rng: () => 0.99,
})
assert.equal(blocked.ok, false)

assert.equal(rollWarlockLongRestLockD4(() => 0), 1)
assert.equal(rollWarlockLongRestLockD4(() => 0.99), 4)

console.log('warlock2014Features.selfcheck: ok')