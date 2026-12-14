/** Apply / revoke feat grants on a sheet draft slice. */

import type { SheetResource } from '../../shared/dnd/rest'
import {
  type AbilityKey,
  type AppliedFeatGrant,
  type ArmorProfKey,
  type FeatGrantsPackage,
  type FeatSpell,
  buildAppliedFeatPackage,
  featGrantDefFromCatalog,
  featTraitsSnippet,
  resolveFeatResourceMax,
} from '../../shared/dnd/featGrants'
import type { ArmorProficiency, WeaponProficiency } from './identity'
import type { CatalogEntry } from '../../shared/api/catalog'
import { featResourcePools } from '../../shared/dnd/featActionPools'
import type { TextBlock } from './textBlocks'
import { ritualCasterCastingAbility } from '../../shared/dnd/ritualBooks'
import { isRacialSpellAbility, type RacialSpellAbility } from '../../shared/dnd/spells'
import { bundledSpellBySlug } from './alwaysPreparedSpellEnrichment'
import {
  featSpellId,
  proficiencyBonusForLevel,
  stripFeatSheetSpellsForGrant,
  withInnateGrantCast,
  type SheetSpell,
  type SpellsState,
} from './spells'

const FEAT_LIST_CASTING_ABILITY: Partial<Record<string, RacialSpellAbility>> = {
  bard: 'cha',
  cleric: 'wis',
  druid: 'wis',
  warlock: 'cha',
  wizard: 'int',
  sorcerer: 'cha',
  artificer: 'int',
}

export type FeatGrantDraftSlice = {
  abilities: Record<AbilityKey, number>
  saves: Record<AbilityKey, boolean>
  skills: Record<string, { is_proficient: boolean; is_expertise: boolean }>
  speed: number | null
  hpMax: number | null
  hpCurrent: number | null
  featGrants: AppliedFeatGrant[]
  identity: {
    languages: string[]
    tools: string[]
    armor: ArmorProficiency
    weapons: WeaponProficiency
  }
  textBlocks: TextBlock[]
  resources: SheetResource[]
  spells: SpellsState
  totalLevel: number
}

const FEAT_RESOURCE_PREFIX = 'feat-grant:'
const FEAT_TRAITS_MARK_START = '<!-- dvarf:feat-traits -->'
const FEAT_TRAITS_MARK_END = '<!-- /dvarf:feat-traits -->'

function clampScore(value: number): number {
  return Math.min(20, Math.max(1, value))
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const value of values) {
    const trimmed = value.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
  }
  return out
}

function upsertFeatTraitsBlock(value: string, snippet: string): string {
  const start = value.indexOf(FEAT_TRAITS_MARK_START)
  const end = value.indexOf(FEAT_TRAITS_MARK_END)
  const block = snippet
    ? `${FEAT_TRAITS_MARK_START}\n${snippet}\n${FEAT_TRAITS_MARK_END}`
    : ''
  if (start >= 0 && end > start) {
    const before = value.slice(0, start).trimEnd()
    const after = value.slice(end + FEAT_TRAITS_MARK_END.length).trimStart()
    return [before, block, after].filter(Boolean).join('\n\n')
  }
  if (!block) return value
  return value.trim() ? `${value.trim()}\n\n${block}` : block
}

function resourceId(grantId: string, poolId: string): string {
  return `${FEAT_RESOURCE_PREFIX}${grantId}:${poolId}`
}

function spellAbility(value: unknown): RacialSpellAbility | null {
  return isRacialSpellAbility(value) ? value : null
}

function resolveFeatSpellCastingAbility(
  spell: FeatSpell,
  grant: AppliedFeatGrant,
): RacialSpellAbility | null {
  const direct = spellAbility(spell.castingAbility)
  if (direct) return direct
  const fromCast =
    spellAbility(grant.picks.enumIds.cast) ?? spellAbility(grant.applied.enumPicks.cast)
  if (fromCast) return fromCast
  const fromAbility = spellAbility(grant.picks.abilityKeys.ability)
  if (fromAbility) return fromAbility
  for (const key of Object.values(grant.picks.abilityKeys)) {
    const ability = spellAbility(key)
    if (ability) return ability
  }
  const list = grant.picks.enumIds.list ?? grant.applied.enumPicks.list
  if (list && FEAT_LIST_CASTING_ABILITY[list]) return FEAT_LIST_CASTING_ABILITY[list] ?? null
  return null
}

function featSpellToSheetSpell(
  grant: AppliedFeatGrant,
  spell: FeatSpell,
): SheetSpell {
  const casting = resolveFeatSpellCastingAbility(spell, grant)
  const abilityNote = casting ? `хар-ка: ${casting.toUpperCase()}` : null
  const unlockNote =
    spell.unlockLevel > 1 ? `с ${spell.unlockLevel} ур.` : null
  const grantNote =
    spell.grant === 'spell_list'
      ? 'список черты — готовь как классовое'
      : 'врождённое (черта)'
  const notes = [spell.notesRu, unlockNote, grantNote, abilityNote]
    .filter(Boolean)
    .join(' · ')
  const innate = spell.grant === 'innate'
  const slug = spell.spellSlug?.trim() || null
  const catalog = slug ? bundledSpellBySlug(slug) : null
  return {
    id: featSpellId(grant.id, spell.id),
    name: catalog?.name_ru || spell.nameRu,
    catalog_id: catalog?.slug ?? slug,
    level: spell.level,
    prepared: innate || spell.level <= 0,
    notes,
    casting_time: '',
    range: '',
    attack_or_save: '',
    damage: '',
    concentration: false,
    source_kind: 'feat',
    feat_grant: spell.grant,
    prepare_source_label: grant.nameRu || 'Черта',
    ...(innate ? { prepared_locked: true as const } : {}),
    ...(casting ? { casting_ability: casting } : {}),
  }
}

export function syncFeatSpellsForGrant(input: {
  spells: SpellsState
  grant: AppliedFeatGrant
  characterLevel: number
}): SpellsState {
  const active = (input.grant.applied.spells ?? []).filter(
    (spell) => Math.max(1, Math.floor(input.characterLevel)) >= spell.unlockLevel,
  )
  const previousById = new Map(
    input.spells.known
      .filter((row) => row.id.startsWith(`feat-spell:${input.grant.id}:`))
      .map((row) => [row.id, row]),
  )
  const withoutGrant = stripFeatSheetSpellsForGrant(
    input.spells.known,
    input.grant.id,
  )
  const pb = proficiencyBonusForLevel(input.characterLevel)
  const label = input.grant.nameRu || 'Черта'
  const nextRows = active.map((spell) => {
    let next = featSpellToSheetSpell(input.grant, spell)
    const prev = previousById.get(next.id)
    if (prev && next.feat_grant === 'spell_list' && next.level > 0) {
      next = { ...next, prepared: prev.prepared }
    }
    if (input.grant.slug === 'ritual_caster') {
      const list = input.grant.picks.enumIds.list ?? null
      const ability = ritualCasterCastingAbility(list)
      const { grant_cast: _drop, ...rest } = next
      next = {
        ...rest,
        ritual: true,
        cast_access: 'ritual_only',
        ritual_book: 'feat',
        ritual_book_role: 'starter',
        catalog_id: spell.spellSlug ?? next.catalog_id,
        prepared: true,
        prepared_locked: true,
        ...(list ? { class_slug: list } : {}),
        ...(ability ? { casting_ability: ability } : {}),
        notes: 'Книга ритуалов · только ритуал, без ячейки',
      }
    } else if (prev?.grant_cast) {
      next = { ...next, grant_cast: prev.grant_cast }
    }
    next = withInnateGrantCast(next, { proficiencyBonus: pb, label })
    return next
  })
  return { ...input.spells, known: [...withoutGrant, ...nextRows] }
}

/** Expected feat-spell row ids for unlocked spells on the ledger. */
export function expectedFeatSpellIds(
  grants: readonly AppliedFeatGrant[],
  characterLevel: number,
): string[] {
  const level = Math.max(1, Math.floor(characterLevel))
  const ids: string[] = []
  for (const grant of grants) {
    for (const spell of grant.applied.spells ?? []) {
      if (level < spell.unlockLevel) continue
      ids.push(featSpellId(grant.id, spell.id))
    }
  }
  return ids
}

/**
 * True when ledger lists feat spells that are missing from `known`
 * (create-pipeline used to drop `source_kind: 'feat'` on save).
 */
export function featSpellsMissingFromKnown(input: {
  known: readonly SheetSpell[]
  featGrants: readonly AppliedFeatGrant[]
  characterLevel: number
}): boolean {
  if (!input.featGrants.length) return false
  const have = new Set(input.known.map((row) => row.id))
  return expectedFeatSpellIds(input.featGrants, input.characterLevel).some(
    (id) => !have.has(id),
  )
}

/** True when ledger feat rows are present but still miss catalog slug, Russian name, or casting ability. */
export function featSpellRowsStale(input: {
  known: readonly SheetSpell[]
  featGrants: readonly AppliedFeatGrant[]
  characterLevel: number
}): boolean {
  if (!input.featGrants.length) return false
  if (featSpellsMissingFromKnown(input)) return true
  const rebuilt = ensureFeatSpellsFromLedger({
    spells: {
      casting_ability: null,
      max_prepared: null,
      slots: {},
      pact_slots: null,
      known: [...input.known],
    },
    featGrants: input.featGrants,
    characterLevel: input.characterLevel,
  })
  const byId = new Map(rebuilt.known.map((row) => [row.id, row]))
  for (const row of input.known) {
    if (row.source_kind !== 'feat' && !row.id.startsWith('feat-spell:')) continue
    const next = byId.get(row.id)
    if (!next) return true
    if ((row.catalog_id ?? null) !== (next.catalog_id ?? null)) return true
    if (row.name !== next.name) return true
    if ((row.casting_ability ?? null) !== (next.casting_ability ?? null)) return true
  }
  return false
}

/** Rematerialize all ledger feat spells into the sheet spell list. */
export function ensureFeatSpellsFromLedger(input: {
  spells: SpellsState
  featGrants: readonly AppliedFeatGrant[]
  characterLevel: number
}): SpellsState {
  let spells = input.spells
  for (const grant of input.featGrants) {
    spells = syncFeatSpellsForGrant({
      spells,
      grant,
      characterLevel: input.characterLevel,
    })
  }
  return spells
}

function applyPackage(input: {
  draft: FeatGrantDraftSlice
  grantId: string
  applied: FeatGrantsPackage
  direction: 1 | -1
}): FeatGrantDraftSlice {
  const sign = input.direction
  const abilities = { ...input.draft.abilities }
  for (const [key, amount] of Object.entries(input.applied.abilityBonuses) as Array<
    [AbilityKey, number]
  >) {
    if (!amount) continue
    abilities[key] = clampScore((abilities[key] ?? 10) + sign * amount)
  }

  const skills = { ...input.draft.skills }
  for (const key of input.applied.skills) {
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    if (sign > 0) {
      skills[key] = { ...current, is_proficient: true }
    } else {
      const still = input.draft.featGrants.some(
        (row) => row.id !== input.grantId && row.applied.skills.includes(key),
      )
      if (!still) skills[key] = { ...current, is_proficient: false }
    }
  }
  for (const key of input.applied.expertiseSkills ?? []) {
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    if (sign > 0) {
      skills[key] = { is_proficient: true, is_expertise: true }
    } else {
      const stillExpertise = input.draft.featGrants.some(
        (row) =>
          row.id !== input.grantId &&
          (row.applied.expertiseSkills ?? []).includes(key),
      )
      if (!stillExpertise) {
        skills[key] = { ...current, is_expertise: false }
      }
    }
  }

  let languages = [...input.draft.identity.languages]
  let tools = [...input.draft.identity.tools]
  if (sign > 0) {
    languages = uniqueStrings([...languages, ...input.applied.languages])
    tools = uniqueStrings([...tools, ...input.applied.tools])
  } else {
    const otherLang = new Set(
      input.draft.featGrants
        .filter((row) => row.id !== input.grantId)
        .flatMap((row) => row.applied.languages.map((name) => name.toLowerCase())),
    )
    const otherTools = new Set(
      input.draft.featGrants
        .filter((row) => row.id !== input.grantId)
        .flatMap((row) => row.applied.tools.map((name) => name.toLowerCase())),
    )
    languages = languages.filter(
      (name) =>
        !input.applied.languages.some((item) => item.toLowerCase() === name.toLowerCase()) ||
        otherLang.has(name.toLowerCase()),
    )
    tools = tools.filter(
      (name) =>
        !input.applied.tools.some((item) => item.toLowerCase() === name.toLowerCase()) ||
        otherTools.has(name.toLowerCase()),
    )
  }

  let weaponExtras = [...(input.draft.identity.weapons.extras ?? [])]
  if (sign > 0) {
    weaponExtras = uniqueStrings([...weaponExtras, ...input.applied.weaponNames])
  } else {
    const otherWeapons = new Set(
      input.draft.featGrants
        .filter((row) => row.id !== input.grantId)
        .flatMap((row) => row.applied.weaponNames.map((name) => name.toLowerCase())),
    )
    weaponExtras = weaponExtras.filter(
      (name) =>
        !input.applied.weaponNames.some((item) => item.toLowerCase() === name.toLowerCase()) ||
        otherWeapons.has(name.toLowerCase()),
    )
  }

  const armor: ArmorProficiency = { ...input.draft.identity.armor }
  for (const key of input.applied.armorProficiencies as ArmorProfKey[]) {
    if (sign > 0) armor[key] = true
    else {
      const still = input.draft.featGrants.some(
        (row) =>
          row.id !== input.grantId && row.applied.armorProficiencies.includes(key),
      )
      if (!still) armor[key] = false
    }
  }

  const saves = { ...input.draft.saves }
  for (const key of input.applied.savingThrows) {
    if (sign > 0) saves[key] = true
    else {
      const still = input.draft.featGrants.some(
        (row) =>
          row.id !== input.grantId && row.applied.savingThrows.includes(key),
      )
      if (!still) saves[key] = false
    }
  }

  let speed = input.draft.speed
  if (input.applied.speedBonus) {
    if (speed == null && sign > 0) speed = 30 + input.applied.speedBonus
    else if (speed != null) speed = Math.max(0, speed + sign * input.applied.speedBonus)
  }

  let hpMax = input.draft.hpMax
  let hpCurrent = input.draft.hpCurrent
  if (input.applied.hpPerLevel && input.draft.totalLevel > 0) {
    const delta = sign * input.applied.hpPerLevel * input.draft.totalLevel
    if (hpMax != null) {
      hpMax = Math.max(1, hpMax + delta)
      if (hpCurrent != null) {
        hpCurrent = Math.max(0, hpCurrent + delta)
      }
    }
  }

  let resources = [...input.draft.resources]
  const grantForPools = input.draft.featGrants.find((row) => row.id === input.grantId)
  const pools = grantForPools
    ? featResourcePools(grantForPools)
    : input.applied.resource
      ? [input.applied.resource]
      : []
  for (const pool of pools) {
    const poolId = pool.pool_id
    const isAdept = poolId === 'superiority_die_adept'
    const classSuperiority = resources.find((row) =>
      /:superiority_dice:/.test(row.id),
    )
    // O-05 Martial Adept: if class superiority dice exist — +1 to that pool
    // (same die); otherwise grant the feat d6 pool.
    if (isAdept && classSuperiority) {
      if (sign > 0) {
        resources = resources.map((row) =>
          row.id === classSuperiority.id
            ? { ...row, max: row.max + 1 }
            : row,
        )
      } else {
        resources = resources.map((row) =>
          row.id === classSuperiority.id
            ? {
                ...row,
                max: Math.max(1, row.max - 1),
                used: Math.min(row.used, Math.max(1, row.max - 1)),
              }
            : row,
        )
      }
      continue
    }
    const id = resourceId(input.grantId, poolId)
    if (sign > 0) {
      if (!resources.some((row) => row.id === id)) {
        const max = resolveFeatResourceMax(pool, input.draft.totalLevel)
        resources.push({
          id,
          name: pool.pool_name_ru,
          max,
          used: 0,
          reset: pool.recovery === 'short_rest' ? 'short' : 'long',
        })
      }
    } else {
      resources = resources.filter((row) => row.id !== id)
    }
  }

  return {
    ...input.draft,
    abilities,
    saves,
    skills,
    speed,
    hpMax,
    hpCurrent,
    resources,
    identity: {
      ...input.draft.identity,
      languages,
      tools,
      armor,
      weapons: {
        ...input.draft.identity.weapons,
        extras: weaponExtras,
      },
    },
  }
}

export function syncFeatTraitsText(
  draft: FeatGrantDraftSlice,
): FeatGrantDraftSlice {
  const snippet = featTraitsSnippet(draft.featGrants)
  const textBlocks = draft.textBlocks.map((block) => {
    // Prefer dedicated «Черты» block; fall back to traits if missing.
    if (block.key !== 'feats' && block.key !== 'traits') return block
    if (block.key === 'traits' && draft.textBlocks.some((row) => row.key === 'feats')) {
      return block
    }
    return { ...block, value: upsertFeatTraitsBlock(block.value, snippet) }
  })
  return { ...draft, textBlocks }
}

export function applyFeatGrantToDraft(input: {
  draft: FeatGrantDraftSlice
  grant: AppliedFeatGrant
}): FeatGrantDraftSlice {
  const withGrant: FeatGrantDraftSlice = {
    ...input.draft,
    featGrants: [...input.draft.featGrants, input.grant],
  }
  const applied = applyPackage({
    draft: withGrant,
    grantId: input.grant.id,
    applied: input.grant.applied,
    direction: 1,
  })
  const withSpells = {
    ...applied,
    spells: syncFeatSpellsForGrant({
      spells: applied.spells,
      grant: input.grant,
      characterLevel: applied.totalLevel,
    }),
    featGrants: withGrant.featGrants,
  }
  return syncFeatTraitsText(ensureFeatActionResources(withSpells))
}

export function revokeFeatGrantFromDraft(input: {
  draft: FeatGrantDraftSlice
  grantId: string
}): FeatGrantDraftSlice {
  const grant = input.draft.featGrants.find((row) => row.id === input.grantId)
  if (!grant) return input.draft
  const withoutLedger: FeatGrantDraftSlice = {
    ...input.draft,
    featGrants: input.draft.featGrants.filter((row) => row.id !== input.grantId),
  }
  const revoked = applyPackage({
    draft: withoutLedger,
    grantId: grant.id,
    applied: grant.applied,
    direction: -1,
  })
  return syncFeatTraitsText({
    ...revoked,
    spells: {
      ...revoked.spells,
      known: stripFeatSheetSpellsForGrant(revoked.spells.known, grant.id),
    },
    featGrants: withoutLedger.featGrants,
  })
}

export function revokeFeatGrantsForRace(input: {
  draft: FeatGrantDraftSlice
  raceCatalogId: string
}): FeatGrantDraftSlice {
  const ids = input.draft.featGrants
    .filter(
      (row) =>
        row.source.kind === 'race' && row.source.raceCatalogId === input.raceCatalogId,
    )
    .map((row) => row.id)
  let next = input.draft
  for (const id of ids) {
    next = revokeFeatGrantFromDraft({ draft: next, grantId: id })
  }
  return next
}

export function revokeFeatGrantsForAsi(input: {
  draft: FeatGrantDraftSlice
  classEntryId: string
  featureId: string
}): FeatGrantDraftSlice {
  const ids = input.draft.featGrants
    .filter(
      (row) =>
        row.source.kind === 'asi' &&
        row.source.classEntryId === input.classEntryId &&
        row.source.featureId === input.featureId,
    )
    .map((row) => row.id)
  let next = input.draft
  for (const id of ids) {
    next = revokeFeatGrantFromDraft({ draft: next, grantId: id })
  }
  return next
}

export function revokeFeatGrantsForBackground(input: {
  draft: FeatGrantDraftSlice
  backgroundSlug?: string | null
}): FeatGrantDraftSlice {
  const ids = input.draft.featGrants
    .filter((row) => {
      if (row.source.kind !== 'background') return false
      if (!input.backgroundSlug) return true
      return row.source.backgroundSlug === input.backgroundSlug
    })
    .map((row) => row.id)
  let next = input.draft
  for (const id of ids) {
    next = revokeFeatGrantFromDraft({ draft: next, grantId: id })
  }
  return next
}

function nameKey(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Rewrite stored feat name and rules text from the catalog.
 * Proficiencies, resources, spells, and gold stay as the sheet already has them.
 */
export function refreshFeatCatalogTextOnOpen(input: {
  draft: FeatGrantDraftSlice
  catalog: readonly CatalogEntry[]
}): FeatGrantDraftSlice {
  if (!input.draft.featGrants.length) return input.draft
  const byId = new Map(input.catalog.map((row) => [row.id, row]))
  const bySlug = new Map(input.catalog.map((row) => [row.slug, row]))
  let changed = false
  const nextGrants = input.draft.featGrants.map((grant) => {
    const entry = byId.get(grant.featCatalogId) ?? bySlug.get(grant.slug)
    if (!entry) return grant
    const def = featGrantDefFromCatalog({
      slug: entry.slug,
      nameRu: entry.name_ru,
      data: entry.data,
    })
    if (!def) return grant
    const nameRu = entry.name_ru
    const benefitsRu = def.fixedGrants.benefitsRu
    const summaryRu = def.fixedGrants.summaryRu
    if (
      grant.nameRu === nameRu &&
      grant.applied.benefitsRu === benefitsRu &&
      grant.applied.summaryRu === summaryRu
    ) {
      return grant
    }
    changed = true
    return {
      ...grant,
      nameRu,
      applied: {
        ...grant.applied,
        benefitsRu,
        summaryRu,
      },
    }
  })
  if (!changed) return input.draft
  return syncFeatTraitsText({ ...input.draft, featGrants: nextGrants })
}

/**
 * Refresh feat journal name and text from the catalog.
 * Adds a proficiency the stored package never put on the sheet.
 * A name the player removed after it was already granted stays off.
 */
export function recalcFeatGrantsOnOpen(input: {
  draft: FeatGrantDraftSlice
  catalog: readonly CatalogEntry[]
  characterLevel: number
}): FeatGrantDraftSlice {
  if (!input.draft.featGrants.length) return input.draft
  const byId = new Map(input.catalog.map((row) => [row.id, row]))
  const bySlug = new Map(input.catalog.map((row) => [row.slug, row]))
  let languages = [...input.draft.identity.languages]
  let tools = [...input.draft.identity.tools]
  let extras = [...(input.draft.identity.weapons.extras ?? [])]
  const armor: ArmorProficiency = { ...input.draft.identity.armor }
  const skills = { ...input.draft.skills }
  const nextGrants: AppliedFeatGrant[] = []
  let changed = false

  for (const grant of input.draft.featGrants) {
    const entry = byId.get(grant.featCatalogId) ?? bySlug.get(grant.slug)
    if (!entry) {
      nextGrants.push(grant)
      continue
    }
    const def = featGrantDefFromCatalog({
      slug: entry.slug,
      nameRu: entry.name_ru,
      data: entry.data,
    })
    if (!def) {
      nextGrants.push(grant)
      continue
    }
    const applied = buildAppliedFeatPackage({
      def,
      picks: grant.picks,
      characterLevel: input.characterLevel,
    })
    const nextGrant: AppliedFeatGrant = {
      ...grant,
      featCatalogId: entry.id,
      slug: entry.slug,
      nameRu: entry.name_ru,
      applied,
    }
    if (
      nextGrant.nameRu !== grant.nameRu ||
      applied.benefitsRu !== grant.applied.benefitsRu ||
      applied.summaryRu !== grant.applied.summaryRu ||
      applied.weaponNames.join('\n') !== grant.applied.weaponNames.join('\n') ||
      applied.flags.join('\n') !== grant.applied.flags.join('\n')
    ) {
      changed = true
    }

    const liveLang = new Set(languages.map(nameKey))
    const oldLang = new Set(grant.applied.languages.map(nameKey))
    for (const name of applied.languages) {
      const key = nameKey(name)
      if (liveLang.has(key)) continue
      // Already granted languages stay off if the player removed them.
      if (oldLang.has(key)) continue
      languages.push(name)
      liveLang.add(key)
      changed = true
    }
    const liveTools = new Set(tools.map(nameKey))
    const oldTools = new Set(grant.applied.tools.map(nameKey))
    for (const name of applied.tools) {
      const key = nameKey(name)
      if (liveTools.has(key)) continue
      if (oldTools.has(key)) continue
      tools.push(name)
      liveTools.add(key)
      changed = true
    }
    const liveWeapons = new Set(extras.map(nameKey))
    for (const name of applied.weaponNames) {
      const key = nameKey(name)
      if (liveWeapons.has(key)) continue
      // Weapon names sat on the ledger and never reached the sheet.
      // This pass runs once, so a later removal by the player stays removed.
      extras.push(name)
      liveWeapons.add(key)
      changed = true
    }
    const oldArmor = new Set(grant.applied.armorProficiencies)
    for (const key of applied.armorProficiencies) {
      if (armor[key] || oldArmor.has(key)) continue
      armor[key] = true
      changed = true
    }
    const oldSkills = new Set(grant.applied.skills.map(nameKey))
    for (const key of applied.skills) {
      if (oldSkills.has(nameKey(key))) continue
      const current = skills[key] ?? { is_proficient: false, is_expertise: false }
      if (!current.is_proficient) {
        skills[key] = { ...current, is_proficient: true }
        changed = true
      }
    }
    nextGrants.push(nextGrant)
  }

  if (!changed && nextGrants.every((row, index) => row === input.draft.featGrants[index])) {
    return input.draft
  }

  const nextDraft: FeatGrantDraftSlice = {
    ...input.draft,
    featGrants: nextGrants,
    skills,
    identity: {
      ...input.draft.identity,
      languages: uniqueStrings(languages),
      tools: uniqueStrings(tools),
      armor,
      weapons: {
        ...input.draft.identity.weapons,
        extras: uniqueStrings(extras),
      },
    },
  }
  const withSpells = {
    ...nextDraft,
    spells: ensureFeatSpellsFromLedger({
      spells: nextDraft.spells,
      featGrants: nextDraft.featGrants,
      characterLevel: input.characterLevel,
    }),
  }
  return syncFeatTraitsText(withSpells)
}

/** Add missing feat action pools for grants already on the sheet. */
export function ensureFeatActionResources(
  draft: FeatGrantDraftSlice,
): FeatGrantDraftSlice {
  let resources = [...draft.resources]
  let changed = false
  for (const grant of draft.featGrants) {
    for (const pool of featResourcePools(grant)) {
      const id = resourceId(grant.id, pool.pool_id)
      if (resources.some((row) => row.id === id)) continue
      const max = resolveFeatResourceMax(pool, draft.totalLevel)
      resources.push({
        id,
        name: pool.pool_name_ru,
        max,
        used: 0,
        reset: pool.recovery === 'short_rest' ? 'short' : 'long',
      })
      changed = true
    }
  }
  return changed ? { ...draft, resources } : draft
}

/** Rescale PB-based feat pools after level-up / level-down. */
export function syncFeatProficiencyResources(
  draft: FeatGrantDraftSlice,
): FeatGrantDraftSlice {
  let resources = [...draft.resources]
  let changed = false
  for (const grant of draft.featGrants) {
    for (const resource of featResourcePools(grant)) {
      if (!resource.usesProficiencyBonus) continue
      const id = resourceId(grant.id, resource.pool_id)
      const max = resolveFeatResourceMax(resource, draft.totalLevel)
      resources = resources.map((row) => {
        if (row.id !== id || row.max === max) return row
        changed = true
        return {
          ...row,
          max,
          used: Math.min(row.used, max),
        }
      })
    }
  }
  return changed ? { ...draft, resources } : draft
}
