/**
 * Run: npx --yes tsx src/shared/dnd/warlockInvocations.selfcheck.ts
 */
import assert from 'node:assert/strict'
import {
  warlockInvocationPickerIds,
  WARLOCK_INVOCATIONS,
  invocationById,
} from './warlockInvocations.ts'
import {
  invocationIsSelectable,
  invocationPrerequisiteError,
  warlockInvocationPrerequisiteContext,
} from './pack04SorcererWarlock.ts'

const picker = warlockInvocationPickerIds()
assert.equal(picker.length, 54, `picker count ${picker.length}`)
assert.equal(WARLOCK_INVOCATIONS.filter((r) => !r.deprecatedAsInvocation).length, 54)

const phb = WARLOCK_INVOCATIONS.filter((r) => !r.sourceBook && !r.deprecatedAsInvocation)
const xgte = WARLOCK_INVOCATIONS.filter((r) => r.sourceBook === 'xgte')
const tce = WARLOCK_INVOCATIONS.filter((r) => r.sourceBook === 'tce' && !r.deprecatedAsInvocation)
assert.equal(phb.length, 32, `phb ${phb.length}`)
assert.equal(xgte.length, 14, `xgte ${xgte.length}`)
assert.equal(tce.length, 8, `tce ${tce.length}`)

const tomb = invocationById('tomb_of_levistus')
assert.ok(tomb?.summaryRu.includes('недееспособ'), 'tomb incapacitated')
assert.equal(tomb?.limitPerLongRest, 1)

const ctxBlast = warlockInvocationPrerequisiteContext({
  knownSpellSlugs: [],
  subclassSlug: 'the_fiend',
})
assert.equal(
  invocationPrerequisiteError('agonizing_blast', 5, null, { ...ctxBlast, hasEldritchBlast: false }),
  'Мучительный заговор: нужен заговор «Мистический заряд»',
)
assert.ok(invocationIsSelectable('agonizing_blast', 5, null, { ...ctxBlast, hasEldritchBlast: true }))

assert.ok(
  invocationPrerequisiteError('relentless_hex', 7, null, {
    hasEldritchBlast: true,
    hasCurseOrHex: false,
  })?.includes('Сглаз'),
)

console.log('warlockInvocations.selfcheck: ok')