import assert from 'node:assert/strict'
import {
  clericArcaneMasterySlugs2014,
  readArcaneMasteryWizardSlug2014,
  syncClericArcaneMasterySpells2014,
} from './clericArcaneMastery2014.ts'
import { emptyFeaturePicks, setFeaturePick } from './featurePicks.ts'

const ENTRY = 'c-test'
let picks = emptyFeaturePicks()
picks = setFeaturePick(picks, ENTRY, 'arcane_mastery_6', 'chain_lightning')
picks = setFeaturePick(picks, ENTRY, 'arcane_mastery_9', 'wish')

assert.equal(readArcaneMasteryWizardSlug2014(picks, ENTRY, 6), 'chain_lightning')
assert.equal(clericArcaneMasterySlugs2014(picks, ENTRY, 16).length, 0)
assert.equal(clericArcaneMasterySlugs2014(picks, ENTRY, 17).length, 2)

const sync = syncClericArcaneMasterySpells2014({
  known: [],
  featurePicks: picks,
  classEntryId: ENTRY,
  clericLevel: 17,
  resolveSpell: (slug) => ({ slug, circle: 6, nameRu: slug, catalogId: slug }),
  createBase: () => ({ id: 'x', name: '', level: 0 }),
})
assert.equal(sync.known.length, 2)
assert.ok(sync.known.every((row) => row.prepared_locked && row.prepared))
console.log('clericArcaneMastery2014.selfcheck ok')