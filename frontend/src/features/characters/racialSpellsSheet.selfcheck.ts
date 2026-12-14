/**
 * Warrior 5 racial spells: unlock 3/5, ability, DC, blank-row slug, uses.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/racialSpellsSheet.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { applyRaceGrantToDraft } from './raceEffects.ts'
import {
  emptyRacePicks,
  innateCastingAbilityChoices,
  resolveRaceGrantDef,
  type AbilityKey,
  type RaceGrantPicks,
} from '../../shared/dnd/raceGrants.ts'
import { resolveSpellCastStats } from '../../shared/dnd/castProfiles.ts'
import { withBundledRules } from './alwaysPreparedSpellEnrichment.ts'
import {
  EMPTY_ARMOR,
  EMPTY_PHYSIQUE,
  EMPTY_WEAPONS,
} from './identity.ts'
import { SKILL_DEFS, abilityModifier } from './sheetTypes.ts'
import { DEFAULT_TEXT_BLOCKS } from './textBlocks.ts'
import { readSpells } from './spells.ts'
import type { CatalogEntry } from '../../shared/api/catalog.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

const here = dirname(fileURLToPath(import.meta.url))
const racesDir = join(here, '../../../../backend/data/races')

function loadRace(slug: string): CatalogEntry {
  for (const file of [
    'phb2014_race_catalog_spec.json',
    'mpmm_race_catalog_spec.json',
    'setting_race_catalog_spec.json',
  ]) {
    const spec = JSON.parse(readFileSync(join(racesDir, file), 'utf8')) as {
      races: Array<Record<string, unknown> & { slug: string; name_ru: string }>
    }
    const row = spec.races.find((race) => race.slug === slug)
    if (!row) continue
    return {
      id: slug,
      kind: 'race',
      slug,
      name_ru: row.name_ru,
      name_en: null,
      rules_edition: '2014',
      parent_id: null,
      source: null,
      external_ref: null,
      data: row,
      sort_order: 0,
      is_active: true,
      created_at: '',
      updated_at: '',
    }
  }
  throw new Error(`missing race ${slug}`)
}

function draft() {
  return {
    identity: {
      experience: 0,
      subclassName: '',
      background: '',
      backgroundSlug: null,
      speciesSlug: null,
      alignment: '',
      alignmentText: '',
      gender: null,
      size: 'medium',
      playerName: '',
      carry: '',
      darkvision: 0,
      armor: { ...EMPTY_ARMOR },
      weapons: { ...EMPTY_WEAPONS, extras: [] },
      languages: [],
      tools: [],
      raceAppliedLanguages: [],
      physique: { ...EMPTY_PHYSIQUE },
    },
    skills: Object.fromEntries(
      SKILL_DEFS.map((skill) => [skill.key, { is_proficient: false, is_expertise: false }]),
    ),
    abilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
    speed: null,
    climbSpeed: null,
    swimSpeed: null,
    flySpeed: null,
    textBlocks: DEFAULT_TEXT_BLOCKS.map((item) => ({
      key: item.key,
      defaultLabel: item.defaultLabel,
      customLabel: null,
      isHidden: false,
      value: '',
      isCustom: false,
      resourceId: null,
      parts: [{ id: `part-${item.key}`, kind: 'text' as const, value: '' }],
    })),
    weapons: [],
    spells: readSpells({}),
    raceGrant: null,
    raceGrantPicks: null,
    classGrantedSkills: new Set<string>(),
    classGrantedTools: new Set<string>(),
    classGrantedArmor: new Set<never>(),
    classGrantedWeaponExtras: new Set<string>(),
  }
}

function picksFor(entry: CatalogEntry): RaceGrantPicks {
  const def = resolveRaceGrantDef({
    raceName: entry.name_ru,
    catalogSlug: entry.slug,
    catalogData: entry.data,
    nameRu: entry.name_ru,
  })
  assert(def, `def ${entry.slug}`)
  const picks = emptyRacePicks()
  if (def.abilityBonusChoices) {
    const mode =
      def.abilityBonusChoices.preset === 'tasha_flexible'
        ? 'plus2_plus1'
        : def.abilityBonusChoices.modes?.[0]?.id ?? 'default'
    picks.abilityBonusModeId = mode
    const keys: AbilityKey[] = ['str', 'dex', 'con']
    picks.abilityBonusKeys = keys.slice(0, mode === 'plus1x3' ? 3 : mode === 'default' ? 1 : 2)
  }
  if (def.languagesChoose > 0) {
    picks.languages = Array.from({ length: def.languagesChoose }, (_, i) => `Язык${i + 1}`)
  }
  if (def.skillChoices) {
    const from =
      def.skillChoices.from === 'any'
        ? ['athletics', 'stealth', 'perception']
        : def.skillChoices.from
    picks.skills = from.slice(0, def.skillChoices.count)
  }
  if (def.toolChoices) picks.tools = def.toolChoices.from.slice(0, def.toolChoices.count)
  if (def.sizeChoices.length > 1) picks.size = def.sizeChoices[0]
  if (def.spellChoices.length) {
    for (const choice of def.spellChoices) {
      const opt = choice.options.find((row) => row.spellSlug === 'ray_of_frost') || choice.options[0]
      if (opt) picks.spellChoiceIds[choice.id] = opt.spellSlug
      if (choice.castingAbilityFixed) picks.spellChoiceAbility[choice.id] = choice.castingAbilityFixed
      else if (choice.castingAbilityChoices.length > 1) {
        picks.spellChoiceAbility[choice.id] = choice.castingAbilityChoices[0] ?? null
      }
    }
  }
  const innateAbilities = innateCastingAbilityChoices(def)
  if (innateAbilities.length > 1) picks.castingAbility = innateAbilities.includes('wis') ? 'wis' : innateAbilities[0] ?? null
  if (def.legacyTraitChoices.length > 0) picks.legacyTraitId = def.legacyTraitChoices[0]?.id ?? null
  return picks
}

function apply(slug: string, hasCasterClass = false) {
  const entry = loadRace(slug)
  const picks = picksFor(entry)
  const applied = applyRaceGrantToDraft({
    draft: draft() as never,
    selected: entry,
    picks,
    characterLevel: 5,
    hasCasterClass,
    requireFeat: false,
  })
  assert(applied, `apply ${slug}`)
  return applied.draft
}

function raceSpells(slug: string, hasCasterClass = false) {
  return apply(slug, hasCasterClass).spells.known.filter(
    (spell) => spell.source_kind === 'race' || spell.id.startsWith('race-spell:'),
  )
}

const drow = raceSpells('drow')
assert(
  drow.map((spell) => spell.name).join('|') === 'Пляшущие огоньки|Огонь фей|Тьма',
  `drow spells ${drow.map((spell) => spell.name).join('|')}`,
)
assert(drow.every((spell) => spell.casting_ability === 'cha'), 'drow casts with Cha')
const drowSheet = apply('drow')
const faerie = drow.find((spell) => spell.name === 'Огонь фей')
assert(faerie, 'faerie fire')
const drowStats = resolveSpellCastStats({
  spell: faerie,
  profiles: [],
  abilityModFor: (ability) => abilityModifier(drowSheet.abilities[ability]),
  proficiencyBonus: 3,
  fallbackAbility: null,
})
assert(drowStats.ability === 'cha', 'drow DC ability')
assert(drowStats.saveDc === 8 + 3 + abilityModifier(drowSheet.abilities.cha), `drow DC ${drowStats.saveDc}`)

const tiefling = raceSpells('tiefling')
assert(tiefling.some((spell) => spell.name === 'Адская месть'), 'tiefling hellish rebuke')
assert(tiefling.some((spell) => spell.name === 'Тьма'), 'tiefling darkness')
const rebuke = tiefling.find((spell) => spell.name === 'Адская месть')
assert(rebuke?.catalog_id === 'hellish_rebuke', 'hellish rebuke slug')
const rebukeRules = withBundledRules(rebuke!)
assert(Boolean(rebukeRules.casting_time), `hellish rebuke time ${rebukeRules.casting_time}`)
assert(rebukeRules.casting_time !== '', 'hellish rebuke parameter line is not blank')

const high = raceSpells('high_elf')
assert(high.length === 1 && high[0]?.name === 'Луч холода', 'high elf ray of frost')
assert(high[0]?.casting_ability === 'int', 'high elf Int')
const highSheet = apply('high_elf')
const highStats = resolveSpellCastStats({
  spell: high[0]!,
  profiles: [],
  abilityModFor: (ability) => abilityModifier(highSheet.abilities[ability]),
  proficiencyBonus: 3,
  fallbackAbility: null,
})
assert(
  highStats.attackBonus === 3 + abilityModifier(highSheet.abilities.int),
  `high elf attack ${highStats.attackBonus}`,
)

const genasi = raceSpells('genasi_fire_eepc')
assert(genasi.every((spell) => spell.casting_ability === 'con'), 'fire genasi Con')
const flame = genasi.find((spell) => spell.catalog_id === 'produce_flame')
assert(flame, 'produce flame slug')
assert(Boolean(withBundledRules(flame!).casting_time), 'produce flame rules')

const yuan = raceSpells('yuan_ti')
const friendship = yuan.find((spell) => spell.catalog_id === 'animal_friendship')
assert(friendship, 'animal friendship')
assert(friendship?.innate_cast_limit === 'unlimited', 'animal friendship unlimited')
assert(!friendship?.grant_cast, 'animal friendship has no long-rest counter')
assert((friendship?.notes ?? '').includes('только змеи'), 'snake-only note')
assert(yuan.some((spell) => spell.name === 'Внушение'), 'suggestion at level 5')
assert(friendship?.casting_ability === 'wis', 'yuan-ti chosen ability')
const yuanSheet = apply('yuan_ti')
const yuanStats = resolveSpellCastStats({
  spell: friendship!,
  profiles: [],
  abilityModFor: (ability) => abilityModifier(yuanSheet.abilities[ability]),
  proficiencyBonus: 3,
  fallbackAbility: null,
})
assert(yuanStats.ability === 'wis', 'yuan-ti DC ability')
assert(yuanStats.saveDc === 8 + 3 + abilityModifier(yuanSheet.abilities.wis), `yuan-ti DC ${yuanStats.saveDc}`)

const mark = raceSpells('mark_of_detection', false)
assert(mark.some((spell) => spell.race_grant === 'innate'), 'mark innate spells')
const listRows = mark.filter((spell) => spell.race_grant === 'spell_list')
assert(listRows.length > 0, 'mark list visible to non-caster')
assert(
  listRows.every((spell) => (spell.notes ?? '').includes('доступно только заклинателям')),
  'mark list note',
)
assert(mark.some((spell) => spell.casting_ability === 'int'), 'mark of detection Int')

console.log('racialSpellsSheet.selfcheck: ok')
