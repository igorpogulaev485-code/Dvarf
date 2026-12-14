/** Run: npx tsx src/shared/dnd/backgroundFeatGrant.selfcheck.ts */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultCampaignRules } from '../../features/lobby/campaignRules.ts'
import {
  backgroundFeatNeedsSetupDialog,
  backgroundFeatPresetEnumIds,
  buildChoicelessBackgroundFeatSetup,
  featsAllowedByCampaignRules,
  grantedFeatSlugsFromCatalog,
} from './backgroundFeatGrant.ts'
import { featGrantDefFromCatalog } from './featGrants.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const here = dirname(fileURLToPath(import.meta.url))
const bgSpec = JSON.parse(
  readFileSync(
    join(here, '../../../../backend/data/backgrounds/phb2014_background_catalog_spec.json'),
    'utf8',
  ),
) as { backgrounds: Array<{ slug: string; data: Record<string, unknown> }> }

const featSpecs = [
  'phb2014_feat_catalog_spec.json',
  'scc2014_feat_catalog_spec.json',
  'bpgg2014_feat_catalog_spec.json',
  'sdq2014_feat_catalog_spec.json',
  'pam2014_feat_catalog_spec.json',
].map(
  (name) =>
    JSON.parse(
      readFileSync(join(here, '../../../../backend/data/feats', name), 'utf8'),
    ) as { feats: Array<{ id: string; slug: string; name_ru: string; name_en: string | null; parent_id?: string | null; source: string | null; data: Record<string, unknown> }> },
)

const feats = featSpecs.flatMap((spec) => spec.feats)
const bg = (slug: string) => {
  const row = bgSpec.backgrounds.find((item) => item.slug === slug)
  assert(row, `background ${slug}`)
  return row
}
const feat = (slug: string) => {
  const row = feats.find((item) => item.slug === slug)
  assert(row, `feat ${slug}`)
  return row
}

const lorehold = grantedFeatSlugsFromCatalog(bg('lorehold-student'))
assert(lorehold.length === 1 && lorehold[0] === 'strixhaven_initiate', 'lorehold slug')
assert(backgroundFeatPresetEnumIds('lorehold-student')?.college === 'lorehold', 'lorehold college preset')
const rune = grantedFeatSlugsFromCatalog(bg('rune-carver'))
assert(rune[0] === 'rune_shaper', 'rune-carver slug')
const rewarded = grantedFeatSlugsFromCatalog(bg('rewarded'))
assert(
  rewarded.join(',') === 'lucky,magic_initiate,skilled',
  'rewarded choice list',
)
const ruined = grantedFeatSlugsFromCatalog(bg('ruined'))
assert(ruined.join(',') === 'alert,skilled,tough', 'ruined choice list')

assert(featsAllowedByCampaignRules(null) === true, 'no campaign allows feats')
assert(featsAllowedByCampaignRules(undefined) === true, 'missing rules allow feats')
const banned = defaultCampaignRules()
banned.edition_2014.feats_instead_of_asi = false
assert(featsAllowedByCampaignRules(banned) === false, 'campaign ban')

const loreholdDef = featGrantDefFromCatalog({
  slug: 'strixhaven_initiate',
  nameRu: feat('strixhaven_initiate').name_ru,
  data: feat('strixhaven_initiate').data,
})
assert(
  backgroundFeatNeedsSetupDialog({ slugs: lorehold, featDef: loreholdDef }),
  'lorehold asks college',
)

const toughDef = featGrantDefFromCatalog({
  slug: 'tough',
  nameRu: feat('tough').name_ru,
  data: feat('tough').data,
})
assert(
  !backgroundFeatNeedsSetupDialog({ slugs: ['tough'], featDef: toughDef }),
  'tough auto',
)
const auto = buildChoicelessBackgroundFeatSetup({
  entry: {
    id: feat('tough').id,
    kind: 'feat',
    slug: 'tough',
    name_ru: feat('tough').name_ru,
    name_en: feat('tough').name_en,
    rules_edition: '2014',
    parent_id: null,
    source: feat('tough').source,
    external_ref: null,
    data: feat('tough').data,
    sort_order: 0,
    is_active: true,
    created_at: '',
    updated_at: '',
  },
})
assert(auto?.applied.hpPerLevel === 2, 'tough package')

assert(
  backgroundFeatNeedsSetupDialog({
    slugs: rewarded,
    featDef: toughDef,
  }),
  'rewarded always dialog',
)

assert(
  grantedFeatSlugsFromCatalog(bg('acolyte')).length === 0,
  'acolyte has no feat',
)

console.log('backgroundFeatGrant.selfcheck ok')
