/**
 * Run: npx tsx --tsconfig tsconfig.app.json src/shared/dnd/paladin2014Features.selfcheck.ts
 */
import assert from 'node:assert/strict'
import {
  auraOfTheSentinelInitiativeBonus,
  oathbreakerAlignmentWarning,
  shouldShowPaladin2014Feature,
} from './paladin2014Features.ts'

assert.equal(shouldShowPaladin2014Feature('aura_improvements'), false)
assert.equal(shouldShowPaladin2014Feature('lay_on_hands'), true)
assert.equal(auraOfTheSentinelInitiativeBonus(3), 3)
assert.equal(auraOfTheSentinelInitiativeBonus(0), 1)

assert.ok(
  oathbreakerAlignmentWarning({
    subclassSlug: 'oathbreaker',
    alignmentSlug: 'lawful_good',
    alignmentText: '',
  }),
)
assert.equal(
  oathbreakerAlignmentWarning({
    subclassSlug: 'oathbreaker',
    alignmentSlug: 'neutral_evil',
    alignmentText: '',
  }),
  null,
)

console.log('paladin2014Features.selfcheck ok')