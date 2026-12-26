import assert from 'node:assert/strict'
import {
  bard2014MaterialFocusOk,
  bardHasInstrumentFocus,
  bardHasSwordsWeaponFocus,
} from './bard2014SpellFocus.ts'

assert.equal(
  bardHasInstrumentFocus([{ name: 'Лютня', qty: 1 }], []),
  true,
)
assert.equal(
  bardHasSwordsWeaponFocus([
    { name: 'Рапира', qty: 1, equipped: true },
  ]),
  true,
)
assert.equal(
  bard2014MaterialFocusOk({
    classSlug: 'bard',
    subclassSlug: 'college_of_swords',
    material: 'кусочек шерсти',
    items: [{ name: 'Скимитар', qty: 1, equipped: true }],
    toolNames: [],
  }),
  true,
)

console.log('bard2014SpellFocus.selfcheck: ok')