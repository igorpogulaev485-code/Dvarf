import assert from 'node:assert/strict'
import {
  glamourMantleTempHp2014,
  glamourMantleTargets2014,
  bard2014GlamourUseFeatureId,
} from './bard2014Features.ts'

assert.equal(glamourMantleTempHp2014(3), 5)
assert.equal(glamourMantleTempHp2014(5), 8)
assert.equal(glamourMantleTempHp2014(10), 11)
assert.equal(glamourMantleTempHp2014(14), 14)
assert.equal(glamourMantleTargets2014(20), 5)
assert.equal(bard2014GlamourUseFeatureId('enthralling_performance'), true)
assert.equal(bard2014GlamourUseFeatureId('mantle_of_majesty'), false)

console.log('bard2014Features.selfcheck: ok')