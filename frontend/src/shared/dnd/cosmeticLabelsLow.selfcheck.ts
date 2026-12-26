/**
 * cosmetic-labels-low regression selfchecks.
 * Run: npx tsx src/shared/dnd/cosmeticLabelsLow.selfcheck.ts
 */

import assert from 'node:assert/strict'
import { classAsiPicksValid } from './classAsi.ts'
import { featureGlanceBookBadgeRu } from './classFeatures.ts'
import {
  multiclassAlreadyOnSheetReason,
  multiclassNewClassEligible,
  sheetAlreadyHasClassSlug,
} from './multiclassRules.ts'
import { monk2014CardOutcomeRu } from './monk2014Features.ts'
import { poolActiveLabelForFeature } from './rest.ts'

assert.equal(sheetAlreadyHasClassSlug('Варвар', ['Варвар', 'Воин']), true)
assert.equal(
  multiclassNewClassEligible({
    className: 'Варвар',
    currentClassNames: ['Варвар'],
    abilities: { str: 15, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  }),
  false,
)
assert.ok(multiclassAlreadyOnSheetReason('Монах').includes('Этот класс'))

assert.equal(
  classAsiPicksValid({
    modeId: 'plus2',
    keys: ['str'],
    abilities: { str: 19, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  }),
  false,
)

assert.equal(
  featureGlanceBookBadgeRu({ source_book: 'ftd' }),
  'Сокровищница драконов Физбана',
)
assert.equal(
  featureGlanceBookBadgeRu({ optional: true, source_book: 'tcoe' }),
  'TCE · опционально',
)

assert.equal(
  poolActiveLabelForFeature(
    { activeLabel: 'Непревзойдённый атлет', activeFeatureId: 'cd_peerless_athlete' },
    'cd_divine_smite',
  ),
  null,
)
assert.equal(
  poolActiveLabelForFeature(
    { activeLabel: 'Непревзойдённый атлет', activeFeatureId: 'cd_peerless_athlete' },
    'cd_peerless_athlete',
  ),
  'Непревзойдённый атлет',
)

assert.match(
  monk2014CardOutcomeRu({ featureId: 'slow_fall', monkLevel: 5, wisScore: 14 }) ?? '',
  /25 фт/,
)

console.log('cosmeticLabelsLow.selfcheck ok')