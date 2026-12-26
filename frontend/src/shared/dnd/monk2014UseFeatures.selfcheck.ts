/** npx tsx --tsconfig tsconfig.app.json src/shared/dnd/monk2014UseFeatures.selfcheck.ts */
import assert from 'node:assert/strict'
import {
  applyMonk2014BreathUse,
  monk2014UseFeatureId,
} from './monk2014UseFeatures.ts'
import { FEATURE_RESOURCE_PREFIX } from './featureResources.ts'

assert.equal(monk2014UseFeatureId('breath_of_the_dragon'), 'breath_of_the_dragon')
assert.equal(monk2014UseFeatureId('flurry'), null)

const classEntryId = 'm1'
const breathId = `${FEATURE_RESOURCE_PREFIX}monk:breath_of_the_dragon:${classEntryId}`
const kiId = `${FEATURE_RESOURCE_PREFIX}monk:ki:${classEntryId}`
const resources = [
  { id: breathId, name: 'Дыхание', max: 2, used: 0, reset: 'long' as const },
  { id: kiId, name: 'Ци', max: 5, used: 0, reset: 'short' as const },
]

const out = applyMonk2014BreathUse({
  featureId: 'breath_of_the_dragon',
  classEntryId,
  classSlug: 'monk',
  resources,
  featurePicks: { values: {} },
  monkLevel: 5,
  wisScore: 16,
  proficiencyBonus: 3,
  damageType: 'cold',
  payKi: false,
})
assert.ok(out.ok)
assert.equal(out.featurePicks?.values[`${classEntryId}:draconic_disciple`], 'cold')
assert.match(out.message, /Сл 14/)
assert.equal(
  out.resources.find((r) => r.id === breathId)?.used,
  1,
)

console.log('monk2014UseFeatures.selfcheck: ok')