/** Черновик листа, сборка из ответа сервера и чистые помощники. Поведение как в прежнем MinimalSheetEditor. */
import { type CharacterDetail } from '../../../shared/api/characters'
import { type SheetSyncMessage } from '../../../shared/sync/characterSheetChannel'
import { totalCharacterLevel } from '../../../shared/dnd/classLevels'
import type { AppliedClassGrant } from '../../../shared/dnd/classGrants'
import { readAppliedClassGrants } from '../classEffects'
import { readAppliedBackgroundGrant } from '../backgroundEffects'
import { type AppliedBackgroundGrant } from '../../../shared/dnd/backgroundGrants'
import { type AppliedSubclassGrant, type SubclassTransition } from '../../../shared/dnd/subclassGrants'
import { readAppliedSubclassGrants, readSubclassTransitions } from '../subclassEffects'
import { readCompanions, type CompanionEntry } from '../companions'
import { readKnownForms, type KnownForm } from '../knownForms'
import { readModifiers, type BonusLine } from '../modifiers'
import { type ToastInput } from '../../../ui'
import { type CatalogEntry } from '../../../shared/api/catalog'
import {
  readRaceGrantPicks,
  type AppliedRaceGrant,
  type RaceGrantPicks,
} from '../../../shared/dnd/raceGrants'
import { readCustomFeatures, type CustomFeature } from '../customFeatures'
import {
  ensureInventoryWeaponAttacks,
  syncAttacksHeldFromInventory,
  type WeaponActivation,
  type WeaponAttack,
} from '../AttacksPanel'
import { normalizeArtifactHeldHands } from '../heldEquip'
import { readAttunements, type AttunementSlot } from '../attunement'
import { readClassLevels, type ClassLevelEntry } from '../classLevels'
import { readClassAsiLedger, type AppliedClassAsi } from '../../../shared/dnd/classAsi'
import { readPiety, type PietyState } from '../../../shared/dnd/therosPiety'
import { readPrimalChampion, type PrimalChampionGrant } from '../../../shared/dnd/primalChampion'
import { readFeatGrantLedger, sumFeatSpeedBonus, type AppliedFeatGrant } from '../../../shared/dnd/featGrants'
import { readPassiveHpBonuses } from '../../../shared/dnd/hpPassiveBonuses'
import { migrateLegacyHitDice, syncHitDicePools } from '../../../shared/dnd/classHitDice'
import { withSyncedHitDiceSummary } from '../play'
import { classWalkSpeedBonusFt } from '../../../shared/dnd/classMovement'
import {
  readFeaturePicks,
  rebindStaleMetamagicPicks,
  type FeaturePicksState,
} from '../../../shared/dnd/featurePicks'
import { listSorcererClassEntryIds } from '../../../shared/dnd/sorcererMetamagicIds'
import { mirrorPrimalOrderPick2024 } from '../../../shared/dnd/druid2024Features'
import {
  emptyWeaponMasteryState,
  readWeaponMasteryState,
  type WeaponMasteryState,
} from '../../../shared/dnd/weaponMastery'
import {
  readClassOptions2024,
  type ClassOptions2024State,
} from '../../../shared/dnd/edition2024ClassOptions'
import { bridgeOriginPicks } from '../../../shared/dnd/pack04SorcererWarlock'
import { bridgeSubclassCatalogPicksToFeaturePicks } from '../../../shared/dnd/bridgeSubclassCatalogPicks'
import {
  unlockFeaturesForClasses,
  type UnlockedFeature,
} from '../../../shared/dnd/classFeatures'
import {
  emptySubclassPicks,
  type SubclassGrantPicks,
} from '../../../shared/dnd/subclassGrants'
import { readSheetUi, type SheetUiState } from '../playDeskUi'
import type { CompanionKind } from '../companions'
import { readIdentityExtras, type IdentityExtras } from '../identity'
import { readAppliedRaceGrant } from '../raceEffects'
import { hydrateArtifactSheet } from '../artifactGear'
import { readInventory, type InventoryState } from '../inventory'
import { classifySpellTooling, inferFocusKind, withSpellFocusFlags } from '../spellFocus'
import { markBladesingerMeleeFocusItems2024 } from '../../../shared/dnd/wizardBook2024Features'
import { readPlay, type PlayState } from '../play'
import { readSpells, type SpellsState } from '../spells'
import { readTextBlocks, type TextBlock } from '../textBlocks'
import {
  ABILITY_KEYS,
  SKILL_DEFS,
  asRecord,
  readNullableNumber,
  readNumber,
  type AbilityKey,
} from '../sheetTypes'

export const COMPANION_KIND_SHORT: Record<CompanionKind, string> = {
  beast_companion: 'Зверь',
  steel_defender: 'Защитник',
  eldritch_cannon: 'Пушка',
  reanimated_companion: 'Реаним.',
  drake: 'Дрейк',
  primal_companion: 'Спутник',
  familiar: 'Фамилиар',
  ally: 'Напарник',
  transformed_self: 'Облик',
  other: 'Спутник',
}

export type MinimalSheetEditorProps = {
  character: CharacterDetail
  /** Fresh create: highlight background → class → race path once. */
  createGuide?: 'background-first' | 'class-first' | null
  /** Create at level N — after class grant, jump and queue picks 1…N. */
  startingLevel?: number
  /** First-run checklist under the ability rail. */
  showOnboardingChecklist?: boolean
  /** Absolute beginner: value «?» on КД/хиты/СИЛ… */
  showValueTips?: boolean
  /** TOUR-01: one-shot «что здесь» for explore/social/features/companions. */
  sceneIntroEnabled?: boolean
  /** Hide scene intros while sheet tour / ready bridge is open. */
  sceneIntroBlocked?: boolean
  sceneIntroSeen?: Array<'explore' | 'social' | 'features' | 'companions'>
  onSceneIntroSeen?: (id: 'explore' | 'social' | 'features' | 'companions') => void
  onCreateGuideConsumed?: () => void
  onSaved: (character: CharacterDetail) => void
  onToast: (message: ToastInput) => void
  onRemoteSave?: (message: Extract<SheetSyncMessage, { type: 'sheet-saved' }>) => void
  /** L-08: override lobby campaign_rules (иначе из character.campaign_rules). */
  campaignRules?: unknown
}

export type Draft = {
  name: string
  raceName: string
  raceCatalogId: string | null
  classes: ClassLevelEntry[]
  identity: IdentityExtras
  abilities: Record<AbilityKey, number>
  saves: Record<AbilityKey, boolean>
  skills: Record<string, { is_proficient: boolean; is_expertise: boolean }>
  hpCurrent: number | null
  hpMax: number | null
  ac: number | null
  /** B-09 / Р3: preferred AC formula key (combat.ac_formula_key). */
  acFormulaKey: string | null
  speed: number | null
  climbSpeed: number | null
  swimSpeed: number | null
  flySpeed: number | null
  initiativeOverride: number | null
  inspiration: boolean
  weapons: WeaponAttack[]
  inventory: InventoryState
  attunements: AttunementSlot[]
  /** W-04: снимки сетов для пересчёта бонусов на листе */
  artifactSets: Array<Record<string, unknown>>
  spells: SpellsState
  play: PlayState
  textBlocks: TextBlock[]
  classGrants: AppliedClassGrant[]
  subclassGrants: AppliedSubclassGrant[]
  subclassTransitions: SubclassTransition[]
  raceGrant: AppliedRaceGrant | null
  /** Picks persisted on sheet.race_grant.picks (spell choices, ASI forks, …). */
  raceGrantPicks: RaceGrantPicks | null
  backgroundGrant: AppliedBackgroundGrant | null
  backgroundCatalogId: string | null
  companions: CompanionEntry[]
  /** Wild Shape / form library — seen or learned forms. */
  knownForms: KnownForm[]
  featurePicks: FeaturePicksState
  /** P24-M01: known weapon mastery slugs (2024 only). */
  weaponMastery: WeaponMasteryState
  /** P24-M02a+: invocations / metamagic / plans / rage (2024 only). */
  classOptions2024: ClassOptions2024State
  classAsi: AppliedClassAsi[]
  /** Barbarian 20 Primal Champion bonuses already written onto abilities. */
  primalChampion: PrimalChampionGrant | null
  /** B-09: Theros piety (god, score, journal, champion pick, gift). */
  piety: PietyState
  featGrants: AppliedFeatGrant[]
  customFeatures: CustomFeature[]
  /** Named buff/debuff stack (AC formulas, later abilities). */
  modifiers: BonusLine[]
  sheetUi: SheetUiState
  /** B-08: sheet.migrations journal (MPMM remap, …). */
  migrations: Array<Record<string, unknown>>
  /** B-08: dismissible sheet banners (race updated to MPMM, …). */
  uiNotices: Array<{
    id: string
    text_ru: string
    dismissed?: boolean
    kind?: string
    migration_id?: string
  }>
  /**
   * Passive +HP already baked into hpMax (Draconic Resilience / Dwarven Toughness).
   * null = never reconciled — open-sheet effect bootstraps safely.
   */
  passiveHpBonuses: { draconic: number; dwarven: number } | null
}

export function readWeapons(sheet: Record<string, unknown>): WeaponAttack[] {
  const raw = sheet.weapons
  if (!Array.isArray(raw)) {
    return []
  }
  return raw.map((item, index) => {
    const row = asRecord(item)
    const ability = ABILITY_KEYS.includes(row.ability as AbilityKey)
      ? (row.ability as AbilityKey)
      : 'str'
    const sourceKind =
      row.source_kind === 'weapon' ||
      row.source_kind === 'artifact' ||
      row.source_kind === 'custom' ||
      row.source_kind === 'race' ||
      row.source_kind === 'class'
        ? row.source_kind
        : typeof row.id === 'string' && row.id.startsWith('race-nw:')
          ? 'race'
          : typeof row.id === 'string' && row.id.startsWith('class-ma:')
            ? 'class'
            : row.catalog_id
              ? 'weapon'
              : 'custom'
    return {
      id: typeof row.id === 'string' ? row.id : `weapon-${index}`,
      name: typeof row.name === 'string' ? row.name : '',
      catalog_id: typeof row.catalog_id === 'string' ? row.catalog_id : null,
      source_kind: sourceKind,
      ability,
      is_proficient: Boolean(row.is_proficient),
      damage: typeof row.damage === 'string' ? row.damage : '',
      damage_type: typeof row.damage_type === 'string' ? row.damage_type : '',
      qty:
        typeof row.qty === 'number' && Number.isFinite(row.qty) && row.qty > 1
          ? Math.floor(row.qty)
          : null,
      inventory_item_id:
        typeof row.inventory_item_id === 'string'
          ? row.inventory_item_id
          : typeof row.source_item_id === 'string'
            ? row.source_item_id
            : null,
      ammo_item_id:
        typeof row.ammo_item_id === 'string' ? row.ammo_item_id : null,
      held: Boolean(row.held),
      activation: readWeaponActivation(row.activation),
      mode_active: row.mode_active === true,
      req_ability: ABILITY_KEYS.includes(row.req_ability as AbilityKey)
        ? (row.req_ability as AbilityKey)
        : null,
      req_score: readNullableNumber(row.req_score),
      range_kind: typeof row.range_kind === 'string' ? row.range_kind : null,
      magic_bonus: readNullableNumber(row.magic_bonus),
    }
  })
}

/** ABL-01: hydrate grant picks from sheet.subclass_setups into feature card keys. */
function readSubclassGrantPicks(raw: unknown): SubclassGrantPicks {
  const root = asRecord(raw)
  const valuesRaw = asRecord(root.values ?? root)
  const values: Record<string, string> = {}
  for (const [key, value] of Object.entries(valuesRaw)) {
    if (typeof value === 'string' && value.trim()) values[key] = value.trim()
    else if (Array.isArray(value)) {
      const joined = value
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
        .join(',')
      if (joined) values[key] = joined
    }
  }
  return values && Object.keys(values).length ? { values } : emptySubclassPicks()
}

function bridgeFeaturePicksFromSubclassSetups(
  featurePicks: FeaturePicksState,
  classes: ClassLevelEntry[],
  sheet: Record<string, unknown>,
  subclassGrants: AppliedSubclassGrant[],
  abilities: Record<string, number>,
): FeaturePicksState {
  const setups = asRecord(sheet.subclass_setups ?? sheet.subclassSetups)
  const subclassSlugByEntryId: Record<string, string> = {}
  for (const grant of subclassGrants) {
    if (grant.classEntryId && grant.slug) {
      subclassSlugByEntryId[grant.classEntryId] = grant.slug
    }
  }
  for (const row of classes) {
    const rawSetup = setups[row.id] ?? (row.catalog_id ? setups[row.catalog_id] : undefined)
    if (rawSetup && typeof rawSetup === 'object') {
      const setup = asRecord(rawSetup)
      const entry = asRecord(setup.entry)
      if (typeof entry.slug === 'string' && entry.slug.trim()) {
        subclassSlugByEntryId[row.id] = entry.slug.trim()
      }
    }
  }
  const unlocked: UnlockedFeature[] = unlockFeaturesForClasses({
    classes,
    characterLevel: totalCharacterLevel(classes),
    abilities,
    subclassSlugByEntryId,
  })
  let next = featurePicks
  for (const row of classes) {
    const rawSetup = setups[row.id] ?? (row.catalog_id ? setups[row.catalog_id] : undefined)
    const grant = subclassGrants.find((item) => item.classEntryId === row.id)
    let grantPicks = emptySubclassPicks()
    let slug: string | null = grant?.slug ?? null
    if (rawSetup && typeof rawSetup === 'object') {
      const setup = asRecord(rawSetup)
      const entry = asRecord(setup.entry)
      slug =
        (typeof entry.slug === 'string' && entry.slug.trim()) ||
        slug ||
        (typeof row.subclass_name === 'string' ? row.subclass_name : null)
      if (setup.picks != null) {
        grantPicks = readSubclassGrantPicks(setup.picks)
      }
    } else if (grant?.picks && Object.keys(grant.picks).length) {
      grantPicks = { values: { ...grant.picks } }
    }
    if (!Object.keys(grantPicks.values ?? {}).length) continue
    next = bridgeOriginPicks({
      featurePicks: next,
      classEntryId: row.id,
      subclassSlug: slug,
      grantPicks,
    })
    next = bridgeSubclassCatalogPicksToFeaturePicks({
      featurePicks: next,
      classEntryId: row.id,
      grantPicks,
      unlocked,
    })
  }
  return next
}

function readWeaponActivation(raw: unknown): WeaponActivation | null {
  if (!raw || typeof raw !== 'object') return null
  const row = asRecord(raw)
  const active = typeof row.active_damage === 'string' ? row.active_damage : ''
  if (!active && typeof row.name !== 'string') return null
  return {
    id: typeof row.id === 'string' ? row.id : '',
    name: typeof row.name === 'string' ? row.name : 'Активация',
    action_cost: typeof row.action_cost === 'string' ? row.action_cost : 'bonus',
    duration: typeof row.duration === 'string' ? row.duration : '',
    duration_rounds:
      typeof row.duration_rounds === 'number' && Number.isFinite(row.duration_rounds)
        ? Math.floor(row.duration_rounds)
        : 10,
    active_damage: active,
    active_damage_type:
      typeof row.active_damage_type === 'string' ? row.active_damage_type : '',
    advantage: row.advantage !== false,
    resource_id: typeof row.resource_id === 'string' ? row.resource_id : null,
    base_damage: typeof row.base_damage === 'string' ? row.base_damage : '',
    base_damage_type: typeof row.base_damage_type === 'string' ? row.base_damage_type : '',
    text: typeof row.text === 'string' ? row.text : '',
  }
}

export function buildDraft(character: CharacterDetail): Draft {
  const sheet = hydrateArtifactSheet(asRecord(character.sheet))
  const identity = asRecord(sheet.identity)
  const abilitiesRaw = asRecord(sheet.abilities)
  const savesRaw = asRecord(sheet.saves)
  const skillsRaw = asRecord(sheet.skills)
  const combat = asRecord(sheet.combat)

  const abilities = Object.fromEntries(
    ABILITY_KEYS.map((key) => {
      const block = asRecord(abilitiesRaw[key])
      return [key, readNumber(block.score, 10)]
    }),
  ) as Record<AbilityKey, number>

  const saves = Object.fromEntries(
    ABILITY_KEYS.map((key) => {
      const block = asRecord(savesRaw[key])
      return [key, Boolean(block.is_proficient)]
    }),
  ) as Record<AbilityKey, boolean>

  const skills = Object.fromEntries(
    SKILL_DEFS.map((skill) => {
      const block = asRecord(skillsRaw[skill.key])
      return [
        skill.key,
        {
          is_proficient: Boolean(block.is_proficient),
          is_expertise: Boolean(block.is_expertise),
        },
      ]
    }),
  ) as Draft['skills']

  const identityExtras = readIdentityExtras(sheet)
  const classes = readClassLevels(sheet, {
    className: character.class_name ?? '',
    level: character.level,
    subclassName: identityExtras.subclassName,
    classCatalogId:
      typeof identity.class_catalog_id === 'string' ? identity.class_catalog_id : null,
  })
  const level = totalCharacterLevel(classes)
  const play = readPlay(sheet, level)
  const hitDiceByClass =
    play.hitDiceByClass.length > 0
      ? syncHitDicePools({ classes, previous: play.hitDiceByClass })
      : migrateLegacyHitDice({
          classes,
          legacyDie: play.hitDie,
          legacyCurrent: play.hitDiceCurrent,
        })

  let raceGrant = readAppliedRaceGrant(sheet.race_grant)
  const raceGrantPicks = readRaceGrantPicks(asRecord(sheet.race_grant).picks)
  // 2024 create must persist race_grant.speed (species baseline). Older 2024
  // sheets without it still need a baseline so Unarmored Movement is not dropped.
  if (
    !raceGrant &&
    String(character.rules_edition || sheet.rules_edition || '') === '2024'
  ) {
    const speciesSlug =
      (typeof identity.species_slug === 'string' && identity.species_slug.trim()) ||
      (typeof identityExtras.speciesSlug === 'string' && identityExtras.speciesSlug.trim()) ||
      ''
    const baseline = readNullableNumber(combat.speed)
    if (speciesSlug && baseline != null) {
      raceGrant = {
        raceCatalogId: speciesSlug,
        slug: speciesSlug,
        parentSlug: null,
        speed: baseline,
        size: identityExtras.size || 'medium',
        darkvision: identityExtras.darkvision || 0,
        abilityBonuses: {},
        languages: [],
        skills: [],
        tools: [],
        armorKeys: [],
        weaponNames: [],
        traitsText: '',
        traitCards: [],
        ancestryId: null,
        featNoteRu: null,
        naturalArmor: null,
        naturalWeapons: [],
        movement: { climb: null, swim: null, fly: null },
        activatedMovement: [],
        damageResistances: [],
        damageImmunities: [],
        conditionImmunities: [],
        combatBonuses: { initiative: null },
        racialSpells: [],
        rollBonuses: [],
        racialResources: [],
      }
    }
  }
  // Un-bake Fast Movement / Unarmored Movement (+ optional Mobile) that create
  // wrote into combat.speed so armor-aware display can add the bonus live.
  let speed = readNullableNumber(combat.speed)
  const raceSpeed = raceGrant?.speed ?? null
  const featSpeedBonus = sumFeatSpeedBonus(readFeatGrantLedger(sheet.feat_grants))
  const maxClassSpeedBonus = classWalkSpeedBonusFt({
    classes,
    wearingHeavyArmor: false,
    wearingArmorOrShield: false,
    rulesEdition: String(character.rules_edition ?? sheet.rules_edition ?? '2014'),
  })
  if (speed != null && raceSpeed != null) {
    if (
      maxClassSpeedBonus > 0 &&
      (speed === raceSpeed + maxClassSpeedBonus ||
        speed === raceSpeed + featSpeedBonus + maxClassSpeedBonus)
    ) {
      speed = raceSpeed + featSpeedBonus
    }
  }

  const subclassGrants = readAppliedSubclassGrants(sheet.subclass_grants)

  return {
    name: character.name,
    raceName: character.race_name ?? '',
    raceCatalogId:
      typeof identity.race_catalog_id === 'string' ? identity.race_catalog_id : null,
    classes,
    identity: identityExtras,
    abilities,
    saves,
    skills,
    hpCurrent: character.hp_current ?? readNullableNumber(combat.hp_current),
    hpMax: character.hp_max ?? readNullableNumber(combat.hp_max),
    ac: readNullableNumber(combat.ac),
    acFormulaKey:
      typeof combat.ac_formula_key === 'string' && combat.ac_formula_key.trim()
        ? combat.ac_formula_key.trim()
        : null,
    speed,
    climbSpeed: readNullableNumber(combat.climb_speed ?? combat.climbSpeed),
    swimSpeed: readNullableNumber(combat.swim_speed ?? combat.swimSpeed),
    flySpeed: readNullableNumber(combat.fly_speed ?? combat.flySpeed),
    initiativeOverride: readNullableNumber(combat.initiative),
    inspiration: Boolean(combat.inspiration),
    ...(() => {
      const inventory = readInventory(sheet)
      // Hydrate spell_tooling type for legacy rows (one pass on load).
      // Cast later looks at type — custom names keep working once typed as focus.
      const artificer = classes.some(
        (row) =>
          /изобретат|artificer/i.test(row.name) ||
          (row.catalog_id ?? '').toLowerCase().includes('artificer'),
      )
      const items = inventory.items.map((item) => {
        const toolName = /инструмент|воровск|thieves|tools/i.test(item.name)
        if (
          artificer &&
          toolName &&
          item.spell_tooling !== 'component_pouch' &&
          item.spell_tooling !== 'focus'
        ) {
          return { ...item, spell_tooling: 'focus' as const, focus_kind: item.focus_kind ?? 'any' }
        }
        if (item.spell_tooling) {
          if (
            item.spell_tooling === 'focus' &&
            !item.focus_kind
          ) {
            return {
              ...item,
              focus_kind: inferFocusKind({ name: item.name }) ?? 'any',
            }
          }
          return item
        }
        const tooling = classifySpellTooling({ name: item.name })
        if (tooling === 'none') return item
        return {
          ...item,
          spell_tooling: tooling,
          focus_kind:
            tooling === 'focus'
              ? inferFocusKind({ name: item.name }) ?? 'any'
              : null,
        }
      })
      const edition2024 =
        String(character.rules_edition ?? sheet.rules_edition ?? '') === '2024'
      const bladesinger2024 =
        edition2024 &&
        classes.some((row) => {
          const slug = String(row.subclass_catalog_id || '').toLowerCase()
          const name = String(row.subclass_name || identityExtras.subclassName || '')
          return (
            slug === 'wizard__bladesinger' ||
            /певец клинка|bladesinger/i.test(name)
          )
        })
      const focusItems = markBladesingerMeleeFocusItems2024(items, bladesinger2024)
      const heldNorm = normalizeArtifactHeldHands(focusItems)
      const healed = ensureInventoryWeaponAttacks({
        items: heldNorm.items,
        weapons: readWeapons(sheet),
      })
      const nextInventory = { ...inventory, items: healed.items }
      const spells = withSpellFocusFlags(readSpells(sheet), healed.items)
      return {
        inventory: nextInventory,
        weapons: syncAttacksHeldFromInventory(healed.weapons, healed.items),
        spells,
      }
    })(),
    attunements: readAttunements(sheet),
    artifactSets: Array.isArray(sheet.artifact_sets)
      ? (sheet.artifact_sets as Array<Record<string, unknown>>)
      : [],
    play: withSyncedHitDiceSummary({
      ...play,
      hitDiceByClass,
    }),
    textBlocks: readTextBlocks(sheet),
    classGrants: readAppliedClassGrants(sheet.class_grants),
    subclassGrants,
    subclassTransitions: readSubclassTransitions(sheet.subclass_transitions),
    raceGrant,
    raceGrantPicks: raceGrant ? raceGrantPicks : null,
    backgroundGrant: readAppliedBackgroundGrant(sheet.background_grant),
    backgroundCatalogId:
      typeof identity.background_catalog_id === 'string'
        ? identity.background_catalog_id
        : null,
    companions: readCompanions(sheet.companions),
    knownForms: readKnownForms(sheet.known_forms),
    featurePicks: rebindStaleMetamagicPicks({
      featurePicks: mirrorPrimalOrderPick2024(
        bridgeFeaturePicksFromSubclassSetups(
          readFeaturePicks(sheet.feature_picks),
          classes,
          sheet,
          subclassGrants,
          abilities,
        ),
        classes,
        sheet.class_options_2024,
      ),
      liveClassEntryIds: listSorcererClassEntryIds(classes),
    }),
    weaponMastery: readWeaponMasteryState(sheet.weapon_mastery) ?? emptyWeaponMasteryState(),
    classOptions2024: readClassOptions2024(sheet.class_options_2024),
    classAsi: readClassAsiLedger(sheet.class_asi),
    primalChampion: readPrimalChampion(sheet.primal_champion),
    piety: readPiety(sheet.piety),
    featGrants: readFeatGrantLedger(sheet.feat_grants),
    customFeatures: readCustomFeatures(sheet.custom_features ?? sheet.customFeatures),
    modifiers: readModifiers(sheet),
    sheetUi: readSheetUi(sheet),
    migrations: Array.isArray(sheet.migrations)
      ? (sheet.migrations as Array<Record<string, unknown>>)
      : [],
    passiveHpBonuses: readPassiveHpBonuses(
      sheet.passive_hp_bonuses ?? sheet.passiveHpBonuses,
    ),
    uiNotices: (() => {
      const raw = sheet.ui_notices ?? sheet.uiNotices
      if (!Array.isArray(raw)) return []
      const out: Draft['uiNotices'] = []
      for (const item of raw) {
        const row = asRecord(item)
        const id = typeof row.id === 'string' ? row.id : ''
        const text =
          typeof row.text_ru === 'string'
            ? row.text_ru
            : typeof row.textRu === 'string'
              ? row.textRu
              : ''
        if (!id || !text) continue
        out.push({
          id,
          text_ru: text,
          dismissed: Boolean(row.dismissed),
          kind: typeof row.kind === 'string' ? row.kind : undefined,
          migration_id:
            typeof row.migration_id === 'string'
              ? row.migration_id
              : typeof row.migrationId === 'string'
                ? row.migrationId
                : undefined,
        })
      }
      return out
    })(),
  }
}

export function grantedFeatSlugFromCatalog(entry: CatalogEntry): string | null {
  const raw = asRecord(entry.data).granted_feat_slug
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null
}

export function subclassSlugMapFromLedger(input: {
  subclassGrants: AppliedSubclassGrant[]
  subclassTransitions: SubclassTransition[]
}): Record<string, string> {
  const map: Record<string, string> = {}
  for (const grant of input.subclassGrants) {
    if (grant.classEntryId && grant.slug) map[grant.classEntryId] = grant.slug
  }
  for (const transition of input.subclassTransitions) {
    if (transition.mode === 'future_only' && transition.activeSlug) {
      map[transition.classEntryId] = transition.activeSlug
    }
  }
  return map
}

export function subclassTransitionMapFromLedger(
  transitions: SubclassTransition[],
): Record<
  string,
  {
    mode: 'future_only'
    changedAtClassLevel: number
    previousSlug: string
    previousNameRu?: string
  }
> {
  const map: Record<
    string,
    {
      mode: 'future_only'
      changedAtClassLevel: number
      previousSlug: string
      previousNameRu?: string
    }
  > = {}
  for (const transition of transitions) {
    if (transition.mode !== 'future_only') continue
    map[transition.classEntryId] = {
      mode: 'future_only',
      changedAtClassLevel: transition.changedAtClassLevel,
      previousSlug: transition.previousSlug,
      previousNameRu: transition.previousNameRu,
    }
  }
  return map
}

export function cycleSkill(state: { is_proficient: boolean; is_expertise: boolean }) {
  if (!state.is_proficient && !state.is_expertise) {
    return { is_proficient: true, is_expertise: false }
  }
  if (state.is_proficient && !state.is_expertise) {
    return { is_proficient: true, is_expertise: true }
  }
  return { is_proficient: false, is_expertise: false }
}
