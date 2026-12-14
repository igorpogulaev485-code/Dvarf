/** npx tsx src/features/lobby/campaignRules.selfcheck.ts */
import {
  BOOK_SOURCE_CATALOG,
  HOMEBREW_CATALOG,
  HOMEBREW_KEYS,
  MASTER_HOMEBREW_KEYS,
  canonicalizeSource,
  defaultCampaignRules,
  encumbranceSpeedPenalty,
  normalizeCampaignRules,
  normalizeStartRules,
  sourceMatchesAllowed,
  summarizeEnabledRules,
  summarizeStartRules,
} from './campaignRules.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

// Старые 11 (12.11) + 10 O-03 + 7 O-04 (13.11). Крит «максимум + бросок» вне списка.
assert(HOMEBREW_KEYS.length === 28, '28 homebrew keys (11 + O-03 + O-04)')
assert(HOMEBREW_CATALOG.length === 28, 'catalog length 28')
assert(MASTER_HOMEBREW_KEYS.length === 17, '17 master rule keys')
assert(
  !HOMEBREW_KEYS.includes('crit_max_plus_dice' as never),
  'no crit max+dice key',
)
assert(
  HOMEBREW_CATALOG.every((row) => HOMEBREW_KEYS.includes(row.key)),
  'catalog keys match',
)
assert(
  MASTER_HOMEBREW_KEYS.every((k) => HOMEBREW_KEYS.includes(k)),
  'master keys in HOMEBREW_KEYS',
)

const defaults = defaultCampaignRules()
assert(defaults.edition_2014.feats_instead_of_asi === true, 'feats default on')
assert(defaults.edition_2014.ua_allowed === false, 'UA default off')
assert(canonicalizeSource('wgte') === 'erlw', 'wgte → erlw')
assert(defaults.edition_2014.multiclass === true, 'multiclass default on')
assert(defaults.edition_2014.hp_on_level_up === 'average', 'hp average')
assert(defaults.homebrew.hidden_death_saves === true, 'death saves hidden default')
assert(defaults.homebrew.encumbrance === false, 'encumbrance off')
assert(defaults.homebrew.dmg_disarm === false, 'disarm off')
assert(defaults.homebrew.dmg_falling === false, 'falling off')
assert(defaults.homebrew.xge_no_long_rest === false, 'no long rest off')
assert(defaults.homebrew.dmg_cleave === false, 'cleave off')
assert(defaults.homebrew.dmg_massive_damage === false, 'massive off')
assert(defaults.homebrew.dmg_lingering_injuries === false, 'injuries off')
assert(defaults.homebrew.dmg_morale === false, 'morale off')
assert(defaults.homebrew.dmg_hero_points === false, 'hero points off')
assert(defaults.homebrew.dmg_epic_heroism === false, 'epic off')
assert(defaults.homebrew.dmg_proficiency_dice === false, 'prof dice off')
assert(defaults.inspiration_after_roll === false, 'inspiration after roll off')
assert(defaults.enemies_ac_visible === false, 'enemy ac hidden')
assert(defaults.progression.mode === 'xp', 'xp default')
assert(defaults.progression.xp_remainder === 0, 'xp remainder default')
assert(defaults.start.level === 1, 'start level default')
assert(defaults.start.ability_method === 'any', 'start method any')
assert(defaults.start.allowed_sources[0] === 'phb', 'start books phb')
assert(defaults.start.starting_kit.mode === 'class_equipment', 'start kit equipment')

const normalized = normalizeCampaignRules({
  homebrew: { potion_bonus_self: true, inspiration_stack_max: 99 },
  custom_rules: ['  дом  ', ''],
  progression: { mode: 'xp', xp_remainder: 4 },
  start: { level: 3, ability_method: 'point_buy', allowed_sources: ['tasha'] },
})
assert(normalized.homebrew.potion_bonus_self === true, 'potion on')
assert(normalized.homebrew.inspiration_stack_max === 20, 'stack max clamped')
assert(normalized.homebrew.dmg_disarm === false, 'missing O-03 key → false')
assert(normalized.homebrew.xge_identify_spell === false, 'missing identify → false')
assert(normalized.homebrew.dmg_cleave === false, 'missing O-04 cleave → false')
assert(normalized.homebrew.dmg_epic_heroism === false, 'missing epic → false')
assert(normalized.homebrew.dmg_proficiency_dice === false, 'missing prof dice → false')
assert(normalized.custom_rules.length === 1, 'custom cleaned')
assert(normalized.progression.xp_remainder === 4, 'xp remainder kept')
assert(normalized.start.level === 3, 'start level 3')
assert(normalized.start.allowed_sources.includes('tce'), 'tasha → tce')

assert(canonicalizeSource('srd-5.1') === 'phb', 'srd → phb')
assert(sourceMatchesAllowed('xgte', ['xge']), 'xge alias')
assert(canonicalizeSource('ToH HB') === 'toh', 'ToH HB → toh')
assert(sourceMatchesAllowed('toh', ['toh']), 'toh allowed')
assert(BOOK_SOURCE_CATALOG.length >= 4, 'book catalog')

const T13_BOOKS = [
  'gos',
  'toa',
  'vrgr',
  'wbw',
  'scc',
  'aag',
  'bgg',
  'sat',
  'sotdq',
  'bgdia',
  'bmt',
] as const
for (const id of T13_BOOKS) {
  const entry = BOOK_SOURCE_CATALOG.find((b) => b.id === id)
  assert(entry, `missing book ${id}`)
  assert(entry.label_ru.length > 0, `${id} label_ru`)
  assert(sourceMatchesAllowed(id, [id]), `${id} allowed`)
  assert(!sourceMatchesAllowed(id, ['phb', 'scag']), `${id} blocked by PHB+SCAG`)
}
assert(canonicalizeSource('bpgg') === 'bgg', 'bpgg → bgg')
assert(canonicalizeSource('sdq') === 'sotdq', 'sdq → sotdq')
assert(canonicalizeSource('dragonlance') === 'sotdq', 'dragonlance → sotdq')
assert(sourceMatchesAllowed('gos', ['phb', 'scag', 'gos']), 'GoS unlocks gos')
assert(!sourceMatchesAllowed('totally-unknown-book', ['phb']), 'unknown source stays blocked')
assert(
  BOOK_SOURCE_CATALOG.some((b) => b.id === 'toh' && b.label_ru === 'Том героев'),
  'toh book chip',
)
assert(normalizeStartRules(null).banned_races.length === 0, 'start empty bans')
assert(summarizeStartRules(normalized.start).some((l) => /уровень/i.test(l)), 'start summary')
assert(
  summarizeStartRules(normalized.start).some((l) => /Книга игрока|Котел Таши/.test(l)),
  'start books RU',
)
assert(
  BOOK_SOURCE_CATALOG.every((b) => typeof b.label_ru === 'string' && b.label_ru.length > 0),
  'every book has label_ru',
)
assert(
  !summarizeStartRules(defaults.start).some((l) => /Player's Handbook/.test(l)),
  'no EN Player Handbook in summary',
)

const summary = summarizeEnabledRules(normalized)
assert(summary.some((line) => /зелье/i.test(line)), 'summary has potion')
assert(summary.some((line) => /Стартовый уровень/i.test(line)), 'summary has start')
// LV-06: start rules once inside enabled summary (no separate duplicate block in UI)
assert(
  summary.filter((line) => /Стартовый уровень/i.test(line)).length === 1,
  'start level once in summary',
)

const light = encumbranceSpeedPenalty(10, 51)
assert(light.tier === 'encumbered' && light.speedPenalty === 10, '5x str')
const heavy = encumbranceSpeedPenalty(10, 101)
assert(heavy.tier === 'heavily' && heavy.disadvantage, '10x str')

console.log('campaignRules.selfcheck: ok')
