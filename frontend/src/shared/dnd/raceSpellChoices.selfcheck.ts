/**
 * Astral Elf / high elf racial spell_choices + Звёздный шаг resource.
 * Run: npx tsx src/shared/dnd/raceSpellChoices.selfcheck.ts
 */
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  emptyRacePicks,
  listMissingRaceSpellChoiceLabels,
  raceGrantDefFromCatalog,
  resolveRacialSpellsForGrant,
  validateRaceGrantPicks,
} from './raceGrants.ts'
import { desiredRaceResources, syncRaceResources } from './raceResources.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

const specPath = join(
  process.cwd(),
  process.cwd().endsWith('frontend')
    ? '../backend/data/races/phb2014_race_catalog_spec.json'
    : 'backend/data/races/phb2014_race_catalog_spec.json',
)
const spec = JSON.parse(readFileSync(specPath, 'utf8')) as {
  races: Array<Record<string, unknown> & { slug: string; name_ru: string }>
}

function defFor(slug: string) {
  const row = spec.races.find((r) => r.slug === slug)
  assert(row, `missing ${slug}`)
  const def = raceGrantDefFromCatalog({
    slug: row.slug,
    nameRu: row.name_ru,
    data: row,
  })
  assert(def, `def ${slug}`)
  return def
}

const astral = defFor('astral_elf')
assert(astral.spellChoices.length === 1, 'astral has astral_fire choice')
assert(astral.spellChoices[0]?.options.length === 3, 'three cantrips')
assert(astral.racialResources.some((r) => r.id === 'starlight_step'), 'starlight resource')
assert(
  astral.traitCards.some((c) => c.id === 'starlight_step'),
  'starlight trait card',
)

const empty = emptyRacePicks()
const missing = listMissingRaceSpellChoiceLabels({ def: astral, picks: empty })
assert(missing.includes('Астральное пламя'), 'missing label for old chars')

const picks = {
  ...empty,
  abilityBonusModeId: 'plus1x3',
  abilityBonusKeys: ['str', 'dex', 'con'] as const,
  languages: ['Эльфийский'],
  spellChoiceIds: { astral_fire: 'sacred_flame' },
  spellChoiceAbility: { astral_fire: 'cha' as const },
}
// Tasha flexible may use different mode ids — soft-validate spell fork only
assert(
  listMissingRaceSpellChoiceLabels({ def: astral, picks }).length === 0,
  'complete astral pick',
)

const spells = resolveRacialSpellsForGrant({ def: astral, picks })
assert(spells.some((s) => s.spellSlug === 'sacred_flame' && s.castingAbility === 'cha'), 'sacred flame cha')
assert(spells.every((s) => s.grant === 'innate' && s.level === 0), 'innate cantrips')

const desired = desiredRaceResources({
  racialResources: astral.racialResources,
  proficiencyBonus: 3,
})
assert(desired.length === 1 && desired[0]?.max === 3, 'PB=3 → 3 cells')
assert(desired[0]?.id === 'race-res:starlight_step', 'race-res id')
const synced = syncRaceResources(
  [{ id: 'race-res:starlight_step', name: 'old', max: 2, used: 1, reset: 'long', track: 'spend' }],
  desired,
)
assert(synced[0]?.max === 3 && synced[0]?.used === 1, 'keep used, bump max')

const high = defFor('high_elf')
assert(high.spellChoices[0]?.optionsFrom === 'wizard_cantrips', 'high elf wizard list')
assert((high.spellChoices[0]?.options.length ?? 0) >= 10, 'wizard cantrips expanded')

const drow = defFor('drow')
assert(drow.racialSpells.length === 3, 'drow innate trio')
assert(drow.spellChoices.length === 0, 'drow has no cantrip picker')

const half = defFor('half_elf_high')
assert(half.spellChoices[0]?.optionsFrom === 'wizard_cantrips', 'half elf high wizard cantrip')

const mpmmPath = specPath.replace(
  'phb2014_race_catalog_spec.json',
  'mpmm_race_catalog_spec.json',
)
const mpmm = JSON.parse(readFileSync(mpmmPath, 'utf8')) as {
  races: Array<Record<string, unknown> & { slug: string; name_ru: string }>
}
const koboldRow = mpmm.races.find((row) => row.slug === 'kobold_draconic_sorcery')
assert(koboldRow, 'kobold draconic sorcery')
const kobold = raceGrantDefFromCatalog({
  slug: koboldRow.slug,
  nameRu: koboldRow.name_ru,
  data: koboldRow,
})
assert(kobold?.spellChoices[0]?.optionsFrom === 'sorcerer_cantrips', 'kobold sorcerer list')
assert((kobold?.spellChoices[0]?.options.length ?? 0) >= 15, 'sorcerer cantrips expanded')
assert(
  kobold?.spellChoices[0]?.castingAbilityChoices.join(',') === 'int,wis,cha',
  'kobold casting ability choice',
)

// Firbolg Magic: catalog may still list the resource for docs, but the sheet
// must not show race-res:firbolg_magic (uses are per-spell grant_cast badges).
const firbolgRow = mpmm.races.find((row) => row.slug === 'firbolg')
assert(firbolgRow, 'firbolg row')
const firbolg = raceGrantDefFromCatalog({
  slug: firbolgRow.slug,
  nameRu: firbolgRow.name_ru,
  data: firbolgRow,
})
assert(firbolg, 'firbolg def')
assert(
  firbolg.racialResources.some((row) => row.id === 'firbolg_magic'),
  'catalog still declares firbolg_magic',
)
assert(
  firbolg.racialResources.some((row) => row.id === 'hidden_step'),
  'firbolg keeps hidden_step pool',
)
const firbolgDesired = desiredRaceResources({
  racialResources: firbolg.racialResources,
  proficiencyBonus: 2,
})
assert(
  !firbolgDesired.some((row) => row.id === 'race-res:firbolg_magic'),
  'firbolg_magic must not become a sheet pool',
)
assert(
  firbolgDesired.some((row) => row.id === 'race-res:hidden_step' && row.max === 2),
  'hidden_step still syncs to sheet',
)
const firbolgSynced = syncRaceResources(
  [
    {
      id: 'race-res:firbolg_magic',
      name: 'Магия фирболга',
      max: 2,
      used: 0,
      reset: 'long',
      track: 'spend',
    },
    {
      id: 'race-res:hidden_step',
      name: 'Скрытый шаг',
      max: 2,
      used: 1,
      reset: 'short',
      track: 'spend',
    },
    {
      id: 'gold',
      name: 'Золото',
      max: 9999,
      used: 42,
      reset: 'manual',
      track: 'stock',
    },
  ],
  firbolgDesired,
)
assert(
  !firbolgSynced.some((row) => row.id === 'race-res:firbolg_magic'),
  'old firbolg_magic pool is dropped on sync',
)
assert(
  firbolgSynced.some(
    (row) => row.id === 'race-res:hidden_step' && row.used === 1 && row.max === 2,
  ),
  'hidden_step used preserved',
)
assert(
  firbolgSynced.some((row) => row.id === 'gold' && row.used === 42),
  'manual gold untouched',
)

// validateRaceGrantPicks rejects incomplete spell choice when ASI/langs satisfied enough to reach it
const badSpell = validateRaceGrantPicks({
  def: astral,
  picks: {
    ...picks,
    spellChoiceIds: {},
    spellChoiceAbility: {},
  },
  requireFeat: false,
})
assert(badSpell && /Астральное пламя|заговор|выбор/i.test(badSpell), `spell validate: ${badSpell}`)

console.log('raceSpellChoices.selfcheck: ok')
