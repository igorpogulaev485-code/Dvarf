import assert from 'node:assert/strict'
import {
  convertSlotToPoints2014,
  createSlotFromPoints2014,
  sorcerer2014UseFeatureId,
} from './sorcerer2014Features'

assert.equal(sorcerer2014UseFeatureId('wild_magic_surge'), 'wild_magic_surge')
assert.equal(sorcerer2014UseFeatureId('nope'), null)

const blocked = convertSlotToPoints2014({
  slots: { '1': { max: 4, used: 0 } },
  pact: null,
  slotLevel: 1,
  sorceryMax: 5,
  sorceryUsed: 0,
})
assert.equal(blocked.ok, false)

const pact = convertSlotToPoints2014({
  slots: {},
  pact: { max: 2, used: 0, level: 2 },
  slotLevel: 2,
  usePact: true,
  sorceryMax: 5,
  sorceryUsed: 4,
})
assert.equal(pact.ok, true)
if (pact.ok) assert.equal(pact.sorceryUsed, 2)

const created = createSlotFromPoints2014({
  slots: { '1': { max: 4, used: 0 } },
  slotLevel: 1,
  sorceryMax: 5,
  sorceryUsed: 2,
})
assert.equal(created.ok, true)

console.log('sorcerer2014Features.selfcheck ok')