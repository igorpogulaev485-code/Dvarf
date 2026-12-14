/**
 * Feat spell rows: catalog slug, Russian name, casting ability, DC, race-caster feats.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/featSpellsSheet.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  applyFeatGrantToDraft,
  ensureFeatSpellsFromLedger,
  featSpellRowsStale,
  type FeatGrantDraftSlice,
} from './featEffects.ts'
import { withBundledRules } from './alwaysPreparedSpellEnrichment.ts'
import { readSpells } from './spells.ts'
import { resolveSpellCastStats } from '../../shared/dnd/castProfiles.ts'
import { abilityModifier } from './sheetTypes.ts'
import {
  buildAppliedFeatPackage,
  emptyFeatPicks,
  featGrantDefFromCatalog,
  featPrerequisitesUnmet,
  type AppliedFeatGrant,
  type FeatGrantDef,
} from '../../shared/dnd/featGrants.ts'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

const here = dirname(fileURLToPath(import.meta.url))
const featsDir = join(here, '../../../../backend/data/feats')

function loadFeat(slug: string): FeatGrantDef {
  for (const file of [
    'phb2014_feat_catalog_spec.json',
    'xge2014_feat_catalog_spec.json',
    'tce2014_feat_catalog_spec.json',
    'erlw2014_feat_catalog_spec.json',
    'bmt2014_feat_catalog_spec.json',
    'bpgg2014_feat_catalog_spec.json',
  ]) {
    const spec = JSON.parse(readFileSync(join(featsDir, file), 'utf8')) as {
      feats: Array<{ slug: string; name_ru: string; data: Record<string, unknown> }>
    }
    const row = spec.feats.find((feat) => feat.slug === slug)
    if (!row) continue
    const def = featGrantDefFromCatalog({
      slug: row.slug,
      nameRu: row.name_ru,
      data: row.data,
    })
    assert(def, `def ${slug}`)
    return def
  }
  throw new Error(`missing feat ${slug}`)
}

function emptySlice(): FeatGrantDraftSlice {
  return {
    abilities: { str: 15, dex: 14, con: 16, int: 12, wis: 10, cha: 8 },
    saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
    skills: {},
    speed: 30,
    hpMax: 40,
    hpCurrent: 40,
    featGrants: [],
    identity: {
      languages: [],
      tools: [],
      armor: { light: false, medium: false, heavy: false, shields: false },
      weapons: { simple: false, martial: false, extras: [] },
    },
    textBlocks: [],
    resources: [],
    spells: readSpells({}),
    totalLevel: 5,
  }
}

function grantFor(slug: string, picks = emptyFeatPicks()): AppliedFeatGrant {
  const def = loadFeat(slug)
  const applied = buildAppliedFeatPackage({ def, picks, characterLevel: 5 })
  return {
    id: `grant-${slug}`,
    featCatalogId: slug,
    slug,
    nameRu: slug,
    source: { kind: 'manual' },
    applied,
    picks,
  }
}

function featRows(slug: string, picks = emptyFeatPicks()) {
  const grant = grantFor(slug, picks)
  const draft = applyFeatGrantToDraft({ draft: emptySlice(), grant })
  return {
    draft,
    rows: draft.spells.known.filter(
      (spell) => spell.source_kind === 'feat' || spell.id.startsWith('feat-spell:'),
    ),
  }
}

const woodPicks = emptyFeatPicks()
woodPicks.enumIds.bonus_spell = 'druidcraft'
const wood = featRows('wood_elf_magic', woodPicks)
const longstrider = wood.rows.find((spell) => spell.catalog_id === 'longstrider')
assert(longstrider, 'wood elf longstrider slug')
assert(longstrider?.name === 'Скороход', `wood elf name ${longstrider?.name}`)
assert(longstrider?.casting_ability === 'wis', 'wood elf wis')
const longRules = withBundledRules(longstrider!)
assert(Boolean(longRules.casting_time), `longstrider time ${longRules.casting_time}`)
assert(Boolean(longRules.range), `longstrider range ${longRules.range}`)
const woodStats = resolveSpellCastStats({
  spell: longstrider!,
  profiles: [],
  abilityModFor: (ability) => abilityModifier(wood.draft.abilities[ability]),
  proficiencyBonus: 3,
  fallbackAbility: null,
})
assert(woodStats.ability === 'wis', 'wood elf DC ability')
assert(
  woodStats.saveDc === 8 + 3 + abilityModifier(wood.draft.abilities.wis),
  `wood elf DC ${woodStats.saveDc}`,
)

const gnome = featRows('svirfneblin_magic')
assert(gnome.rows.length === 4, `svirfneblin count ${gnome.rows.length}`)
assert(
  gnome.rows.every((spell) => spell.casting_ability === 'int' && Boolean(spell.catalog_id)),
  'svirfneblin int and slug',
)
assert(
  gnome.rows.every((spell) => Boolean(withBundledRules(spell).casting_time)),
  'svirfneblin rules from catalog',
)
assert(
  gnome.rows.some((spell) => spell.name === 'Необнаружимость'),
  'svirfneblin catalog name',
)

const artificerPicks = emptyFeatPicks()
artificerPicks.enumIds.cantrip = 'guidance'
artificerPicks.enumIds.l1_spell = 'cure_wounds'
artificerPicks.tools = ['Инструменты кузнеца']
const artificer = featRows('artificer_initiate', artificerPicks)
assert(artificer.rows.length >= 2, 'artificer spells')
assert(
  artificer.rows.every((spell) => spell.casting_ability === 'int'),
  'artificer int',
)
assert(
  artificer.rows.every((spell) => Boolean(spell.catalog_id)),
  'artificer slug',
)

const markPicks = emptyFeatPicks()
markPicks.enumIds.cast = 'wis'
markPicks.enumIds.cantrip = 'fire_bolt'
markPicks.enumIds.l1_spell = 'shield'
const mark = featRows('aberrant_dragonmark', markPicks)
assert(
  mark.rows.every((spell) => spell.casting_ability === 'wis'),
  'aberrant chosen ability',
)

const conGrant = grantFor('aberrant_dragonmark', markPicks)
conGrant.applied.spells = conGrant.applied.spells.map((spell) => ({
  ...spell,
  castingAbility: 'con',
}))
const conDraft = applyFeatGrantToDraft({ draft: emptySlice(), grant: conGrant })
const conRow = conDraft.spells.known.find((spell) => spell.catalog_id === 'shield')
assert(conRow?.casting_ability === 'con', 'constitution survives sheet row')
const roundtrip = readSpells({ spells: conDraft.spells })
const saved = roundtrip.known.find((spell) => spell.catalog_id === 'shield')
assert(saved?.casting_ability === 'con', 'constitution survives readSpells')
const conStats = resolveSpellCastStats({
  spell: conRow!,
  profiles: [],
  abilityModFor: (ability) => abilityModifier(conDraft.abilities[ability]),
  proficiencyBonus: 3,
  fallbackAbility: null,
})
assert(conStats.ability === 'con', 'constitution DC ability')
assert(
  conStats.saveDc === 8 + 3 + abilityModifier(conDraft.abilities.con),
  `constitution DC ${conStats.saveDc}`,
)

const staleKnown = wood.rows.map((spell) => ({
  ...spell,
  name: spell.catalog_id === 'longstrider' ? 'Длинный шаг' : spell.name,
  catalog_id: null,
  casting_ability: undefined,
}))
assert(
  featSpellRowsStale({
    known: staleKnown,
    featGrants: wood.draft.featGrants,
    characterLevel: 5,
  }),
  'old feat rows are stale',
)
const healed = ensureFeatSpellsFromLedger({
  spells: { ...wood.draft.spells, known: staleKnown },
  featGrants: wood.draft.featGrants,
  characterLevel: 5,
})
const healedLong = healed.known.find((spell) => spell.catalog_id === 'longstrider')
assert(healedLong?.name === 'Скороход', 'open rebuilds catalog name')
assert(healedLong?.casting_ability === 'wis', 'open rebuilds ability')

const abilities = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }
const armor = { light: false, medium: false, heavy: false, shields: false }
const elemental = loadFeat('elemental_adept')
assert(
  featPrerequisitesUnmet(elemental, {
    abilities,
    armor,
    hasSpellcasting: false,
    hasAnySpellcasting: true,
  }) == null,
  'tiefling fighter sees elemental adept',
)
assert(
  featPrerequisitesUnmet(elemental, {
    abilities,
    armor,
    hasSpellcasting: false,
    hasAnySpellcasting: false,
  }) != null,
  'human fighter without magic does not',
)
for (const slug of ['eldritch_adept', 'metamagic_adept', 'cartomancer', 'rune_shaper']) {
  const def = loadFeat(slug)
  assert(
    featPrerequisitesUnmet(def, {
      abilities,
      armor,
      hasSpellcasting: false,
      hasAnySpellcasting: true,
      characterLevel: 5,
    }) != null,
    `${slug} still needs class magic`,
  )
}

console.log('featSpellsSheet.selfcheck: ok')
