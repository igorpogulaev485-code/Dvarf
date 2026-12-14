/** Apply / revoke background grants on the digital sheet draft. */

import type { CatalogEntry } from '../../shared/api/catalog'
import {
  buildBackgroundFeatureText,
  emptyBackgroundPicks,
  formatBackgroundGrantSummary,
  formatChoiceTableSummary,
  mergeBackgroundLanguages,
  CUSTOM_BACKGROUND_SLUG,
  picksFromAppliedGrant,
  readAppliedBackgroundGrant,
  resolveBackgroundGrantDef,
  equipmentOrChoicesForPicks,
  equipmentOrGrantForPick,
  upsertBackgroundFeatureBlock,
  upsertMarkedTextBlock,
  validateBackgroundGrantPicks,
  type AppliedBackgroundGrant,
  type BackgroundGrantDef,
  type BackgroundGrantPicks,
} from '../../shared/dnd/backgroundGrants'
import { startingGearWeightLb } from '../../shared/dnd/startingGearWeights'
import { findWeaponPreset } from '../../shared/dnd/weaponPresets'
import type { ArmorProficiency, IdentityExtras, WeaponProficiency } from './identity'
import {
  createInventoryItem,
  equipInventoryItem,
  type InventoryState,
} from './inventory'
import {
  blockPlainText,
  withBlockPlainText,
  type TextBlock,
} from './textBlocks'
import { type WeaponAttack } from './AttacksPanel'
import { resolveWeaponGrip } from './heldEquip'
import { canWearArmor, isWeaponProficient } from './equipmentProficiency'
import { classifySpellTooling, inferFocusKind } from './spellFocus'
import {
  backgroundEquipmentAttackIdAt,
  buildStartingWeaponAttacks,
  filterAttackIdsAfterMerge,
  mergeStartingWeaponAttacksByIdentity,
} from './startingGearAttacks'
import {
  bindableChosenTools,
  equipmentOrPickAddsToolProficiency,
  inventoryNamesFromChoiceTables,
  isStoryKnifeName,
  packItemCoveredByEquipmentOr,
  resolveBoundGearNames,
} from './backgroundGearBind'
const FEATURE_START = '<!-- dvarf-background-feature -->'

export type SkillState = Record<string, { is_proficient: boolean; is_expertise: boolean }>

export type BackgroundGrantDraftSlice = {
  identity: IdentityExtras
  skills: SkillState
  inventory: InventoryState
  textBlocks: TextBlock[]
  weapons: WeaponAttack[]
  backgroundGrant: AppliedBackgroundGrant | null
  /** Skills still covered by class/subclass/race — do not strip on revoke. */
  protectedSkills: Set<string>
  protectedTools: Set<string>
  protectedLanguages: Set<string>
  protectedWeaponExtras: Set<string>
}

function uniqueStrings(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const normalized = item.trim()
    if (!normalized) continue
    const key = normalized.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(normalized)
  }
  return out
}

function addGearItem(input: {
  inventory: InventoryState
  weapons: WeaponAttack[]
  name: string
  qty?: number
  armor_kind?: 'none' | 'light' | 'medium' | 'heavy' | 'shield'
  base_ac?: number | null
  weight_lb?: number | null
  notes?: string
  backgroundSlug: string
  armorProficiency: ArmorProficiency
  weaponProficiency: WeaponProficiency
}): {
  inventory: InventoryState
  weapons: WeaponAttack[]
  itemId: string
  attackId: string | null
  attackIds: string[]
} {
  const created = createInventoryItem()
  created.name = input.name
  created.qty = Math.max(1, Math.floor(input.qty ?? 1))
  created.armor_kind = (input.armor_kind ?? 'none') as typeof created.armor_kind
  created.base_ac = input.base_ac ?? null
  created.weight_lb = input.weight_lb ?? startingGearWeightLb(input.name)
  created.notes = input.notes ?? 'Снаряжение предыстории'
  if (
    created.armor_kind === 'none' &&
    !isStoryKnifeName(created.name) &&
    findWeaponPreset(created.name)
  ) {
    created.weapon_grip = resolveWeaponGrip({ name: created.name })
  }
  created.spell_tooling = classifySpellTooling({ name: created.name })
  if (created.spell_tooling === 'focus') {
    created.focus_kind = inferFocusKind({ name: created.name }) ?? 'any'
  }

  let inventory: InventoryState = {
    ...input.inventory,
    items: [...input.inventory.items, created],
  }

  if (
    (created.armor_kind === 'light' ||
      created.armor_kind === 'medium' ||
      created.armor_kind === 'heavy' ||
      created.armor_kind === 'shield') &&
    canWearArmor(created.armor_kind, input.armorProficiency)
  ) {
    inventory = {
      ...inventory,
      items: equipInventoryItem(inventory.items, created.id, true),
    }
  }

  let weapons = [...input.weapons]
  const built = isStoryKnifeName(input.name)
    ? { attacks: [] as WeaponAttack[], attackIds: [] as string[] }
    : buildStartingWeaponAttacks({
        name: input.name,
        qty: created.qty,
        makeId: (index, cardCount) =>
          backgroundEquipmentAttackIdAt(input.backgroundSlug, created.id, index, cardCount),
        inventoryItemId: created.id,
        held: false,
      })
  const withProf = built.attacks.map((attack) => ({
    ...attack,
    is_proficient: isWeaponProficient({
      name: attack.name,
      weapons: input.weaponProficiency,
    }),
  }))
  weapons.push(...withProf)
  const attackId = built.attackIds[0] ?? null

  return {
    inventory,
    weapons,
    itemId: created.id,
    attackId,
    attackIds: built.attackIds,
  }
}

/** Gear OR picks are items. A trident or net from the gladiator pack is not a weapon proficiency. */
function weaponExtrasFromPicks(
  _def: BackgroundGrantDef,
  _picks: BackgroundGrantPicks,
): string[] {
  return []
}

export function revokeBackgroundGrant(
  draft: BackgroundGrantDraftSlice,
): BackgroundGrantDraftSlice {
  const previous = draft.backgroundGrant
  if (!previous) return draft

  const skills = { ...draft.skills }
  for (const key of previous.skills) {
    if (draft.protectedSkills.has(key)) continue
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: false }
  }

  const tools = draft.identity.tools.filter((name) => {
    const key = name.trim().toLowerCase()
    const wasFromBg = previous.tools.some((item) => item.toLowerCase() === key)
    if (!wasFromBg) return true
    return draft.protectedTools.has(key)
  })

  const languages = mergeBackgroundLanguages({
    current: draft.identity.languages,
    previousApplied: previous.languages.filter(
      (lang) => !draft.protectedLanguages.has(lang.toLowerCase()),
    ),
    next: [],
  })

  const weaponExtras = (draft.identity.weapons.extras ?? []).filter((name) => {
    const key = name.trim().toLowerCase()
    const wasFromBg = (previous.weaponExtras ?? []).some(
      (item) => item.toLowerCase() === key,
    )
    if (!wasFromBg) return true
    return draft.protectedWeaponExtras.has(key)
  })

  const removeIds = new Set(previous.equipmentItemIds)
  const removeAttackIds = new Set(previous.equipmentAttackIds ?? [])
  const inventory: InventoryState = {
    coins: { ...draft.inventory.coins },
    items: draft.inventory.items.filter((item) => !removeIds.has(item.id)),
    notes: draft.inventory.notes ?? '',
  }
  if (previous.equipmentCoinsGp > 0) {
    inventory.coins.gp = Math.max(0, inventory.coins.gp - previous.equipmentCoinsGp)
  }
  if ((previous.equipmentCoinsSp ?? 0) > 0) {
    inventory.coins.sp = Math.max(0, inventory.coins.sp - previous.equipmentCoinsSp)
  }
  if ((previous.equipmentCoinsPp ?? 0) > 0) {
    inventory.coins.pp = Math.max(0, inventory.coins.pp - previous.equipmentCoinsPp)
  }

  const textBlocks = draft.textBlocks.map((block) => {
    if (block.key === 'traits') {
      return withBlockPlainText(
        block,
        upsertBackgroundFeatureBlock(blockPlainText(block), ''),
      )
    }
    if (block.key === 'personality') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'personality', ''),
      )
    }
    if (block.key === 'ideals') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'ideals', ''),
      )
    }
    if (block.key === 'bonds') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'bonds', ''),
      )
    }
    if (block.key === 'flaws') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'flaws', ''),
      )
    }
    if (block.key === 'background') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'backgroundStory', ''),
      )
    }
    return block
  })

  return {
    ...draft,
    backgroundGrant: null,
    skills,
    inventory,
    textBlocks,
    weapons: draft.weapons.filter((row) => !removeAttackIds.has(row.id)),
    identity: {
      ...draft.identity,
      tools,
      languages,
      weapons: {
        ...draft.identity.weapons,
        extras: weaponExtras,
      },
    },
  }
}

export function applyBackgroundGrantToDraft(input: {
  draft: BackgroundGrantDraftSlice
  selected: CatalogEntry
  picks?: BackgroundGrantPicks
  def?: BackgroundGrantDef | null
  /** Keep current coins and the gold already recorded on the grant. */
  preserveCoins?: boolean
}): { draft: BackgroundGrantDraftSlice; summary: string } | null {
  const def =
    input.def ??
    resolveBackgroundGrantDef({
      backgroundName: input.selected.name_ru,
      catalogSlug: input.selected.slug,
      catalogData: input.selected.data,
      nameRu: input.selected.name_ru,
    })
  if (!def) return null

  const picks = input.picks ?? emptyBackgroundPicks()
  const previousLangs = new Set(
    (input.draft.backgroundGrant?.languages ?? []).map((item) => item.trim().toLowerCase()),
  )
  const knownLanguages = input.draft.identity.languages.filter(
    (item) => !previousLangs.has(item.trim().toLowerCase()),
  )
  const pickError = validateBackgroundGrantPicks({ def, picks, knownLanguages })
  if (pickError) return null

  const coinsBefore = {
    cp: input.draft.inventory.coins.cp,
    sp: input.draft.inventory.coins.sp,
    ep: input.draft.inventory.coins.ep,
    gp: input.draft.inventory.coins.gp,
    pp: input.draft.inventory.coins.pp,
  }
  const previousCoinsGp = input.draft.backgroundGrant?.equipmentCoinsGp ?? 0
  const previousCoinsSp = input.draft.backgroundGrant?.equipmentCoinsSp ?? 0
  const previousCoinsPp = input.draft.backgroundGrant?.equipmentCoinsPp ?? 0
  const cleared = revokeBackgroundGrant(input.draft)
  const skillsApplied = uniqueStrings([...def.skillProficiencies, ...picks.skills])
  let toolsApplied = uniqueStrings([...def.toolProficiencies, ...picks.tools])
  const languagesApplied = uniqueStrings([...def.languages, ...picks.languages])
  const weaponExtras = weaponExtrasFromPicks(def, picks)
  const featureText = buildBackgroundFeatureText(def)

  // A specific tool OR pick is a proficiency. A generic category is not:
  // the chosen instrument already sits in picks.tools.
  for (const choice of def.equipmentOrChoices) {
    const picked = picks.equipmentOrPicks[choice.id]
    if (!picked) continue
    if (equipmentOrPickAddsToolProficiency(picked) && !findWeaponPreset(picked)) {
      toolsApplied = uniqueStrings([...toolsApplied, picked])
    }
  }

  const skills = { ...cleared.skills }
  for (const key of skillsApplied) {
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: true }
  }

  const languages = mergeBackgroundLanguages({
    current: cleared.identity.languages,
    previousApplied: [],
    next: languagesApplied,
  })

  const equipmentItemIds: string[] = []
  const equipmentAttackIds: string[] = []
  let equipmentCoinsGp = 0
  let equipmentCoinsSp = 0
  let equipmentCoinsPp = 0
  let inventory: InventoryState = {
    coins: { ...cleared.inventory.coins },
    items: [...cleared.inventory.items],
    notes: cleared.inventory.notes ?? '',
  }
  let nextWeapons: WeaponAttack[] = [...cleared.weapons]
  const gearArmorProf = cleared.identity.armor
  const gearWeaponProf = {
    ...cleared.identity.weapons,
    extras: uniqueStrings([
      ...(cleared.identity.weapons.extras ?? []),
      ...weaponExtras,
    ]),
  }
  const equipmentPackageId = picks.equipmentPackageId
  if (equipmentPackageId && equipmentPackageId !== 'skip') {
    const pack = def.equipment.find((row) => row.id === equipmentPackageId)
    if (pack) {
      const chosenTools = bindableChosenTools(def, picks)
      const usedTools = new Set<string>()
      const addNamedGear = (
        name: string,
        spec?: {
          qty?: number
          armor_kind?: 'none' | 'light' | 'medium' | 'heavy' | 'shield'
          base_ac?: number | null
          weight_lb?: number | null
          notes?: string
        },
      ) => {
        const added = addGearItem({
          inventory,
          weapons: nextWeapons,
          name,
          qty: spec?.qty,
          armor_kind: spec?.armor_kind,
          base_ac: spec?.base_ac,
          weight_lb: spec?.weight_lb,
          notes: spec?.notes ?? 'Снаряжение предыстории',
          backgroundSlug: def.slug,
          armorProficiency: gearArmorProf,
          weaponProficiency: gearWeaponProf,
        })
        inventory = added.inventory
        nextWeapons = added.weapons
        equipmentItemIds.push(added.itemId)
        equipmentAttackIds.push(...added.attackIds)
      }
      for (const spec of pack.items) {
        if (packItemCoveredByEquipmentOr(spec.name, def.equipmentOrChoices)) continue
        for (const name of resolveBoundGearNames(spec.name, chosenTools, usedTools)) {
          addNamedGear(name, spec)
        }
      }
      const addGrantCoins = (coins: { gp?: number; sp?: number; pp?: number }) => {
        const gp = Math.max(0, Math.floor(coins.gp ?? 0))
        const sp = Math.max(0, Math.floor(coins.sp ?? 0))
        const pp = Math.max(0, Math.floor(coins.pp ?? 0))
        equipmentCoinsGp += gp
        equipmentCoinsSp += sp
        equipmentCoinsPp += pp
        if (input.preserveCoins) return
        if (gp > 0) inventory.coins.gp += gp
        if (sp > 0) inventory.coins.sp += sp
        if (pp > 0) inventory.coins.pp += pp
      }
      for (const choice of equipmentOrChoicesForPicks(def, picks)) {
        const picked = picks.equipmentOrPicks[choice.id]
        if (!picked) continue
        const grant = equipmentOrGrantForPick(choice, picked)
        if (grant) {
          for (const spec of grant.items) {
            if (packItemCoveredByEquipmentOr(spec.name, grant.equipmentOrChoices)) continue
            for (const name of resolveBoundGearNames(spec.name, chosenTools, usedTools)) {
              addNamedGear(name, spec)
            }
          }
          addGrantCoins({ gp: grant.coinsGp, sp: grant.coinsSp, pp: grant.coinsPp })
          continue
        }
        for (const name of resolveBoundGearNames(picked, chosenTools, usedTools)) {
          addNamedGear(name)
        }
      }
      for (const name of inventoryNamesFromChoiceTables(def, picks)) {
        addNamedGear(name, { notes: 'Предмет предыстории' })
      }
      addGrantCoins({ gp: pack.coinsGp, sp: pack.coinsSp, pp: pack.coinsPp })
      nextWeapons = mergeStartingWeaponAttacksByIdentity(nextWeapons)
      equipmentAttackIds.splice(
        0,
        equipmentAttackIds.length,
        ...filterAttackIdsAfterMerge(equipmentAttackIds, nextWeapons),
      )
    }
  }

  const personalityText = picks.personalityTraits.join('\n')
  const storyBits = [
    def.notesRu,
    formatChoiceTableSummary(def, picks),
    def.equipmentNoteRu,
  ].filter(Boolean)
  const storyText = storyBits.join('\n')
  const textBlocks = cleared.textBlocks.map((block) => {
    if (block.key === 'traits') {
      return withBlockPlainText(
        block,
        upsertBackgroundFeatureBlock(blockPlainText(block), featureText),
      )
    }
    if (block.key === 'personality') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'personality', personalityText),
      )
    }
    if (block.key === 'ideals') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'ideals', picks.ideal ?? ''),
      )
    }
    if (block.key === 'bonds') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'bonds', picks.bond ?? ''),
      )
    }
    if (block.key === 'flaws') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'flaws', picks.flaw ?? ''),
      )
    }
    if (block.key === 'background') {
      return withBlockPlainText(
        block,
        upsertMarkedTextBlock(blockPlainText(block), 'backgroundStory', storyText),
      )
    }
    return block
  })

  if (input.preserveCoins) {
    inventory = { ...inventory, coins: { ...coinsBefore } }
    equipmentCoinsGp = previousCoinsGp
    equipmentCoinsSp = previousCoinsSp
    equipmentCoinsPp = previousCoinsPp
  }

  const nextGrant: AppliedBackgroundGrant = {
    backgroundCatalogId: input.selected.id,
    slug: def.slug,
    skills: skillsApplied,
    tools: toolsApplied,
    languages: languagesApplied,
    weaponExtras,
    featureNameRu: def.featureNameRu,
    featureTextRu: def.featureTextRu,
    featNoteRu: def.featNoteRu,
    equipmentPackageId,
    equipmentOrPicks: { ...picks.equipmentOrPicks },
    equipmentItemIds,
    equipmentAttackIds,
    equipmentCoinsGp,
    equipmentCoinsSp,
    equipmentCoinsPp,
    choiceTablePicks: { ...picks.choiceTablePicks },
    personalityTraits: [...picks.personalityTraits],
    ideal: picks.ideal,
    bond: picks.bond,
    flaw: picks.flaw,
  }

  const draft: BackgroundGrantDraftSlice = {
    ...cleared,
    backgroundGrant: nextGrant,
    skills,
    inventory,
    textBlocks,
    weapons: nextWeapons,
    identity: {
      ...cleared.identity,
      background: def.labelRu,
      languages,
      tools: uniqueStrings([...cleared.identity.tools, ...toolsApplied]),
      weapons: {
        ...cleared.identity.weapons,
        extras: uniqueStrings([
          ...(cleared.identity.weapons.extras ?? []),
          ...weaponExtras,
        ]),
      },
    },
  }

  return {
    draft,
    summary: formatBackgroundGrantSummary({ def, picks }),
  }
}

/** Re-apply background skill/tool overlays after class/race mutations. */
export function reapplyBackgroundOverlays(
  draft: BackgroundGrantDraftSlice,
): BackgroundGrantDraftSlice {
  const grant = draft.backgroundGrant
  if (!grant) return draft

  const skills = { ...draft.skills }
  for (const key of grant.skills) {
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: true }
  }

  return {
    ...draft,
    skills,
    identity: {
      ...draft.identity,
      tools: uniqueStrings([...draft.identity.tools, ...grant.tools]),
      languages: mergeBackgroundLanguages({
        current: draft.identity.languages,
        previousApplied: [],
        next: grant.languages,
      }),
      weapons: {
        ...draft.identity.weapons,
        extras: uniqueStrings([
          ...(draft.identity.weapons.extras ?? []),
          ...(grant.weaponExtras ?? []),
        ]),
      },
    },
  }
}

/**
 * Backfill background feature onto existing sheets:
 * - refresh `featureNameRu` / `featureTextRu` from catalog when present
 *   (grant is a cache of catalog; fixes truncated/older copies)
 * - upsert the marked block into `traits` text
 *
 * Idempotent. Does not invent a grant when none exists (name-only identity
 * backgrounds stay name-only until the player re-applies the catalog row).
 */
export function ensureBackgroundFeatureOnDraft(
  draft: BackgroundGrantDraftSlice,
  catalogDef?: BackgroundGrantDef | null,
): BackgroundGrantDraftSlice {
  const grant = draft.backgroundGrant
  if (!grant) return draft

  const catalogName = (catalogDef?.featureNameRu || '').trim()
  const catalogText = (catalogDef?.featureTextRu || '').trim()
  const catalogFeatNote = (catalogDef?.featNoteRu || '').trim()

  const nextFeatureNameRu =
    catalogName || (grant.featureNameRu || '').trim() || null
  const nextFeatureTextRu =
    catalogText || (grant.featureTextRu || '').trim() || null
  const nextFeatNoteRu =
    catalogFeatNote || (grant.featNoteRu || '').trim() || null

  const grantChanged =
    nextFeatureNameRu !== grant.featureNameRu ||
    nextFeatureTextRu !== grant.featureTextRu ||
    nextFeatNoteRu !== grant.featNoteRu

  const nextGrant: AppliedBackgroundGrant = grantChanged
    ? {
        ...grant,
        featureNameRu: nextFeatureNameRu,
        featureTextRu: nextFeatureTextRu,
        featNoteRu: nextFeatNoteRu,
      }
    : grant

  const featureText = buildBackgroundFeatureText(nextGrant)
  if (!featureText.trim()) {
    return grantChanged ? { ...draft, backgroundGrant: nextGrant } : draft
  }

  let traitsChanged = false
  const textBlocks = draft.textBlocks.map((block) => {
    if (block.key !== 'traits') return block
    const current = blockPlainText(block)
    // Already has our marker with the same body — leave alone.
    if (current.includes(FEATURE_START) && current.includes(featureText)) {
      return block
    }
    const nextPlain = upsertBackgroundFeatureBlock(current, featureText)
    if (nextPlain === current) return block
    traitsChanged = true
    return withBlockPlainText(block, nextPlain)
  })

  if (!grantChanged && !traitsChanged) return draft
  return {
    ...draft,
    backgroundGrant: nextGrant,
    textBlocks,
  }
}

/**
 * Recompute skills, languages, tools and background gear from the catalog
 * when a sheet opens. Gold on the sheet stays as the player left it.
 * Custom backgrounds keep their stored grant and only refresh overlays.
 */
export function recalcBackgroundGrantOnOpen(
  draft: BackgroundGrantDraftSlice,
  selected: CatalogEntry | null,
  catalogDef?: BackgroundGrantDef | null,
): BackgroundGrantDraftSlice {
  const grant = draft.backgroundGrant
  if (!grant) return draft

  if (grant.slug === CUSTOM_BACKGROUND_SLUG || !selected || !catalogDef) {
    return reapplyBackgroundOverlays(ensureBackgroundFeatureOnDraft(draft, catalogDef))
  }

  const picks = picksFromAppliedGrant(grant)
  // Fixed catalog skills/tools/languages live on the def. Choice picks were
  // stored on the grant together with the fixed ones, so recover the choice
  // portion before re-applying.
  const fixedSkills = new Set(catalogDef.skillProficiencies)
  const fixedTools = new Set(
    catalogDef.toolProficiencies.map((item) => item.trim().toLowerCase()),
  )
  const fixedLangs = new Set(
    catalogDef.languages.map((item) => item.trim().toLowerCase()),
  )
  picks.skills = grant.skills.filter((key) => !fixedSkills.has(key))
  picks.tools = grant.tools.filter(
    (item) => !fixedTools.has(item.trim().toLowerCase()),
  )
  picks.languages = grant.languages.filter(
    (item) => !fixedLangs.has(item.trim().toLowerCase()),
  )
  if (!picks.equipmentPackageId && catalogDef.equipment.length > 0) {
    picks.equipmentPackageId = grant.equipmentItemIds.length > 0 ? catalogDef.equipment[0]?.id ?? 'skip' : 'skip'
  }

  const applied = applyBackgroundGrantToDraft({
    draft,
    selected,
    picks,
    def: catalogDef,
    preserveCoins: true,
  })
  if (!applied) {
    return reapplyBackgroundOverlays(ensureBackgroundFeatureOnDraft(draft, catalogDef))
  }

  const next = applied.draft
  const sameSkills =
    JSON.stringify([...(next.backgroundGrant?.skills ?? [])].sort()) ===
    JSON.stringify([...grant.skills].sort())
  const sameTools =
    JSON.stringify(
      [...(next.backgroundGrant?.tools ?? [])].map((item) => item.toLowerCase()).sort(),
    ) === JSON.stringify([...grant.tools].map((item) => item.toLowerCase()).sort())
  const sameLangs =
    JSON.stringify(
      [...(next.backgroundGrant?.languages ?? [])].map((item) => item.toLowerCase()).sort(),
    ) === JSON.stringify([...grant.languages].map((item) => item.toLowerCase()).sort())
  const prevItems = draft.inventory.items
    .filter((item) => grant.equipmentItemIds.includes(item.id))
    .map((item) => `${item.name}:${item.qty ?? 1}`)
    .sort()
  const nextItems = next.inventory.items
    .filter((item) => (next.backgroundGrant?.equipmentItemIds ?? []).includes(item.id))
    .map((item) => `${item.name}:${item.qty ?? 1}`)
    .sort()
  const sameGear = JSON.stringify(prevItems) === JSON.stringify(nextItems)
  const sameFeature =
    (next.backgroundGrant?.featureNameRu ?? '') === (grant.featureNameRu ?? '') &&
    (next.backgroundGrant?.featureTextRu ?? '') === (catalogDef.featureTextRu ?? grant.featureTextRu ?? '')

  if (sameSkills && sameTools && sameLangs && sameGear && sameFeature) {
    return ensureBackgroundFeatureOnDraft(draft, catalogDef)
  }
  return next
}

export { readAppliedBackgroundGrant }
