/** Lobby feat picker: books, UA, race suffix, SCAG, wgte, campaign text. */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  canonicalizeSource,
  defaultCampaignRules,
  normalizeCampaignRules,
  sourceMatchesAllowed,
} from '../../features/lobby/campaignRules.ts'
import {
  featAllowedByLobby,
  featComboboxLabel,
} from './featPickerFilter.ts'
import {
  featGrantDefFromCatalog,
  featPrerequisitesUnmet,
  matchRacePrerequisite,
} from './featGrants.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../backend/data/feats')

function loadFeat(file: string, slug: string) {
  const spec = JSON.parse(readFileSync(join(root, file), 'utf8')) as {
    feats: Array<{ slug: string; name_ru: string; source: string; data: Record<string, unknown> }>
  }
  const row = spec.feats.find((item) => item.slug === slug)
  assert(row, `${slug} in ${file}`)
  const def = featGrantDefFromCatalog({
    slug: row.slug,
    nameRu: row.name_ru,
    data: row.data,
  })
  assert(def, `${slug} def`)
  return { row, def }
}

const phbXge = { allowedSources: ['phb', 'xge'], allowUa: false }
const phbScc = { allowedSources: ['phb', 'scc'], allowUa: false }
const open = { allowedSources: null, allowUa: false }

assert(featAllowedByLobby('xge', phbXge), 'PHB+XGE keeps XGE')
assert(!featAllowedByLobby('scc', phbXge), 'PHB+XGE hides Strixhaven')
assert(featAllowedByLobby('scc', phbScc), 'PHB+SCC keeps Strixhaven')
assert(featAllowedByLobby('scc', open), 'outside lobby SCC stays')
assert(!featAllowedByLobby('ua', phbXge), 'UA hidden without switch')
assert(!featAllowedByLobby('ua', open), 'UA hidden outside lobby')
assert(featAllowedByLobby('ua', { allowedSources: ['phb'], allowUa: true }), 'UA switch shows UA')
assert(featAllowedByLobby('scag', { allowedSources: ['scag'], allowUa: false }), 'SCAG book keeps svirfneblin')
assert(!featAllowedByLobby('scag', phbXge), 'PHB+XGE hides SCAG feat')
assert(featAllowedByLobby('sdq', { allowedSources: ['sotdq'], allowUa: false }), 'SotDQ alias keeps sdq')
assert(!featAllowedByLobby('sdq', phbXge), 'no SotDQ hides Dragonlance feat')
assert(canonicalizeSource('wgte') === 'erlw', 'wgte → erlw')
assert(sourceMatchesAllowed('wgte', ['erlw']), 'wgte counts as ERLW')
assert(featAllowedByLobby('wgte', { allowedSources: ['erlw'], allowUa: false }), 'lobby ERLW keeps wgte')
assert(!featAllowedByLobby('wgte', phbXge), 'without ERLW wgte stays hidden')

assert(featComboboxLabel('Скрытный (UA)', 'ua') === 'Скрытный (UA)', 'UA name already marked')
assert(featComboboxLabel('Скрытный', 'ua') === 'Скрытный · UA', 'UA mark on plain name')

assert(
  matchRacePrerequisite({ allowed: ['drow', 'elf_drow'], raceSlug: 'drow', raceParentSlug: 'elf' }),
  'drow matches',
)
assert(
  !matchRacePrerequisite({
    allowed: ['drow', 'elf_drow'],
    raceSlug: 'half_elf_drow',
    raceParentSlug: 'half_elf',
  }),
  'half-elf drow is not drow',
)
assert(
  !matchRacePrerequisite({
    allowed: ['wood_elf', 'elf_wood'],
    raceSlug: 'half_elf_wood',
    raceParentSlug: 'half_elf',
  }),
  'half-elf wood is not wood elf',
)
assert(
  matchRacePrerequisite({
    allowed: ['elf', 'half_elf'],
    raceSlug: 'half_elf_drow',
    raceParentSlug: 'half_elf',
  }),
  'half-elf still matches half_elf',
)
assert(
  matchRacePrerequisite({ allowed: ['elf'], raceSlug: 'high_elf', raceParentSlug: 'elf' }),
  'high elf matches elf',
)

const abilities = { str: 10, dex: 13, con: 10, int: 13, wis: 13, cha: 13 }
const armor = { light: true, medium: false, heavy: false, shields: false }
const accuracy = loadFeat('xge2014_feat_catalog_spec.json', 'elven_accuracy')
assert(
  featPrerequisitesUnmet(accuracy.def, {
    abilities,
    armor,
    hasSpellcasting: false,
    raceSlug: 'high_elf',
    raceParentSlug: 'elf',
  }) == null,
  'high elf sees elven accuracy',
)

const favored = loadFeat('sdq2014_feat_catalog_spec.json', 'divinely_favored')
assert(
  featPrerequisitesUnmet(favored.def, {
    abilities,
    armor,
    hasSpellcasting: true,
    characterLevel: 4,
  }) == null,
  'campaign text does not hide the feat',
)
assert(String(favored.def.prerequisitesRu || '').includes('Кампания') || String(favored.row.data.prerequisites_ru || '').includes('кампания'), 'campaign stays in the requirement text')

const svirf = loadFeat('xge2014_feat_catalog_spec.json', 'svirfneblin_magic')
assert(svirf.row.source === 'scag', 'svirfneblin source is SCAG')

const defaults = defaultCampaignRules()
assert(defaults.edition_2014.ua_allowed === false, 'UA switch default off')
assert(
  normalizeCampaignRules({ edition_2014: { ua_allowed: true } }).edition_2014.ua_allowed,
  'UA switch persists',
)

console.log('featPickerFilter.selfcheck: ok')
