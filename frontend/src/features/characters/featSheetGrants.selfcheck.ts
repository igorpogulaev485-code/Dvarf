/**
 * Feat grants on the sheet: weapons, languages, plane resistance, choice line, catalog heal.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/featSheetGrants.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CatalogEntry } from '../../shared/api/catalog'
import {
  buildAppliedFeatPackage,
  emptyFeatPicks,
  featChoiceSummaryRu,
  featGrantDefFromCatalog,
  type AppliedFeatGrant,
  type FeatGrantDef,
  type FeatGrantPicks,
} from '../../shared/dnd/featGrants'
import { featResistanceTypes } from '../../shared/dnd/b07FeatCombat'
import {
  applyFeatGrantToDraft,
  recalcFeatGrantsOnOpen,
  refreshFeatCatalogTextOnOpen,
  revokeFeatGrantFromDraft,
  type FeatGrantDraftSlice,
} from './featEffects'
import {
  catalogSheetFeatTextRefreshDue,
  catalogSheetHealDone,
  stampCatalogSheetHeal,
} from './catalogSheetHeal'
import { readSpells } from './spells'

function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message)
}

const here = dirname(fileURLToPath(import.meta.url))
const featsDir = join(here, '../../../../backend/data/feats')
const FEAT_FILES = [
  'phb2014_feat_catalog_spec.json',
  'tce2014_feat_catalog_spec.json',
  'pam2014_feat_catalog_spec.json',
  'scc2014_feat_catalog_spec.json',
  'bpgg2014_feat_catalog_spec.json',
  'xge2014_feat_catalog_spec.json',
]

function loadRow(slug: string): { entry: CatalogEntry; def: FeatGrantDef } {
  for (const file of FEAT_FILES) {
    const spec = JSON.parse(readFileSync(join(featsDir, file), 'utf8')) as {
      feats: Array<{
        id: string
        slug: string
        name_ru: string
        name_en: string
        source: string
        sort_order: number
        data: Record<string, unknown>
      }>
    }
    const row = spec.feats.find((feat) => feat.slug === slug)
    if (!row) continue
    const def = featGrantDefFromCatalog({
      slug: row.slug,
      nameRu: row.name_ru,
      data: row.data,
    })
    assert(def, `def ${slug}`)
    return {
      def,
      entry: {
        id: row.id,
        kind: 'feat',
        slug: row.slug,
        name_ru: row.name_ru,
        name_en: row.name_en,
        rules_edition: '2014',
        parent_id: null,
        source: row.source,
        external_ref: null,
        data: row.data,
        sort_order: row.sort_order,
        is_active: true,
        created_at: '',
        updated_at: '',
      },
    }
  }
  throw new Error(`missing feat ${slug}`)
}

function emptySlice(): FeatGrantDraftSlice {
  return {
    abilities: { str: 15, dex: 14, con: 14, int: 12, wis: 10, cha: 8 },
    saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
    skills: {},
    speed: 30,
    hpMax: 40,
    hpCurrent: 40,
    featGrants: [],
    identity: {
      languages: ['Общий'],
      tools: [],
      armor: { light: false, medium: true, heavy: false, shields: true },
      weapons: { simple: true, martial: true, extras: [] },
    },
    textBlocks: [],
    resources: [],
    spells: readSpells({}),
    totalLevel: 5,
  }
}

function grantOf(slug: string, picks: FeatGrantPicks, nameRu?: string): AppliedFeatGrant {
  const { entry, def } = loadRow(slug)
  return {
    id: `grant-${slug}`,
    featCatalogId: entry.id,
    slug,
    nameRu: nameRu ?? entry.name_ru,
    source: { kind: 'manual' },
    applied: buildAppliedFeatPackage({ def, picks, characterLevel: 5 }),
    picks,
  }
}

const weaponPicks = emptyFeatPicks()
weaponPicks.abilityKeys.ability = 'str'
weaponPicks.weapons = ['Длинный меч', 'Рапира', 'Длинный лук', 'Короткий меч']
const weaponDraft = applyFeatGrantToDraft({
  draft: emptySlice(),
  grant: grantOf('weapon_master', weaponPicks),
})
for (const name of weaponPicks.weapons) {
  assert(weaponDraft.identity.weapons.extras.includes(name), `weapon master ${name}`)
}
const revoked = revokeFeatGrantFromDraft({
  draft: weaponDraft,
  grantId: 'grant-weapon_master',
})
assert(revoked.identity.weapons.extras.length === 0, 'revoke removes feat weapons')
assert(revoked.identity.weapons.martial === true, 'class martial stays')

const brawlerPicks = emptyFeatPicks()
brawlerPicks.abilityKeys.ability = 'con'
const brawler = applyFeatGrantToDraft({
  draft: emptySlice(),
  grant: grantOf('tavern_brawler', brawlerPicks),
})
assert(
  brawler.identity.weapons.extras.includes('Импровизированное оружие'),
  'tavern brawler improvised weapon',
)

const gunner = applyFeatGrantToDraft({
  draft: emptySlice(),
  grant: grantOf('gunner', emptyFeatPicks()),
})
assert(
  gunner.identity.weapons.extras.includes('Огнестрельное оружие'),
  'gunner firearm proficiency',
)

const lingPicks = emptyFeatPicks()
lingPicks.languages = ['Дварфийский', 'Эльфийский', 'Гномий']
const linguist = applyFeatGrantToDraft({
  draft: emptySlice(),
  grant: grantOf('linguist', lingPicks),
})
for (const name of lingPicks.languages) {
  assert(linguist.identity.languages.includes(name), `linguist ${name}`)
}

const scionPicks = emptyFeatPicks()
scionPicks.enumIds.plane = 'law'
scionPicks.enumIds.cast = 'wis'
const scion = applyFeatGrantToDraft({
  draft: emptySlice(),
  grant: grantOf('scion_of_the_outer_planes', scionPicks),
})
const scionResist = featResistanceTypes(scion.featGrants)
assert(
  scionResist.some((row) => row.type === 'force'),
  'law plane force resistance',
)
assert(
  scion.spells.known.some((spell) => spell.catalog_id === 'guidance' || spell.name === 'Указание'),
  'law plane guidance',
)
const scionDef = loadRow('scion_of_the_outer_planes').def
const scionLine = featChoiceSummaryRu(scion.featGrants[0]!, { def: scionDef })
assert(scionLine.includes('Законный'), `scion card ${scionLine}`)

const wanderPicks = emptyFeatPicks()
wanderPicks.enumIds.adapt = 'acid'
const wander = applyFeatGrantToDraft({
  draft: emptySlice(),
  grant: grantOf('planar_wanderer', wanderPicks),
})
assert(
  featResistanceTypes(wander.featGrants).some((row) => row.type === 'acid'),
  'planar wanderer acid',
)

const stylePicks = emptyFeatPicks()
stylePicks.enumIds.style = 'archery'
const styleGrant = grantOf('fighting_initiate', stylePicks)
const styleLine = featChoiceSummaryRu(styleGrant, {
  def: loadRow('fighting_initiate').def,
})
assert(styleLine.includes('Стрельба'), `fighting style ${styleLine}`)

const collegePicks = emptyFeatPicks()
collegePicks.enumIds.college = 'lorehold'
collegePicks.enumIds.cast = 'int'
collegePicks.enumIds.cantrip1 = 'light'
collegePicks.enumIds.cantrip2 = 'sacred_flame'
collegePicks.enumIds.l1_spell = 'bless'
const college = grantOf('strixhaven_initiate', collegePicks)
const collegeLine = featChoiceSummaryRu(college, {
  def: loadRow('strixhaven_initiate').def,
})
assert(collegeLine.includes('Лорхолд'), `college ${collegeLine}`)

const mascot = grantOf('strixhaven_mascot', emptyFeatPicks())
const mascotLine = featChoiceSummaryRu(mascot, {
  ledger: [college, mascot],
  defsBySlug: new Map([
    ['strixhaven_initiate', loadRow('strixhaven_initiate').def],
    ['strixhaven_mascot', loadRow('strixhaven_mascot').def],
  ]),
})
assert(mascotLine.includes('Лорхолд'), `mascot form ${mascotLine}`)

const stale = emptySlice()
const staleGrant = grantOf('weapon_master', weaponPicks, 'Старое имя')
staleGrant.applied = {
  ...staleGrant.applied,
  benefitsRu: 'старый текст',
  summaryRu: 'старое',
  weaponNames: [...weaponPicks.weapons],
}
stale.featGrants = [staleGrant]
stale.identity.weapons.extras = []
const catalog = FEAT_FILES.flatMap((file) => {
  const spec = JSON.parse(readFileSync(join(featsDir, file), 'utf8')) as {
    feats: Array<{ slug: string }>
  }
  return spec.feats.map((feat) => loadRow(feat.slug).entry)
})
const healed = recalcFeatGrantsOnOpen({
  draft: stale,
  catalog,
  characterLevel: 5,
})
assert(healed.featGrants[0]?.nameRu === 'Мастер оружия', 'heal renames feat')
assert(
  (healed.featGrants[0]?.applied.benefitsRu || '').includes('четырьмя'),
  'heal refreshes feat text',
)
assert(
  healed.identity.weapons.extras.includes('Длинный меч'),
  'heal writes missing feat weapons',
)
const healedAgain = recalcFeatGrantsOnOpen({
  draft: healed,
  catalog,
  characterLevel: 5,
})
assert(
  healedAgain.identity.weapons.extras.filter((name) => name === 'Длинный меч').length === 1,
  'second recalc does not duplicate weapons',
)

const prodigy = loadRow('prodigy')
const staleText = emptySlice()
const staleProdigy = grantOf('prodigy', emptyFeatPicks(), 'Старое имя')
staleProdigy.applied = {
  ...staleProdigy.applied,
  benefitsRu: 'старый короткий текст',
  summaryRu: 'старое',
}
staleText.featGrants = [staleProdigy]
staleText.identity.weapons.extras = ['Длинный меч']
staleText.identity.languages = ['Общий', 'Сильван']
const textHealed = refreshFeatCatalogTextOnOpen({
  draft: staleText,
  catalog,
})
assert(textHealed.featGrants[0]?.nameRu === prodigy.entry.name_ru, 'text heal renames feat')
assert(
  textHealed.featGrants[0]?.applied.benefitsRu === prodigy.def.fixedGrants.benefitsRu,
  'text heal writes catalog benefits',
)
assert(
  (textHealed.featGrants[0]?.applied.benefitsRu || '').includes('компетентность'),
  'text heal keeps full prodigy rules',
)
assert(
  textHealed.identity.weapons.extras.join() === 'Длинный меч',
  'text heal leaves manual weapon extras',
)
assert(textHealed.identity.languages.includes('Сильван'), 'text heal leaves manual language')
const textHealedAgain = refreshFeatCatalogTextOnOpen({
  draft: textHealed,
  catalog,
})
assert(textHealedAgain === textHealed, 'second text heal is a no-op')

let migrations = stampCatalogSheetHeal(
  stampCatalogSheetHeal([], 'race'),
  'background',
)
assert(!catalogSheetHealDone(migrations, 'feat'), 'old stamp does not mark feats')
migrations = stampCatalogSheetHeal(migrations, 'feat')
assert(catalogSheetHealDone(migrations, 'race'), 'feat stamp keeps race')
assert(catalogSheetHealDone(migrations, 'feat'), 'feat stamp')
const legacyFeat = [
  { id: 'catalog_sheet_heal', version: 1, race: true, background: true, feat: true },
]
assert(catalogSheetFeatTextRefreshDue(legacyFeat), 'version 1 feat stamp needs text refresh')
assert(!catalogSheetHealDone(legacyFeat, 'feat'), 'version 1 feat stamp is not current')
assert(!catalogSheetHealDone(legacyFeat, 'race'), 'version 1 race stamp heals again')
assert(
  !catalogSheetFeatTextRefreshDue(stampCatalogSheetHeal(legacyFeat, 'feat')),
  'text stamp ends the refresh',
)

console.log('featSheetGrants.selfcheck ok')
