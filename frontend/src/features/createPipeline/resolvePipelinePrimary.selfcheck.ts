/** npx tsx src/features/createPipeline/resolvePipelinePrimary.selfcheck.ts */
import assert from 'node:assert/strict'
import { resolvePipelinePrimaryClassEntryId } from './resolveClassEntryIdForSubclass'

const fighter = { id: 'fighter-1' }
const cleric = { id: 'cleric-1' }

assert.equal(
  resolvePipelinePrimaryClassEntryId({
    classEntryId: 'fighter-1',
    classes: [fighter, cleric],
  }),
  'fighter-1',
  'stable primary when classEntryId is start class',
)

assert.equal(
  resolvePipelinePrimaryClassEntryId({
    classEntryId: 'cleric-1',
    classes: [fighter, cleric],
  }),
  'fighter-1',
  'multiclass: do not treat subclass row as primary when classEntryId moved',
)

assert.equal(
  resolvePipelinePrimaryClassEntryId({
    classEntryId: 'stale',
    classes: [fighter],
  }),
  'fighter-1',
  'sole class: remap stale id to live row',
)

console.log('resolvePipelinePrimary.selfcheck: ok')