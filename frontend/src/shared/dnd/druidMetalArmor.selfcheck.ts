/** npx tsx src/shared/dnd/druidMetalArmor.selfcheck.ts */
import {
  inventoryItemIsMetallicForDruid,
  sheetHasDruid2014,
} from './druidMetalArmor'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

assert(
  inventoryItemIsMetallicForDruid({
    armorKind: 'medium',
    name: 'Чешуйчатый доспех',
  }),
)
assert(
  !inventoryItemIsMetallicForDruid({
    armorKind: 'light',
    name: 'Кожаный доспех',
  }),
)
assert(
  !inventoryItemIsMetallicForDruid({
    armorKind: 'medium',
    name: 'Шкурный доспех',
  }),
)
assert(
  !inventoryItemIsMetallicForDruid({
    armorKind: 'shield',
    name: 'Щит',
    notes: 'деревянный',
  }),
)
assert(
  inventoryItemIsMetallicForDruid({
    armorKind: 'shield',
    name: 'Щит',
  }),
)
assert(sheetHasDruid2014([{ name: 'Друид', level: 1 }]))
assert(!sheetHasDruid2014([{ name: 'Воин', level: 3 }]))

console.log('druidMetalArmor.selfcheck ok')