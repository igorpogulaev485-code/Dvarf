/**
 * npx --yes tsx src/shared/dnd/bridgeSubclassCatalogPicks.selfcheck.ts
 */
import assert from 'node:assert/strict'
import {
  bridgeSubclassCatalogPicksToFeaturePicks,
  bridgedFeatureChoicePick,
} from './bridgeSubclassCatalogPicks'
import { emptyFeaturePicks } from './featurePicks'
import { isFeatureChoiceComplete } from './pendingFeatureChoices'

const barb = 'barb-1'
const cleric = 'cleric-1'
const monk = 'monk-1'

const stormBridged = bridgeSubclassCatalogPicksToFeaturePicks({
  featurePicks: emptyFeaturePicks(),
  classEntryId: barb,
  grantPicks: { values: { storm_aura: 'desert' } },
})
assert.equal(
  bridgedFeatureChoicePick(stormBridged, barb, {
    id: 'storm_aura',
    choice: { id: 'storm_aura', label_ru: 'Среда', options: ['desert', 'sea', 'tundra'] },
  }),
  'desert',
)

const giantBridged = bridgeSubclassCatalogPicksToFeaturePicks({
  featurePicks: emptyFeaturePicks(),
  classEntryId: barb,
  grantPicks: {
    values: { giant_cantrip: 'Druidcraft', giant_damage_type: 'fire' },
  },
})
assert.equal(
  getGiantCantrip(giantBridged, barb),
  'Druidcraft',
  'giant cantrip on giants_power',
)
assert.equal(
  bridgedFeatureChoicePick(giantBridged, barb, {
    id: 'giants_havoc',
    choice: { id: 'giant_damage_type', label_ru: 'Тип', options: ['fire'] },
  }),
  'fire',
)

const knowledgeBridged = bridgeSubclassCatalogPicksToFeaturePicks({
  featurePicks: emptyFeaturePicks(),
  classEntryId: cleric,
  grantPicks: {
    values: { blessings_of_knowledge_skills: ['arcana', 'history'] },
  },
})
const knowledgeFeature = {
  id: 'blessings_of_knowledge',
  classEntryId: cleric,
  classLevel: 1,
  choice: {
    id: 'knowledge_skills',
    label_ru: '2 навыка',
    options: ['arcana', 'history', 'nature', 'religion'],
  },
} as Parameters<typeof isFeatureChoiceComplete>[0]
assert.equal(isFeatureChoiceComplete(knowledgeFeature, knowledgeBridged), true)

const monkBridged = bridgeSubclassCatalogPicksToFeaturePicks({
  featurePicks: emptyFeaturePicks(),
  classEntryId: monk,
  grantPicks: { values: { elemental_disciplines_3: ['fangs_of_the_fire_snake'] } },
})
const disciple = {
  id: 'disciple_of_the_elements',
  classEntryId: monk,
  classLevel: 3,
  choice: {
    id: 'elemental_disciplines',
    label_ru: 'Дисциплины',
    options_from: 'monk_elemental_disciplines',
    max_picks_by_level: { '3': 1 },
  },
} as Parameters<typeof isFeatureChoiceComplete>[0]
assert.equal(isFeatureChoiceComplete(disciple, monkBridged), true)

function getGiantCantrip(
  picks: ReturnType<typeof emptyFeaturePicks>,
  classEntryId: string,
): string | null {
  return bridgedFeatureChoicePick(picks, classEntryId, {
    id: 'giants_power',
    choice: { id: 'giant_cantrip', label_ru: 'Заговор', options: ['Druidcraft', 'Thaumaturgy'] },
  })
}

console.log('bridgeSubclassCatalogPicks.selfcheck: ok')