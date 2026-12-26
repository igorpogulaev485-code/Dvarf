/** Apply / revoke PHB class proficiency grants on the digital sheet draft. */

import {
  buildItemsFromEquipmentLines,
  classGrantDef,
  classGrantDefFromName,
  equipmentLinesFor,
  equipmentPackagesFor,
  formatClassGrantSummary,
  grantNeedsPicks,
  packageForMode,
  PHB_LINES_PACKAGE_ID,
  resolveClassGrantDef,
  validateEquipmentLinePicks,
  type AbilityKey,
  type AppliedClassGrant,
  type ArmorProfKey,
  DRUID_PHB_WEAPONS,
  type ClassGrantDef,
  type ClassGrantPicks,
  type StartingGearItem,
  type WeaponProfKey,
} from '../../shared/dnd/classGrants'
import { hitDieSides, type HitDie } from '../../shared/dnd/hitDice'
import { abilityModifier } from './sheetTypes'
import type { ArmorProficiency, IdentityExtras, WeaponProficiency } from './identity'
import {
  createInventoryItem,
  equipInventoryItem,
  type InventoryState,
} from './inventory'
import { startingGearWeightLb } from '../../shared/dnd/startingGearWeights'
import type { ArmorKind } from '../../shared/dnd/armor'
import { type WeaponAttack } from './AttacksPanel'
import { resolveWeaponGrip } from './heldEquip'
import { canWearArmor, isWeaponProficient } from './equipmentProficiency'
import { classifySpellTooling, inferFocusKind } from './spellFocus'
import {
  applyFocusSelectionToItemFields,
  isFocusPlaceholderItem,
} from './focusCatalog'
import { findWeaponPreset } from '../../shared/dnd/weaponPresets'
import {
  buildStartingWeaponAttacks,
  classEquipmentAttackIdAt,
  filterAttackIdsAfterMerge,
  mergeStartingWeaponAttacksByIdentity,
} from './startingGearAttacks'

export type SkillState = Record<string, { is_proficient: boolean; is_expertise: boolean }>
export type SaveState = Record<AbilityKey, boolean>

export type ClassGrantDraftSlice = {
  identity: IdentityExtras
  saves: SaveState
  skills: SkillState
  classGrants: AppliedClassGrant[]
  playHitDie: HitDie | null
  hpMax: number | null
  hpCurrent: number | null
  constitutionScore: number
  characterLevel: number
  inventory: InventoryState
  weapons: WeaponAttack[]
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

function otherGrants(
  grants: AppliedClassGrant[],
  exceptEntryId: string,
): AppliedClassGrant[] {
  return grants.filter((row) => row.classEntryId !== exceptEntryId)
}

function unionArmor(grants: AppliedClassGrant[]): ArmorProficiency {
  const next: ArmorProficiency = {
    light: false,
    medium: false,
    heavy: false,
    shields: false,
  }
  for (const grant of grants) {
    for (const key of grant.armorKeys) next[key] = true
  }
  return next
}

function unionWeapons(grants: AppliedClassGrant[]): WeaponProficiency {
  const next: WeaponProficiency = { simple: false, martial: false, extras: [] }
  const extras: string[] = []
  for (const grant of grants) {
    for (const key of grant.weaponKeys) next[key] = true
    extras.push(...(grant.weaponExtras ?? []))
  }
  next.extras = uniqueStrings(extras)
  return next
}

function unionTools(grants: AppliedClassGrant[]): string[] {
  return uniqueStrings(grants.flatMap((row) => row.tools))
}

function unionSkills(grants: AppliedClassGrant[]): Set<string> {
  return new Set(grants.flatMap((row) => row.skills))
}

function unionSaves(grants: AppliedClassGrant[]): Set<AbilityKey> {
  return new Set(grants.flatMap((row) => row.saves))
}

/** Strip one class entry's grant, keeping flags/tools still covered by other class grants. */
export function revokeClassGrant(
  draft: ClassGrantDraftSlice,
  classEntryId: string,
): ClassGrantDraftSlice {
  const previous = draft.classGrants.find((row) => row.classEntryId === classEntryId)
  if (!previous) return draft

  const remaining = otherGrants(draft.classGrants, classEntryId)
  const remainingSkills = unionSkills(remaining)
  const remainingSaves = unionSaves(remaining)
  const remainingTools = setOfLower(unionTools(remaining))
  const remainingArmor = unionArmor(remaining)
  const remainingWeapons = unionWeapons(remaining)

  const skills = { ...draft.skills }
  for (const key of previous.skills) {
    if (remainingSkills.has(key)) continue
    const current = skills[key] ?? { is_proficient: false, is_expertise: false }
    skills[key] = { ...current, is_proficient: false }
  }

  const saves = { ...draft.saves }
  for (const key of previous.saves) {
    if (remainingSaves.has(key)) continue
    saves[key] = false
  }

  const tools = draft.identity.tools.filter((name) => {
    const key = name.trim().toLowerCase()
    const wasFromPrevious = previous.tools.some((item) => item.toLowerCase() === key)
    if (!wasFromPrevious) return true
    return remainingTools.has(key)
  })

  const armor = { ...draft.identity.armor }
  for (const key of previous.armorKeys) {
    armor[key] = remainingArmor[key]
  }

  const remainingExtraKeys = setOfLower(remainingWeapons.extras)
  const weapons: WeaponProficiency = {
    simple: remainingWeapons.simple,
    martial: remainingWeapons.martial,
    extras: (draft.identity.weapons.extras ?? []).filter((name) => {
      const key = name.trim().toLowerCase()
      const wasFromPrevious = (previous.weaponExtras ?? []).some(
        (item) => item.toLowerCase() === key,
      )
      if (!wasFromPrevious) return true
      return remainingExtraKeys.has(key)
    }),
  }
  for (const key of previous.weaponKeys) {
    weapons[key] = remainingWeapons[key]
  }

  let hpMax = draft.hpMax
  let hpCurrent = draft.hpCurrent
  if (previous.level1Hp != null && draft.hpMax === previous.level1Hp) {
    hpMax = null
    hpCurrent = null
  }

  const removeIds = new Set(previous.equipmentItemIds ?? [])
  const removeAttackIds = new Set(previous.equipmentAttackIds ?? [])
  const inventory: InventoryState = {
    coins: { ...draft.inventory.coins },
    items: draft.inventory.items.filter((item) => !removeIds.has(item.id)),
    notes: draft.inventory.notes ?? '',
  }
  if ((previous.equipmentCoinsGp ?? 0) > 0) {
    inventory.coins.gp = Math.max(0, inventory.coins.gp - previous.equipmentCoinsGp)
  }

  return {
    ...draft,
    classGrants: remaining,
    identity: {
      ...draft.identity,
      armor,
      weapons,
      tools,
    },
    skills,
    saves,
    hpMax,
    hpCurrent,
    inventory,
    weapons: draft.weapons.filter((row) => !removeAttackIds.has(row.id)),
  }
}

function setOfLower(items: string[]): Set<string> {
  return new Set(items.map((item) => item.trim().toLowerCase()).filter(Boolean))
}

export function validateClassGrantPicks(input: {
  def: ClassGrantDef
  mode: 'start' | 'multiclass'
  picks: ClassGrantPicks
}): string | null {
  const pkg = packageForMode(input.def, input.mode)
  const skillNeed = pkg.skillChoices?.count ?? 0
  const toolNeed = pkg.toolChoices?.count ?? 0
  if (input.picks.skills.length !== skillNeed) {
    return `Выбери навыки: ${skillNeed}`
  }
  if (input.picks.tools.length !== toolNeed) {
    return `Выбери инструменты: ${toolNeed}`
  }
  if (pkg.skillChoices && pkg.skillChoices.from !== 'any') {
    const allowed = new Set(pkg.skillChoices.from)
    if (input.picks.skills.some((key) => !allowed.has(key))) {
      return 'Навык вне списка класса'
    }
  }
  if (pkg.toolChoices) {
    const allowed = new Set(pkg.toolChoices.from.map((item) => item.toLowerCase()))
    if (input.picks.tools.some((name) => !allowed.has(name.trim().toLowerCase()))) {
      return 'Инструмент вне списка класса'
    }
  }
  if (input.mode === 'start') {
    const lines = equipmentLinesFor(input.def)
    const packs = equipmentPackagesFor(input.def)
    const id = input.picks.equipmentPackageId
    if (lines.length > 0) {
      if (!id || id === '' || id === 'skip') {
        return 'Выбери стартовое снаряжение или «Золото»'
      }
      if (id === PHB_LINES_PACKAGE_ID) {
        const lineError = validateEquipmentLinePicks({
          lines,
          picks: input.picks.equipmentLinePicks ?? {},
        })
        if (lineError) return lineError
        const items = buildItemsFromEquipmentLines({
          lines,
          picks: input.picks.equipmentLinePicks ?? {},
        })
        const needsFocus = Boolean(
          items?.some((row) => isFocusPlaceholderItem(row.name)),
        )
        if (needsFocus && !input.picks.equipmentFocusPick?.name?.trim()) {
          return 'Выбери фокус из справочника или своё название'
        }
      } else if (!packs.some((pack) => pack.id === id)) {
        return 'Неизвестный пакет снаряжения'
      } else {
        const pack = packs.find((row) => row.id === id)
        const needsFocus = pack?.items.some((row) => isFocusPlaceholderItem(row.name))
        if (needsFocus && !input.picks.equipmentFocusPick?.name?.trim()) {
          return 'Выбери фокус из справочника или своё название'
        }
      }
    } else if (packs.length > 0) {
      if (!id || id === '' || id === 'skip') {
        return 'Выбери стартовое снаряжение или «Золото»'
      }
      if (!packs.some((pack) => pack.id === id)) {
        return 'Неизвестный пакет снаряжения'
      }
      const pack = packs.find((row) => row.id === id)
      const needsFocus = pack?.items.some((row) => isFocusPlaceholderItem(row.name))
      if (needsFocus && !input.picks.equipmentFocusPick?.name?.trim()) {
        return 'Выбери фокус из справочника или своё название'
      }
    }
  }
  return null
}

export function applyClassGrantToDraft(input: {
  draft: ClassGrantDraftSlice
  classEntryId: string
  className: string
  mode: 'start' | 'multiclass'
  picks: ClassGrantPicks
  def?: ClassGrantDef | null
  catalogSlug?: string | null
  catalogData?: Record<string, unknown> | null
  rulesEdition?: string | null
}): { draft: ClassGrantDraftSlice; summary: string } | null {
  const def =
    input.def ??
    resolveClassGrantDef({
      className: input.className,
      catalogSlug: input.catalogSlug,
      catalogData: input.catalogData,
      rulesEdition: input.rulesEdition,
    })
  if (!def) return null

  const pickError = validateClassGrantPicks({
    def,
    mode: input.mode,
    picks: input.picks,
  })
  if (pickError) return null

  const cleared = revokeClassGrant(input.draft, input.classEntryId)
  const pkg = packageForMode(def, input.mode)

  const armorKeys = [...pkg.armor] as ArmorProfKey[]
  let weaponKeys = [...pkg.weapons] as WeaponProfKey[]
  let weaponExtras = uniqueStrings([...(pkg.weaponExtras ?? [])])
  if (def.slug === 'druid' && input.mode === 'start') {
    weaponKeys = weaponKeys.filter((key) => key !== 'simple')
    weaponExtras = uniqueStrings([...DRUID_PHB_WEAPONS])
  }
  const saves = [...pkg.saves]
  const skills = [...input.picks.skills]
  const tools = uniqueStrings([...pkg.toolsFixed, ...input.picks.tools])
  const mergedArmorProf = {
    ...cleared.identity.armor,
    ...Object.fromEntries(armorKeys.map((key) => [key, true])),
  } as typeof cleared.identity.armor
  const mergedWeaponProf = {
    simple: cleared.identity.weapons.simple || weaponKeys.includes('simple'),
    martial: cleared.identity.weapons.martial || weaponKeys.includes('martial'),
    extras: uniqueStrings([
      ...(cleared.identity.weapons.extras ?? []),
      ...weaponExtras,
    ]),
  }

  let hpMax = cleared.hpMax
  let hpCurrent = cleared.hpCurrent
  let level1Hp: number | null = null
  if (input.mode === 'start' && input.draft.characterLevel <= 1) {
    const conMod = abilityModifier(input.draft.constitutionScore)
    level1Hp = hitDieSides(def.hitDie) + conMod
    hpMax = level1Hp
    hpCurrent = level1Hp
  }

  const equipmentItemIds: string[] = []
  const equipmentAttackIds: string[] = []
  let equipmentCoinsGp = 0
  let inventory: InventoryState = {
    coins: { ...cleared.inventory.coins },
    items: [...cleared.inventory.items],
    notes: cleared.inventory.notes ?? '',
  }
  let nextWeapons: WeaponAttack[] = [...cleared.weapons]
  const equipmentPackageId =
    input.mode === 'start' ? input.picks.equipmentPackageId : null
  if (input.mode === 'start' && equipmentPackageId && equipmentPackageId !== 'skip') {
    const lines = equipmentLinesFor(def)
    const pack = equipmentPackagesFor(def).find((row) => row.id === equipmentPackageId)
    let gearItems: StartingGearItem[] | null = null
    let coinsFromPack = 0
    if (equipmentPackageId === PHB_LINES_PACKAGE_ID && lines.length > 0) {
      gearItems = buildItemsFromEquipmentLines({
        lines,
        picks: input.picks.equipmentLinePicks ?? {},
      })
    } else if (pack) {
      gearItems = pack.items
      coinsFromPack = pack.coinsGp && pack.coinsGp > 0 ? pack.coinsGp : 0
    }
    if (gearItems) {
      const focusPick = input.picks.equipmentFocusPick
      for (const spec of gearItems) {
        const created = createInventoryItem()
        created.name = spec.name
        created.qty = Math.max(1, Math.floor(spec.qty ?? 1))
        created.armor_kind = (spec.armor_kind ?? 'none') as ArmorKind
        created.base_ac = spec.base_ac ?? null
        created.weight_lb = spec.weight_lb ?? startingGearWeightLb(spec.name)
        created.notes = spec.notes ?? 'Стартовое снаряжение класса'
        if (focusPick && isFocusPlaceholderItem(spec.name)) {
          const fields = applyFocusSelectionToItemFields({
            name: focusPick.name,
            catalog_id: focusPick.catalog_id,
            cost_gp: focusPick.cost_gp,
            weight_lb: focusPick.weight_lb,
            focus_kind: focusPick.focus_kind,
            custom: focusPick.custom,
          })
          created.name = fields.name
          created.catalog_id = fields.catalog_id
          created.cost_gp = fields.cost_gp
          created.weight_lb = fields.weight_lb
          created.spell_tooling = fields.spell_tooling
          created.focus_kind = fields.focus_kind
          created.notes = focusPick.custom
            ? 'Свой фокус · стартовое снаряжение класса'
            : 'Стартовое снаряжение класса'
        } else {
          if (created.armor_kind === 'none' && findWeaponPreset(created.name)) {
            created.weapon_grip = resolveWeaponGrip({ name: created.name })
          }
          created.spell_tooling = classifySpellTooling({ name: created.name })
          const artificerTools =
            (input.catalogSlug ?? '').toLowerCase().includes('artificer') ||
            /изобретат/i.test(input.className)
          if (
            artificerTools &&
            created.spell_tooling !== 'component_pouch' &&
            /инструмент|воровск|thieves|tools/i.test(created.name)
          ) {
            created.spell_tooling = 'focus'
          }
          if (created.spell_tooling === 'focus') {
            created.focus_kind = inferFocusKind({ name: created.name }) ?? 'any'
          }
        }
        // Wizard starting book — tag slug so inventory sync can bind primaryBookItemId.
        if (/книга\s+заклинаний/i.test(created.name) || /spell\s*book/i.test(created.name)) {
          created.catalog_slug = 'spellbook'
        }
        inventory.items.push(created)
        equipmentItemIds.push(created.id)

        // Auto-wear body armor / shield only when the class grants that proficiency.
        // Weapons stay stowed — draw into hands is a separate toggle.
        if (
          (created.armor_kind === 'light' ||
            created.armor_kind === 'medium' ||
            created.armor_kind === 'heavy' ||
            created.armor_kind === 'shield') &&
          canWearArmor(created.armor_kind, mergedArmorProf)
        ) {
          inventory = {
            ...inventory,
            items: equipInventoryItem(inventory.items, created.id, true),
          }
        }

        // Weapons → Attacks: qty>1 → one card + qty (handaxes like javelins; no "×N" in name).
        const built = buildStartingWeaponAttacks({
          name: created.name,
          qty: created.qty,
          makeId: (index, cardCount) =>
            classEquipmentAttackIdAt(input.classEntryId, created.id, index, cardCount),
          inventoryItemId: created.id,
          held: false,
        })
        const withProf = built.attacks.map((attack) => ({
          ...attack,
          is_proficient: isWeaponProficient({
            name: attack.name,
            weapons: mergedWeaponProf,
          }),
        }))
        nextWeapons.push(...withProf)
        equipmentAttackIds.push(...built.attackIds)
      }
      nextWeapons = mergeStartingWeaponAttacksByIdentity(nextWeapons)
      equipmentAttackIds.splice(
        0,
        equipmentAttackIds.length,
        ...filterAttackIdsAfterMerge(equipmentAttackIds, nextWeapons),
      )
      if (coinsFromPack > 0) {
        equipmentCoinsGp = coinsFromPack
        inventory.coins.gp += coinsFromPack
      }
    }
  }

  const nextGrant: AppliedClassGrant = {
    classEntryId: input.classEntryId,
    slug: def.slug,
    mode: input.mode,
    saves,
    skills,
    tools,
    armorKeys,
    weaponKeys,
    weaponExtras,
    level1Hp,
    equipmentPackageId,
    equipmentItemIds,
    equipmentAttackIds,
    equipmentCoinsGp,
  }

  const mergedGrants = [
    ...cleared.classGrants.filter((row) => row.classEntryId !== input.classEntryId),
    nextGrant,
  ]

  const nextSkills = { ...cleared.skills }
  for (const key of skills) {
    const current = nextSkills[key] ?? { is_proficient: false, is_expertise: false }
    nextSkills[key] = { ...current, is_proficient: true }
  }

  const nextSaves = { ...cleared.saves }
  for (const key of saves) {
    nextSaves[key] = true
  }

  const draft: ClassGrantDraftSlice = {
    ...cleared,
    classGrants: mergedGrants,
    identity: {
      ...cleared.identity,
      armor: {
        ...cleared.identity.armor,
        ...Object.fromEntries(armorKeys.map((key) => [key, true])),
      },
      weapons: {
        simple: cleared.identity.weapons.simple || weaponKeys.includes('simple'),
        martial: cleared.identity.weapons.martial || weaponKeys.includes('martial'),
        extras: uniqueStrings([
          ...(cleared.identity.weapons.extras ?? []),
          ...weaponExtras,
        ]),
      },
      tools: uniqueStrings([...cleared.identity.tools, ...tools]),
    },
    skills: nextSkills,
    saves: nextSaves,
    playHitDie: def.hitDie,
    hpMax,
    hpCurrent,
    inventory,
    weapons: nextWeapons,
  }

  return {
    draft,
    summary: formatClassGrantSummary({ def, mode: input.mode, picks: input.picks }),
  }
}

export function resolveGrantMode(input: {
  isNewMulticlassLevel: boolean
  classCountAfter: number
}): 'start' | 'multiclass' {
  if (input.isNewMulticlassLevel) return 'multiclass'
  if (input.classCountAfter <= 1) return 'start'
  return 'multiclass'
}

export function pendingGrantRequest(input: {
  classEntryId: string
  className: string
  mode: 'start' | 'multiclass'
  catalogSlug?: string | null
  catalogData?: Record<string, unknown> | null
}): { def: ClassGrantDef; mode: 'start' | 'multiclass'; needsPicks: boolean } | null {
  const def =
    resolveClassGrantDef({
      className: input.className,
      catalogSlug: input.catalogSlug,
      catalogData: input.catalogData,
    }) ??
    classGrantDefFromName(input.className) ??
    classGrantDef(input.className)
  if (!def) return null
  const pkg = packageForMode(def, input.mode)
  return {
    def,
    mode: input.mode,
    needsPicks: grantNeedsPicks(pkg),
  }
}

export function emptyPicks(): ClassGrantPicks {
  return {
    skills: [],
    tools: [],
    equipmentPackageId: null,
    equipmentFocusPick: null,
    equipmentLinePicks: {},
  }
}

export function readAppliedClassGrants(raw: unknown): AppliedClassGrant[] {
  if (!Array.isArray(raw)) return []
  const result: AppliedClassGrant[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.classEntryId !== 'string' || typeof row.slug !== 'string') continue
    const mode = row.mode === 'multiclass' ? 'multiclass' : 'start'
    result.push({
      classEntryId: row.classEntryId,
      slug: row.slug,
      mode,
      saves: Array.isArray(row.saves)
        ? row.saves.filter((value): value is AbilityKey => typeof value === 'string')
        : [],
      skills: Array.isArray(row.skills)
        ? row.skills.filter((value): value is string => typeof value === 'string')
        : [],
      tools: Array.isArray(row.tools)
        ? row.tools.filter((value): value is string => typeof value === 'string')
        : [],
      armorKeys: Array.isArray(row.armorKeys)
        ? row.armorKeys.filter((value): value is ArmorProfKey => typeof value === 'string')
        : [],
      weaponKeys: Array.isArray(row.weaponKeys)
        ? row.weaponKeys.filter((value): value is WeaponProfKey => typeof value === 'string')
        : [],
      weaponExtras: Array.isArray(row.weaponExtras)
        ? row.weaponExtras.filter((value): value is string => typeof value === 'string')
        : [],
      level1Hp: typeof row.level1Hp === 'number' ? row.level1Hp : null,
      equipmentPackageId:
        typeof row.equipmentPackageId === 'string' ? row.equipmentPackageId : null,
      equipmentItemIds: Array.isArray(row.equipmentItemIds)
        ? row.equipmentItemIds.filter((value): value is string => typeof value === 'string')
        : [],
      equipmentAttackIds: Array.isArray(row.equipmentAttackIds)
        ? row.equipmentAttackIds.filter((value): value is string => typeof value === 'string')
        : [],
      equipmentCoinsGp:
        typeof row.equipmentCoinsGp === 'number' ? Math.max(0, row.equipmentCoinsGp) : 0,
    })
  }
  return result
}

/**
 * PHB druid does not know every simple weapon. Existing sheets that stored
 * the category «Простое» plus a scimitar are rewritten to the ten-weapon list.
 * Simple stays if another class or subclass still grants the category.
 */
/**
 * After subclass grants (heavy armor / martial weapon), auto-wear cleric starting
 * armor and fix warhammer line when the item was materialized before proficiencies.
 */
export function reconcileClericStartingGearAfterSubclass(input: {
  draft: ClassGrantDraftSlice
  classPicksByEntry: Record<string, ClassGrantPicks>
  primaryClassEntryId: string
}): ClassGrantDraftSlice {
  const grant = input.draft.classGrants.find(
    (row) =>
      row.classEntryId === input.primaryClassEntryId &&
      row.slug === 'cleric' &&
      row.mode === 'start',
  )
  if (!grant) return input.draft

  let inventory = input.draft.inventory
  let weapons = [...input.draft.weapons]
  const armorProf = input.draft.identity.armor
  let changed = false

  for (const itemId of grant.equipmentItemIds) {
    const item = inventory.items.find((row) => row.id === itemId)
    if (!item || item.equipped) continue
    if (
      item.armor_kind === 'light' ||
      item.armor_kind === 'medium' ||
      item.armor_kind === 'heavy' ||
      item.armor_kind === 'shield'
    ) {
      if (canWearArmor(item.armor_kind, armorProf)) {
        inventory = {
          ...inventory,
          items: equipInventoryItem(inventory.items, itemId, true),
        }
        changed = true
      }
    }
  }

  const picks = input.classPicksByEntry[input.primaryClassEntryId]
  const weaponLine = picks?.equipmentLinePicks?.weapon
  if (weaponLine?.optionId === 'warhammer') {
    const hammerPreset = findWeaponPreset('Боевой молот')
    const maceRow = inventory.items.find(
      (row) =>
        grant.equipmentItemIds.includes(row.id) &&
        /^булава$/i.test(row.name.trim()),
    )
    const hasHammer = inventory.items.some((row) =>
      /боевой\s+молот/i.test(row.name),
    )
    if (hammerPreset && maceRow && !hasHammer) {
      inventory = {
        ...inventory,
        items: inventory.items.map((row) =>
          row.id === maceRow.id
            ? {
                ...row,
                name: hammerPreset.labelRu,
                weapon_grip: resolveWeaponGrip({ name: hammerPreset.labelRu }),
              }
            : row,
        ),
      }
      weapons = weapons.filter(
        (attack) =>
          !(
            attack.inventory_item_id === maceRow.id &&
            /^булава$/i.test(attack.name.trim())
          ),
      )
      const built = buildStartingWeaponAttacks({
        name: hammerPreset.labelRu,
        qty: maceRow.qty,
        makeId: (index, cardCount) =>
          classEquipmentAttackIdAt(
            input.primaryClassEntryId,
            maceRow.id,
            index,
            cardCount,
          ),
        inventoryItemId: maceRow.id,
        held: false,
      })
      const withProf = built.attacks.map((attack) => ({
        ...attack,
        is_proficient: isWeaponProficient({
          name: attack.name,
          weapons: input.draft.identity.weapons,
        }),
      }))
      weapons.push(...withProf)
      weapons = mergeStartingWeaponAttacksByIdentity(weapons)
      changed = true
    }
  }

  if (!changed) return input.draft
  return { ...input.draft, inventory, weapons }
}

export function reconcileDruidStartWeapons(input: {
  classGrants: AppliedClassGrant[]
  subclassWeaponKeys?: WeaponProfKey[]
  weapons: WeaponProficiency
}): {
  classGrants: AppliedClassGrant[]
  weapons: WeaponProficiency
  changed: boolean
} {
  let changed = false
  const classGrants = input.classGrants.map((grant) => {
    if (grant.slug !== 'druid' || grant.mode !== 'start') return grant
    const extrasLower = new Set(
      (grant.weaponExtras ?? []).map((name) => name.trim().toLowerCase()),
    )
    const missing = DRUID_PHB_WEAPONS.some((name) => !extrasLower.has(name.toLowerCase()))
    const hasSimple = grant.weaponKeys.includes('simple')
    if (!hasSimple && !missing) return grant
    changed = true
    const kept = (grant.weaponExtras ?? []).filter((name) => {
      const key = name.trim().toLowerCase()
      if (!key || key === 'scimitar') return false
      return !DRUID_PHB_WEAPONS.some((item) => item.toLowerCase() === key)
    })
    return {
      ...grant,
      weaponKeys: grant.weaponKeys.filter((key) => key !== 'simple'),
      weaponExtras: uniqueStrings([...DRUID_PHB_WEAPONS, ...kept]),
    }
  })
  // Only rewrite sheet weapons when a druid start grant was actually migrated.
  // Otherwise empty class_grants (2024 create materializes proficiency only) would
  // incorrectly clear «Простое» for monk / fighter / etc.
  if (!changed) {
    return { classGrants: input.classGrants, weapons: input.weapons, changed: false }
  }
  const simpleStill =
    classGrants.some((grant) => grant.weaponKeys.includes('simple')) ||
    (input.subclassWeaponKeys ?? []).includes('simple')
  const extras = uniqueStrings([
    ...(input.weapons.extras ?? []).filter((name) => name.trim().toLowerCase() !== 'scimitar'),
    ...classGrants
      .filter((grant) => grant.slug === 'druid' && grant.mode === 'start')
      .flatMap((grant) => grant.weaponExtras),
  ])
  return {
    classGrants,
    weapons: { ...input.weapons, simple: simpleStill, extras },
    changed: true,
  }
}
