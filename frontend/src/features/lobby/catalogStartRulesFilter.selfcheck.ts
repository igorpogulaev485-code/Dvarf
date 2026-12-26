/** npx tsx src/features/lobby/catalogStartRulesFilter.selfcheck.ts */
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  catalogEntryAllowedByStartRules,
  filterCatalogByStartRules,
  spellCatalogEntryAllowed,
} from './catalogStartRulesFilter.ts'
import { normalizeStartRules } from './campaignRules.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const phbOnly = normalizeStartRules({ allowed_sources: ['phb'] })

const tceSubclass = {
  slug: 'path_of_the_beast',
  source: 'tce',
} as CatalogEntry
const phbSubclass = {
  slug: 'path_of_the_berserker',
  source: 'phb',
} as CatalogEntry

assert(
  !catalogEntryAllowedByStartRules(tceSubclass, phbOnly, 'subclass'),
  'TCE subclass hidden on PHB-only',
)
assert(
  catalogEntryAllowedByStartRules(phbSubclass, phbOnly, 'subclass'),
  'PHB subclass on PHB-only',
)

const filtered = filterCatalogByStartRules(
  [tceSubclass, phbSubclass],
  phbOnly,
  'subclass',
)
assert(filtered.length === 1 && filtered[0]!.slug === 'path_of_the_berserker', 'filter list')

const sccSpell = {
  id: 'spell-scc-1',
  slug: 'artistic_finesse',
  source: 'scc',
  data: { level: 1, source_book: 'SCC', classes: ['sorcerer'] },
} as CatalogEntry
const phbSpell = {
  id: 'spell-phb-1',
  slug: 'fire_bolt',
  source: 'phb',
  data: { level: 0, classes: ['sorcerer'] },
} as CatalogEntry

assert(
  !spellCatalogEntryAllowed(sccSpell, phbOnly.allowed_sources, new Set()),
  'SCC spell hidden PHB-only',
)
assert(spellCatalogEntryAllowed(phbSpell, phbOnly.allowed_sources, new Set()), 'PHB spell visible')
assert(
  spellCatalogEntryAllowed(sccSpell, phbOnly.allowed_sources, new Set(['spell-scc-1'])),
  'known SCC spell kept',
)

console.log('catalogStartRulesFilter.selfcheck ok')