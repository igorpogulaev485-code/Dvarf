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
import { cleric2014CardOutcomeRu } from './cleric2014Features.ts'
import { barbarian2014CardOutcomeRu } from './barbarian2014Features.ts'
import {
  desiredResourcesFromFeatures,
  featureResourceId,
} from './featureResources.ts'
import { saveProficiencySourceLabelRu } from './featureSaveProficiency.ts'
import { multiclassGateReasonForClass } from './multiclassRules.ts'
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

assert.match(
  cleric2014CardOutcomeRu({
    featureId: 'cd_touch_of_death',
    clericLevel: 17,
    wisScore: 16,
    proficiencyBonus: 6,
  }) ?? '',
  /34/,
)

assert.equal(
  barbarian2014CardOutcomeRu({ featureId: 'extra_attack', barbarianLevel: 5 }),
  'Атаки за действие: 2',
)

const monkHot = desiredResourcesFromFeatures({
  features: [
    {
      id: 'empty_body',
      level: 18,
      name_ru: 'Пустое тело',
      name_en: 'Empty Body',
      summary_ru: '',
      kind: 'action',
      classEntryId: 'monk-1',
      className: 'Монах',
      classLevel: 18,
      source: 'class',
      subclassSlug: null,
      subclassName: null,
      resourceUses: null,
      resource: {
        uses: 0,
        recharge: 'short_rest',
        pool_id: 'ki',
        track: 'spend',
        show_on_hot: true,
      },
    },
  ],
  characterLevel: 18,
  classSlugByEntryId: { 'monk-1': 'monk' },
})
assert.ok(
  monkHot.some(
    (row) =>
      row.onHot &&
      row.id === featureResourceId('monk', 'hot_empty_body', 'monk-1'),
  ),
)

assert.match(
  saveProficiencySourceLabelRu({
    ability: 'str',
    classes: [{ name: 'Barbarian' }],
    features: [],
    proficient: true,
  }) ?? '',
  /класс/,
)

const monkMc = multiclassGateReasonForClass({
  className: 'Монах',
  currentClassNames: ['Чародей'],
  abilities: { str: 10, dex: 11, con: 10, int: 10, wis: 11, cha: 14 },
})
assert.ok(monkMc)
assert.match(monkMc, /ЛОВ/)
assert.match(monkMc, /МУД/)

console.log('cosmeticLabelsLow.selfcheck ok')