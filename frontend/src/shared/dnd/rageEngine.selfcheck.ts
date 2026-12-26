/**
 * Run: npx tsx src/shared/dnd/rageEngine.selfcheck.ts
 */
import {
  hotConditionLabelsForRage,
  isRagingFromEffects,
  rageCastBlockReason,
  resetFanaticalFocusOnRageEnter,
  suppressesUnconsciousAtZeroHp,
} from './rageEngine.ts'
import { buildBuffEffect } from './activeEffects.ts'

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg)
}

const rageFx = [buildBuffEffect({ slug: 'rage', name: 'Ярость', classLevel: 5 })!]

assert(isRagingFromEffects(rageFx), 'rage active')
assert(!isRagingFromEffects([]), 'no rage')
assert(rageCastBlockReason(rageFx) !== null, 'cast blocked')
assert(rageCastBlockReason([]) === null, 'cast ok')

assert(
  suppressesUnconsciousAtZeroHp({
    effects: rageFx,
    features: [{ id: 'rage_beyond_death', classEntryId: 'c1', classLevel: 14 }],
    hpCurrent: 0,
  }),
  'zealot 0 hp',
)
assert(
  !suppressesUnconsciousAtZeroHp({
    effects: rageFx,
    features: [{ id: 'rage_beyond_death', classEntryId: 'c1', classLevel: 13 }],
    hpCurrent: 0,
  }),
  'no zealot level',
)

const labels = hotConditionLabelsForRage(rageFx)
assert(labels.includes('Ярость'), 'hot label rage')

const resources = resetFanaticalFocusOnRageEnter(
  [
    {
      id: 'feat:barbarian:fanatical_focus:ce1',
      name: 'Фанатичный фокус',
      max: 1,
      used: 1,
      reset: 'short',
    },
  ],
  'ce1',
)
assert(resources[0]!.used === 0, 'focus reset')

console.log('rageEngine.selfcheck: ok')