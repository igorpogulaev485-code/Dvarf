/**
 * Narrow checks for toasts-409-resources (SYS-05/06, UC-08, UPL-10).
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resetResourcesOnRest, type SheetResource } from '../../shared/dnd/rest.ts'
import {
  emptyTurnEconomy,
  resetTurnEconomyOnRest,
} from '../../shared/dnd/turnEconomy.ts'

const here = dirname(fileURLToPath(import.meta.url))

const pipelinePage = readFileSync(
  join(here, '../../pages/CreateCharacterPage.tsx'),
  'utf8',
)
assert.match(pipelinePage, /stateRef\.current/)
assert.doesNotMatch(
  pipelinePage,
  /let saved = false[\s\S]*?if \(!saved\)/,
  'subclass commit must not read saved from inside setState',
)

const applyBuff = readFileSync(join(here, 'applySpellBuff.ts'), 'utf8')
assert.match(applyBuff, /onServerSheetVersionBump/)

const restDialog = readFileSync(join(here, 'RestDialog.tsx'), 'utf8')
assert.match(restDialog, /resetTurnEconomyOnRest/)

const pool: SheetResource = {
  id: 'paladin:channel_divinity',
  name: 'Божественный канал',
  max: 1,
  used: 1,
  reset: 'short',
  activeLabel: 'Священное оружие',
}
const afterShort = resetResourcesOnRest([pool], 'short')[0]!
assert.equal(afterShort.used, 0)
assert.equal(afterShort.activeLabel, undefined)

const te = {
  ...emptyTurnEconomy(),
  bonus: true,
  action: true,
  actionSpentAs: 'feature' as const,
  gmLocks: ['action' as const],
  surprised: true,
}
const restedTe = resetTurnEconomyOnRest(te)
assert.equal(restedTe.bonus, false)
assert.equal(restedTe.action, false)
assert.deepEqual(restedTe.gmLocks, ['action'])
assert.equal(restedTe.surprised, true)

console.log('toasts409.selfcheck: ok')