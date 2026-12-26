/**
 * UIW-02 / UIW-04: patron expanded lists + bonus cantrips.
 * Run: npx --yes tsx src/shared/dnd/warlockExpandedSpells.selfcheck.ts
 */
import { bonusCantripGrants } from './bonusCantrips.ts'
import { catalogSpellMatchesShelf, type GrimoireShelfSource } from './castProfiles.ts'
import { resolveSubclassSlugFromClassRow } from './classFeatures.ts'
import { spellOnWarlockExpandedList } from './pack04SorcererWarlock.ts'

function assert(cond: unknown, message: string): void {
  if (!cond) throw new Error(message)
}

assert(
  resolveSubclassSlugFromClassRow({
    subclass_name: '',
    subclass_catalog_id: 'the_archfey',
  }) === 'the_archfey',
  'catalog id alone resolves archfey',
)

assert(
  resolveSubclassSlugFromClassRow({
    subclass_name: 'Небожитель',
    subclass_catalog_id: null,
  }) === 'the_celestial',
  'russian patron name resolves',
)

const archfeyShelf: GrimoireShelfSource = {
  slug: 'warlock',
  labelRu: 'Колдун',
  mode: 'known',
  aloneMaxLevel: 2,
  subclassSlug: 'the_archfey',
}

assert(
  catalogSpellMatchesShelf(['bard'], 1, archfeyShelf, [], 'faerie_fire'),
  'faerie fire on archfey expanded list',
)
assert(
  catalogSpellMatchesShelf(['warlock'], 1, archfeyShelf, [], 'armor_of_agathys'),
  'warlock list spell still matches',
)

assert(
  spellOnWarlockExpandedList({
    spellSlug: 'cure_wounds',
    subclassSlug: 'the_celestial',
    genieKind: null,
  }),
  'celestial cure wounds',
)

const celestialCantrips = bonusCantripGrants('the_celestial', { values: {} })
assert(
  celestialCantrips.some((row) => row.nameEn === 'Light') &&
    celestialCantrips.some((row) => row.nameEn === 'Sacred Flame'),
  'celestial bonus cantrips',
)
const undyingCantrips = bonusCantripGrants('the_undying', { values: {} })
assert(
  undyingCantrips.some((row) => row.nameEn === 'Spare the Dying'),
  'undying spare the dying',
)

console.log('warlockExpandedSpells.selfcheck: ok')