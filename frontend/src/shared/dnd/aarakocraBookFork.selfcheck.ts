/**
 * Aarakocra EEPC is a book fork of MPMM root (parent_slug + version_family).
 * Run: npx tsx src/shared/dnd/aarakocraBookFork.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  raceBookVersionForkPicker,
  resolveRaceGrantDef,
} from './raceGrants.ts'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
const mpmm = JSON.parse(
  readFileSync(join(rootDir, 'backend/data/races/mpmm_race_catalog_spec.json'), 'utf8'),
)
const setting = JSON.parse(
  readFileSync(join(rootDir, 'backend/data/races/setting_race_catalog_spec.json'), 'utf8'),
)
const rootRow = mpmm.races.find((r: { slug: string }) => r.slug === 'aarakocra')
const eepcRow = setting.races.find((r: { slug: string }) => r.slug === 'aarakocra_eepc')
assert(rootRow && eepcRow, 'catalog rows')
assert.equal(eepcRow.parent_slug, 'aarakocra', 'EEPC forks MPMM root')
assert.equal(rootRow.version_family, 'aarakocra')

const rootDef = resolveRaceGrantDef({
  raceName: rootRow.name_ru,
  catalogSlug: rootRow.slug,
  catalogData: rootRow,
  nameRu: rootRow.name_ru,
})
const eepcDef = resolveRaceGrantDef({
  raceName: eepcRow.name_ru,
  catalogSlug: eepcRow.slug,
  catalogData: eepcRow,
  nameRu: eepcRow.name_ru,
})
assert(rootDef && eepcDef)
assert(
  raceBookVersionForkPicker(rootDef, [eepcDef]),
  'book version fork picker',
)

console.log('aarakocraBookFork.selfcheck: ok')