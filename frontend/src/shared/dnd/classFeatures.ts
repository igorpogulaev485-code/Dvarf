/** Class/subclass feature unlock for the digital sheet (2014). */

import type { ClassLevelEntry } from './classLevels'
import { catalogSourceLabelRu } from './catalogSourceLabelRu'
import {
  ARMORER_ARMOR_MODELS,
  ARTIFICER_INFUSIONS,
} from './artificerInfusions'
import artificerPack from './data/artificer_2014.json'
import barbarianPack from './data/barbarian_2014.json'
import bardPack from './data/bard_2014.json'
import clericPack from './data/cleric_2014.json'
import {
  CLERIC_ARCANE_MASTERY_SPELL_LABELS_RU_2014,
  clericArcaneMasteryWizardOptions2014,
} from './clericArcaneMastery2014'
import druidPack from './data/druid_2014.json'
import wizardPack from './data/wizard_2014.json'
import fighterPack from './data/fighter_2014.json'
import monkPack from './data/monk_2014.json'
import paladinPack from './data/paladin_2014.json'
import { shouldShowPaladin2014Feature } from './paladin2014Features'
import roguePack from './data/rogue_2014.json'
import {
  BARD_SWORDS_FIGHTING_STYLES,
  FIGHTER_FIGHTING_STYLES,
  PALADIN_FIGHTING_STYLES,
  RANGER_FIGHTING_STYLES,
} from './fightingStyles'
import { DRUID_LAND_TYPES } from './druidLandChoices'
import {
  RANGER_FAVORED_ENEMIES,
  RANGER_FAVORED_TERRAINS,
} from './rangerChoices'
import rangerPack from './data/ranger_2014.json'
import sorcererPack from './data/sorcerer_2014.json'
import warlockPack from './data/warlock_2014.json'
import { SORCERER_METAMAGIC } from './sorcererMetamagic'
import { ARCANE_SHOTS } from './arcaneShots'
import { maneuversForPicker } from './battleMasterManeuvers'
import {
  cavalierBonusOptionIds,
  samuraiBonusOptionIds,
} from './fighterArchetypeGrants'
import { KENSEI_WEAPONS } from './kenseiWeapons'
import { MONK_ELEMENTAL_DISCIPLINES } from './monkElementalDisciplines'
import {
  WARLOCK_PACT_BOONS,
  warlockInvocationPickerIds,
} from './warlockInvocations'

export type AbilityScoreKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

function abilityModifierFromScore(score: number): number {
  return Math.floor((Math.max(1, Math.floor(score)) - 10) / 2)
}

export type FeatureKind = 'passive' | 'action' | 'bonus' | 'reaction' | 'resource'

export type FeatureScale = {
  labelRu: string
  by_level: Record<string, string>
  /** Computed line, e.g. half the class level for Guardian Spirit. */
  formula?: 'half_class_level'
}

export type FeatureResource = {
  /** Fallback / fixed max when uses_from is absent or 'fixed'. */
  uses: number
  /** Resolve max from character proficiency bonus (Phantom Wails / soul trinkets). */
  uses_from?:
    | 'fixed'
    | 'proficiency_bonus'
    | 'twice_proficiency_bonus'
    | 'ability_modifier'
    | 'one_plus_ability_modifier'
    | 'twice_class_level_plus_ability'
    | 'twice_ability_modifier_min_2'
    | 'class_level'
  /** For uses_from: ability_modifier / one_plus_ability_modifier / twice_class_level_plus_ability. */
  ability?: AbilityScoreKey
  /** One activation cannot spend more than this. Balm of the Summer Court. */
  per_use_cap?: 'half_class_level'
  recharge: 'short_rest' | 'long_rest' | 'dawn' | 'manual'
  scale_uses?: Record<string, number>
  /** Stable pool key for sheet.resources sync (`feat:{slug}:{pool_id}:{entry}`). */
  pool_id?: string
  /** Display name on the resource tracker (defaults to feature name). */
  pool_name_ru?: string
  /**
   * Extra independent pools on the same feature (Chemical Mastery:
   * greater restoration and heal, 1 each).
   */
  alt_pools?: Array<{ pool_id: string; pool_name_ru: string; uses: number }>
  /** spend = expended uses; stock = current holdings (soul trinkets). */
  track?: 'spend' | 'stock'
  /**
   * When this feature shares a pool (Ki, Channel Divinity), how many uses to
   * expend per activation. Default 1. Monk Empty Body = 4, etc.
   */
  spend_cost?: number
  /** Combat hot-bar chip when the pool has no own uses (ki spend features). */
  show_on_hot?: boolean
  /** If spend pool is empty, pay via linked pool (stock burn or spend die). */
  linked_spend?: {
    pool_id: string
    label_ru: string
    /** stock = decrement holdings; spend = expend one from linked spend pool. */
    mode?: 'stock' | 'spend'
    /** How many to take from the linked pool (default 1). Shadow Arts = 2 ki. */
    amount?: number
    /** Optional upper bound for variable spends (Touch of the Long Death 1–10). */
    amount_max?: number
  }
  /**
   * From this class level the pool does not deplete (PHB barbarian rage at 20).
   */
  unlimited_from_level?: number
  /** Soulknife: regain 1 die as an action, once per short/long rest. */
  recover_one?: {
    label_ru: string
    recharge: 'short_rest' | 'long_rest'
  }
  /** Battle Master Relentless / Perfect Self: when pool empty at initiative, regain N. */
  grant_one_on_initiative_if_empty?: boolean
  /** How many to restore (default 1). Perfect Self = 4. */
  grant_amount_on_initiative_if_empty?: number
  /** Death's Friend: after long rest, if stock empty → grant 1. */
  grant_stock_on_long_rest_if_empty?: boolean
  stock_gain_label_ru?: string
  stock_spend_label_ru?: string
  /**
   * Dual-outcome spend (Divine Intervention): failure uses normal recharge;
   * success spends and switches the pool reset to manual until cleared.
   */
  success_lock?: {
    label_ru: string
    recharge: 'manual'
  }
  /** Label for the failure/normal spend button when success_lock is set. */
  failure_spend_label_ru?: string
  /**
   * PHB Rage: benefits require not wearing heavy armor.
   * When true, spend is blocked while heavy body armor is equipped.
   */
  blocked_while_heavy_armor?: boolean
}

export type FeatureChoiceDef = {
  id: string
  label_ru: string
  /** Preset catalog key or explicit option ids. */
  options_from?:
    | 'paladin_fighting_styles'
    | 'fighter_fighting_styles'
    | 'ranger_fighting_styles'
    | 'ranger_favored_enemies'
    | 'ranger_favored_terrains'
    | 'sorcerer_metamagic'
    | 'warlock_invocations'
    | 'warlock_pact_boons'
    | 'bard_swords_fighting_styles'
    | 'druid_land_types'
    | 'artificer_infusions'
    | 'armorer_armor_models'
    | 'monk_elemental_disciplines'
    | 'battle_master_maneuvers'
    | 'arcane_shots'
    | 'kensei_weapons'
    /** Runtime: proficient skills + thieves' tools from sheet. */
    | 'expertise_skills_tools'
    /** Runtime: proficient skills only (2014 bard). */
    | 'expertise_skills'
    /** XGE Cavalier: one of five skills or one language. */
    | 'cavalier_bonus_proficiency'
    /** XGE Samurai: one of four skills or one language. */
    | 'samurai_bonus_proficiency'
    | 'cleric_arcane_mastery_wizard_6'
    | 'cleric_arcane_mastery_wizard_7'
    | 'cleric_arcane_mastery_wizard_8'
    | 'cleric_arcane_mastery_wizard_9'
  options?: string[]
  /** Russian labels for explicit option ids (e.g. dragon ancestry colors). */
  option_labels_ru?: Record<string, string>
  /** Option id → minimum class level (Rune Knight Hill/Storm at 7). */
  option_min_level?: Record<string, number>
  /** Fixed multi-select cap (Expertise 2). Overrides default 1 when set. */
  max_picks?: number
  /** Multi-select cap by class level (Metamagic 2/3/4, runes 2/3/4/5). */
  max_picks_by_level?: Record<string, number>
  /**
   * Empty pick still counts as complete (Royal Envoy substitute, Elegant Courtier
   * save when Wisdom is not already proficient). The card can still record a pick.
   */
  optional?: boolean
  /**
   * ABL-01: choice is made each use (Flurry hit, rage enter, 1×/turn rider),
   * not as a lasting sheet setup. Do not show «нужен выбор» / «не выбрано».
   */
  at_use?: boolean
}

export type FeatureSlotSpendDef = {
  label_ru: string
  min_slot: number
  max_slot: number
  /** When set with dice fields — show Smite-style damage; omit for slot-only spends. */
  dice_base?: number
  dice_per_slot_above?: number
  dice_cap?: number
  dice_size?: number
  extra_vs_note_ru?: string
}

export type FeatureSaveBonusSelfDef = {
  ability: AbilityScoreKey
  min_bonus: number
  label_ru: string
}

/** Summon an ally/companion card when the feature is spent (Wildfire Spirit, …). */
export type FeatureSummonDef = {
  kind:
    | 'beast_companion'
    | 'steel_defender'
    | 'eldritch_cannon'
    | 'drake'
    | 'primal_companion'
    | 'familiar'
    | 'ally'
    | 'other'
  name_ru: string
  /** Replace prior summon from this feature (default true). */
  replace_existing?: boolean
  notes_ru?: string
  /** Combat actions / attacks text for the companion card. */
  actions_ru?: string
  ac?: number
  speed?: number
  /** HP = hp_base + hp_per_level × class level (Wildfire TCE: 5 + 5×lvl). */
  hp_base?: number
  hp_per_level?: number
}

export type ClassFeatureDef = {
  id: string
  level: number
  name_ru: string
  name_en?: string
  summary_ru: string
  body_ru?: string
  kind: FeatureKind
  /**
   * Tasha (and similar) optional class feature. Still unlocks by level —
   * shown on the sheet with an «опционально» badge; table may ignore it.
   */
  optional?: boolean
  /** Content source book slug, e.g. `tcoe`. */
  source_book?: string
  /** PHB feature id this optional row replaces (both remain unlocked). */
  replaces?: string
  /** Pin a glance chip on the play-desk mode (e.g. Reckless Attack → combat). */
  desk?: 'combat' | 'explore' | 'social'
  scale?: FeatureScale
  resource?: FeatureResource
  /** Persistent pick (fighting style). */
  choice?: FeatureChoiceDef
  /** Spend a spell slot from the feature row (Divine Smite). */
  slot_spend?: FeatureSlotSpendDef
  /** Add ability mod (min) to own saves while unlocked (Aura of Protection). */
  save_bonus_self?: FeatureSaveBonusSelfDef
  /**
   * Grant save proficiency while unlocked (Diamond Soul → all).
   * `"all"` or a list of ability keys.
   */
  save_proficiency?: 'all' | AbilityScoreKey[]
  /** On successful resource spend — create/replace companion or ally card. */
  summon?: FeatureSummonDef
}

/** Bump when optional-feature pack content changes; sheets re-sync pools on open. */
export const OPTIONAL_CLASS_FEATURES_EPOCH = 1

export type UnlockedFeature = ClassFeatureDef & {
  classEntryId: string
  className: string
  classLevel: number
  source: 'class' | 'subclass'
  subclassSlug: string | null
  subclassName: string | null
  /** Resolved scale text for current class level, if any. */
  scaleValue: string | null
  /** Resolved resource uses for current class level. */
  resourceUses: number | null
  /** 2024 subclass automation kind (resource / calc / …); never shown as a scale. */
  automationMode?: string | null
}

type FeaturePack = {
  class_slug: string
  features: ClassFeatureDef[]
  subclasses: Record<string, ClassFeatureDef[]>
}

function asFeatureList(raw: unknown): ClassFeatureDef[] {
  if (!Array.isArray(raw)) return []
  const out: ClassFeatureDef[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.name_ru !== 'string') continue
    const kind =
      row.kind === 'action' ||
      row.kind === 'bonus' ||
      row.kind === 'reaction' ||
      row.kind === 'resource' ||
      row.kind === 'passive'
        ? row.kind
        : 'passive'
    const scaleRaw =
      row.scale && typeof row.scale === 'object'
        ? (row.scale as Record<string, unknown>)
        : null
    const resourceRaw =
      row.resource && typeof row.resource === 'object'
        ? (row.resource as Record<string, unknown>)
        : null
    const choiceRaw =
      row.choice && typeof row.choice === 'object'
        ? (row.choice as Record<string, unknown>)
        : null
    const slotSpendRaw =
      row.slot_spend && typeof row.slot_spend === 'object'
        ? (row.slot_spend as Record<string, unknown>)
        : null
    const saveBonusRaw =
      row.save_bonus_self && typeof row.save_bonus_self === 'object'
        ? (row.save_bonus_self as Record<string, unknown>)
        : null
    const saveProfRaw = row.save_proficiency
    const summonRaw =
      row.summon && typeof row.summon === 'object'
        ? (row.summon as Record<string, unknown>)
        : null

    let choice: FeatureChoiceDef | undefined
    if (choiceRaw && typeof choiceRaw.id === 'string' && typeof choiceRaw.label_ru === 'string') {
      const optionsFrom =
        choiceRaw.options_from === 'paladin_fighting_styles' ||
        choiceRaw.options_from === 'fighter_fighting_styles' ||
        choiceRaw.options_from === 'ranger_fighting_styles' ||
        choiceRaw.options_from === 'ranger_favored_enemies' ||
        choiceRaw.options_from === 'ranger_favored_terrains' ||
        choiceRaw.options_from === 'sorcerer_metamagic' ||
        choiceRaw.options_from === 'warlock_invocations' ||
        choiceRaw.options_from === 'warlock_pact_boons' ||
        choiceRaw.options_from === 'bard_swords_fighting_styles' ||
        choiceRaw.options_from === 'druid_land_types' ||
        choiceRaw.options_from === 'artificer_infusions' ||
        choiceRaw.options_from === 'armorer_armor_models' ||
        choiceRaw.options_from === 'monk_elemental_disciplines' ||
        choiceRaw.options_from === 'battle_master_maneuvers' ||
        choiceRaw.options_from === 'arcane_shots' ||
        choiceRaw.options_from === 'kensei_weapons' ||
        choiceRaw.options_from === 'expertise_skills_tools' ||
        choiceRaw.options_from === 'cavalier_bonus_proficiency' ||
        choiceRaw.options_from === 'samurai_bonus_proficiency' ||
        choiceRaw.options_from === 'cleric_arcane_mastery_wizard_6' ||
        choiceRaw.options_from === 'cleric_arcane_mastery_wizard_7' ||
        choiceRaw.options_from === 'cleric_arcane_mastery_wizard_8' ||
        choiceRaw.options_from === 'cleric_arcane_mastery_wizard_9'
          ? choiceRaw.options_from
          : undefined
      const options = Array.isArray(choiceRaw.options)
        ? choiceRaw.options.filter((item): item is string => typeof item === 'string')
        : undefined
      const labelsRaw =
        choiceRaw.option_labels_ru && typeof choiceRaw.option_labels_ru === 'object'
          ? (choiceRaw.option_labels_ru as Record<string, unknown>)
          : choiceRaw.from_labels_ru && typeof choiceRaw.from_labels_ru === 'object'
            ? (choiceRaw.from_labels_ru as Record<string, unknown>)
            : null
      const option_labels_ru = labelsRaw
        ? Object.fromEntries(
            Object.entries(labelsRaw).filter(
              (e): e is [string, string] => typeof e[1] === 'string' && e[1].trim().length > 0,
            ),
          )
        : undefined
      const maxPicksRaw =
        choiceRaw.max_picks_by_level && typeof choiceRaw.max_picks_by_level === 'object'
          ? (choiceRaw.max_picks_by_level as Record<string, unknown>)
          : null
      const maxPicksFixed =
        typeof choiceRaw.max_picks === 'number' && Number.isFinite(choiceRaw.max_picks)
          ? Math.max(1, Math.floor(choiceRaw.max_picks))
          : undefined
      const minLevelRaw =
        choiceRaw.option_min_level && typeof choiceRaw.option_min_level === 'object'
          ? (choiceRaw.option_min_level as Record<string, unknown>)
          : null
      const option_min_level = minLevelRaw
        ? Object.fromEntries(
            Object.entries(minLevelRaw).filter(
              (entry): entry is [string, number] =>
                typeof entry[1] === 'number' && Number.isFinite(entry[1]),
            ),
          )
        : undefined
      choice = {
        id: choiceRaw.id,
        label_ru: choiceRaw.label_ru,
        options_from: optionsFrom,
        options,
        option_labels_ru:
          option_labels_ru && Object.keys(option_labels_ru).length > 0
            ? option_labels_ru
            : undefined,
        option_min_level:
          option_min_level && Object.keys(option_min_level).length > 0
            ? option_min_level
            : undefined,
        max_picks: maxPicksFixed,
        max_picks_by_level: maxPicksRaw
          ? Object.fromEntries(
              Object.entries(maxPicksRaw).filter(
                (e): e is [string, number] => typeof e[1] === 'number',
              ),
            )
          : undefined,
        optional: choiceRaw.optional === true,
        at_use: choiceRaw.at_use === true,
      }
    }

    let slot_spend: FeatureSlotSpendDef | undefined
    if (slotSpendRaw && typeof slotSpendRaw.label_ru === 'string') {
      const hasDice = typeof slotSpendRaw.dice_base === 'number'
      slot_spend = {
        label_ru: slotSpendRaw.label_ru,
        min_slot: Math.max(1, Math.floor(Number(slotSpendRaw.min_slot) || 1)),
        max_slot: Math.max(1, Math.floor(Number(slotSpendRaw.max_slot) || 9)),
        dice_base: hasDice
          ? Math.max(1, Math.floor(Number(slotSpendRaw.dice_base)))
          : undefined,
        dice_per_slot_above: hasDice
          ? Math.max(0, Math.floor(Number(slotSpendRaw.dice_per_slot_above) || 1))
          : undefined,
        dice_cap: hasDice
          ? Math.max(1, Math.floor(Number(slotSpendRaw.dice_cap) || 5))
          : undefined,
        dice_size: hasDice
          ? Math.max(2, Math.floor(Number(slotSpendRaw.dice_size) || 8))
          : undefined,
        extra_vs_note_ru:
          typeof slotSpendRaw.extra_vs_note_ru === 'string'
            ? slotSpendRaw.extra_vs_note_ru
            : undefined,
      }
    }

    let save_bonus_self: FeatureSaveBonusSelfDef | undefined
    if (saveBonusRaw && typeof saveBonusRaw.label_ru === 'string') {
      const ability =
        saveBonusRaw.ability === 'str' ||
        saveBonusRaw.ability === 'dex' ||
        saveBonusRaw.ability === 'con' ||
        saveBonusRaw.ability === 'int' ||
        saveBonusRaw.ability === 'wis' ||
        saveBonusRaw.ability === 'cha'
          ? saveBonusRaw.ability
          : 'cha'
      save_bonus_self = {
        ability,
        min_bonus: Math.max(0, Math.floor(Number(saveBonusRaw.min_bonus) || 1)),
        label_ru: saveBonusRaw.label_ru,
      }
    }

    let save_proficiency: ClassFeatureDef['save_proficiency']
    if (saveProfRaw === 'all') {
      save_proficiency = 'all'
    } else if (Array.isArray(saveProfRaw)) {
      const keys = saveProfRaw.filter(
        (key): key is AbilityScoreKey =>
          key === 'str' ||
          key === 'dex' ||
          key === 'con' ||
          key === 'int' ||
          key === 'wis' ||
          key === 'cha',
      )
      if (keys.length) save_proficiency = keys
    }

    let summon: FeatureSummonDef | undefined
    if (summonRaw && typeof summonRaw.name_ru === 'string') {
      const kindRaw = summonRaw.kind
      const kind: FeatureSummonDef['kind'] =
        kindRaw === 'beast_companion' ||
        kindRaw === 'steel_defender' ||
        kindRaw === 'eldritch_cannon' ||
        kindRaw === 'drake' ||
        kindRaw === 'primal_companion' ||
        kindRaw === 'familiar' ||
        kindRaw === 'ally' ||
        kindRaw === 'other'
          ? kindRaw
          : 'ally'
      const readOptNum = (value: unknown): number | undefined =>
        typeof value === 'number' && Number.isFinite(value)
          ? Math.floor(value)
          : undefined
      summon = {
        kind,
        name_ru: summonRaw.name_ru.trim(),
        replace_existing: summonRaw.replace_existing !== false,
        notes_ru:
          typeof summonRaw.notes_ru === 'string' ? summonRaw.notes_ru : undefined,
        actions_ru:
          typeof summonRaw.actions_ru === 'string' ? summonRaw.actions_ru : undefined,
        ac: readOptNum(summonRaw.ac),
        speed: readOptNum(summonRaw.speed),
        hp_base: readOptNum(summonRaw.hp_base),
        hp_per_level: readOptNum(summonRaw.hp_per_level),
      }
      if (!summon.name_ru) summon = undefined
    }

    const deskRaw = row.desk
    const desk =
      deskRaw === 'combat' || deskRaw === 'explore' || deskRaw === 'social'
        ? deskRaw
        : undefined
    const optional = row.optional === true
    const source_book =
      typeof row.source_book === 'string' && row.source_book.trim()
        ? row.source_book.trim()
        : undefined
    const replaces =
      typeof row.replaces === 'string' && row.replaces.trim()
        ? row.replaces.trim()
        : undefined

    out.push({
      id: row.id,
      level: typeof row.level === 'number' ? Math.max(1, row.level) : 1,
      name_ru: row.name_ru,
      name_en: typeof row.name_en === 'string' ? row.name_en : undefined,
      summary_ru: typeof row.summary_ru === 'string' ? row.summary_ru : '',
      body_ru: typeof row.body_ru === 'string' ? row.body_ru : undefined,
      kind,
      optional: optional || undefined,
      source_book,
      replaces,
      desk,
      scale:
        scaleRaw &&
        ((scaleRaw.by_level && typeof scaleRaw.by_level === 'object') ||
          scaleRaw.formula === 'half_class_level')
          ? {
              labelRu:
                typeof scaleRaw.label_ru === 'string' ? scaleRaw.label_ru : 'Масштаб',
              by_level:
                scaleRaw.by_level && typeof scaleRaw.by_level === 'object'
                  ? Object.fromEntries(
                      Object.entries(scaleRaw.by_level as Record<string, unknown>).filter(
                        (e): e is [string, string] => typeof e[1] === 'string',
                      ),
                    )
                  : {},
              ...(scaleRaw.formula === 'half_class_level'
                ? { formula: 'half_class_level' as const }
                : {}),
            }
          : undefined,
      resource: parseFeatureResource(resourceRaw),
      choice,
      slot_spend,
      save_bonus_self,
      save_proficiency,
      summon,
    })
  }
  return out
}

/** Normalize JSON packs (label_ru → labelRu, resource parsing) once at module load. */
function normalizeFeaturePack(raw: unknown): FeaturePack {
  const data =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const subclassesRaw =
    data.subclasses && typeof data.subclasses === 'object'
      ? (data.subclasses as Record<string, unknown>)
      : {}
  const subclasses: Record<string, ClassFeatureDef[]> = {}
  for (const [slug, list] of Object.entries(subclassesRaw)) {
    subclasses[slug] = asFeatureList(list)
  }
  return {
    class_slug: typeof data.class_slug === 'string' ? data.class_slug : '',
    features: asFeatureList(data.features),
    subclasses,
  }
}

const LOCAL_PACKS: Record<string, FeaturePack> = {
  artificer: normalizeFeaturePack(artificerPack),
  barbarian: normalizeFeaturePack(barbarianPack),
  bard: normalizeFeaturePack(bardPack),
  cleric: normalizeFeaturePack(clericPack),
  druid: normalizeFeaturePack(druidPack),
  fighter: normalizeFeaturePack(fighterPack),
  wizard: normalizeFeaturePack(wizardPack),
  monk: normalizeFeaturePack(monkPack),
  paladin: normalizeFeaturePack(paladinPack),
  ranger: normalizeFeaturePack(rangerPack),
  rogue: normalizeFeaturePack(roguePack),
  sorcerer: normalizeFeaturePack(sorcererPack),
  warlock: normalizeFeaturePack(warlockPack),
}

export function resolveFeatureChoiceOptions(
  choice: FeatureChoiceDef,
  rulesEdition?: string | null,
): string[] {
  if (
    choice.options_from === 'expertise_skills_tools' ||
    choice.options_from === 'expertise_skills'
  ) {
    // Resolved at runtime from sheet proficiencies (see expertise.ts / wizard).
    return choice.options ? [...choice.options] : []
  }
  if (choice.options_from === 'paladin_fighting_styles') {
    return [...PALADIN_FIGHTING_STYLES]
  }
  if (choice.options_from === 'fighter_fighting_styles') {
    return [...FIGHTER_FIGHTING_STYLES]
  }
  if (choice.options_from === 'ranger_fighting_styles') {
    return [...RANGER_FIGHTING_STYLES]
  }
  if (choice.options_from === 'ranger_favored_enemies') {
    return RANGER_FAVORED_ENEMIES.map((row) => row.id)
  }
  if (choice.options_from === 'ranger_favored_terrains') {
    return RANGER_FAVORED_TERRAINS.map((row) => row.id)
  }
  if (choice.options_from === 'sorcerer_metamagic') {
    return SORCERER_METAMAGIC.map((row) => row.id)
  }
  if (choice.options_from === 'warlock_invocations') {
    return warlockInvocationPickerIds()
  }
  if (choice.options_from === 'warlock_pact_boons') {
    return WARLOCK_PACT_BOONS.map((row) => row.id)
  }
  if (choice.options_from === 'bard_swords_fighting_styles') {
    return [...BARD_SWORDS_FIGHTING_STYLES]
  }
  if (choice.options_from === 'druid_land_types') {
    return DRUID_LAND_TYPES.map((row) => row.id)
  }
  if (choice.options_from === 'artificer_infusions') {
    return ARTIFICER_INFUSIONS.map((row) => row.id)
  }
  if (choice.options_from === 'armorer_armor_models') {
    return ARMORER_ARMOR_MODELS.map((row) => row.id)
  }
  if (choice.options_from === 'monk_elemental_disciplines') {
    return MONK_ELEMENTAL_DISCIPLINES.map((row) => row.id)
  }
  if (choice.options_from === 'battle_master_maneuvers') {
    // 2024 PHB: exclude Tasha-only Grappling Strike / Quick Toss / Brace.
    return maneuversForPicker(rulesEdition).map((row) => row.id)
  }
  if (choice.options_from === 'arcane_shots') {
    return ARCANE_SHOTS.map((row) => row.id)
  }
  if (choice.options_from === 'kensei_weapons') {
    return KENSEI_WEAPONS.map((row) => row.id)
  }
  if (choice.options_from === 'cavalier_bonus_proficiency') {
    return cavalierBonusOptionIds()
  }
  if (choice.options_from === 'samurai_bonus_proficiency') {
    return samuraiBonusOptionIds()
  }
  if (choice.options_from === 'cleric_arcane_mastery_wizard_6') {
    return clericArcaneMasteryWizardOptions2014(6)
  }
  if (choice.options_from === 'cleric_arcane_mastery_wizard_7') {
    return clericArcaneMasteryWizardOptions2014(7)
  }
  if (choice.options_from === 'cleric_arcane_mastery_wizard_8') {
    return clericArcaneMasteryWizardOptions2014(8)
  }
  if (choice.options_from === 'cleric_arcane_mastery_wizard_9') {
    return clericArcaneMasteryWizardOptions2014(9)
  }
  return choice.options ? [...choice.options] : []
}

export function featureChoiceOptionLabelsRu(
  choice: FeatureChoiceDef,
): Record<string, string> | undefined {
  if (
    choice.options_from === 'cleric_arcane_mastery_wizard_6' ||
    choice.options_from === 'cleric_arcane_mastery_wizard_7' ||
    choice.options_from === 'cleric_arcane_mastery_wizard_8' ||
    choice.options_from === 'cleric_arcane_mastery_wizard_9'
  ) {
    return { ...CLERIC_ARCANE_MASTERY_SPELL_LABELS_RU_2014 }
  }
  return choice.option_labels_ru
}

/** Drop options the class level has not opened yet (Hill/Storm runes before 7). */
export function choiceOptionsAtLevel(
  choice: FeatureChoiceDef,
  classLevel: number,
  rulesEdition?: string | null,
): string[] {
  const level = Math.floor(classLevel)
  return resolveFeatureChoiceOptions(choice, rulesEdition).filter((id) => {
    const min = choice.option_min_level?.[id]
    return min == null || min <= level
  })
}

export function resourceIsUnlimited(
  resource: FeatureResource | undefined,
  classLevel: number,
): boolean {
  const at = resource?.unlimited_from_level
  return typeof at === 'number' && Math.floor(classLevel) >= at
}

export function resolveChoiceMaxPicks(
  choice: FeatureChoiceDef,
  classLevel: number,
): number {
  if (!choice.max_picks_by_level) {
    return choice.max_picks != null ? Math.max(1, choice.max_picks) : 1
  }
  let best = choice.max_picks != null ? Math.max(1, choice.max_picks) : 1
  for (const [lvlRaw, value] of Object.entries(choice.max_picks_by_level)) {
    const lvl = Number(lvlRaw)
    if (!Number.isFinite(lvl) || lvl > classLevel) continue
    if (value > best) best = value
  }
  return Math.max(1, best)
}

export function slotSpendHasDice(def: FeatureSlotSpendDef): boolean {
  return typeof def.dice_base === 'number'
}

export function slotSpendDiceCount(def: FeatureSlotSpendDef, slotLevel: number): number {
  if (!slotSpendHasDice(def)) return 0
  const lvl = Math.max(def.min_slot, Math.min(def.max_slot, Math.floor(slotLevel)))
  const dice =
    (def.dice_base ?? 0) + (def.dice_per_slot_above ?? 0) * (lvl - def.min_slot)
  return Math.min(def.dice_cap ?? dice, Math.max(1, dice))
}

export function parseClassFeaturesFromCatalogData(
  data: Record<string, unknown> | null | undefined,
): ClassFeatureDef[] {
  return asFeatureList(data?.features)
}

export function localFeaturePack(classSlug: string | null | undefined): FeaturePack | null {
  if (!classSlug) return null
  return LOCAL_PACKS[classSlug] ?? null
}

function resolveScaleValue(scale: FeatureScale | undefined, classLevel: number): string | null {
  if (!scale) return null
  if (scale.formula === 'half_class_level') {
    const amount = Math.floor(Math.max(0, classLevel) / 2)
    const text = Object.values(scale.by_level)[0]
    return text ? `${amount} ${text}` : String(amount)
  }
  let best: string | null = null
  let bestLevel = 0
  for (const [lvlRaw, value] of Object.entries(scale.by_level)) {
    const lvl = Number(lvlRaw)
    if (!Number.isFinite(lvl) || lvl > classLevel) continue
    if (lvl >= bestLevel) {
      bestLevel = lvl
      best = value
    }
  }
  return best
}

function parseFeatureResource(resourceRaw: Record<string, unknown> | null): FeatureResource | undefined {
  if (!resourceRaw) return undefined
  const hasUses = typeof resourceRaw.uses === 'number'
  const usesFrom =
    resourceRaw.uses_from === 'twice_proficiency_bonus'
      ? 'twice_proficiency_bonus'
      : resourceRaw.uses_from === 'proficiency_bonus'
        ? 'proficiency_bonus'
        : resourceRaw.uses_from === 'one_plus_ability_modifier'
          ? 'one_plus_ability_modifier'
          : resourceRaw.uses_from === 'ability_modifier'
            ? 'ability_modifier'
            : resourceRaw.uses_from === 'twice_class_level_plus_ability'
              ? 'twice_class_level_plus_ability'
              : resourceRaw.uses_from === 'class_level'
                ? 'class_level'
                : resourceRaw.uses_from === 'fixed'
                  ? 'fixed'
                  : undefined
  if (
    !hasUses &&
    usesFrom !== 'proficiency_bonus' &&
    usesFrom !== 'twice_proficiency_bonus' &&
    usesFrom !== 'ability_modifier' &&
    usesFrom !== 'one_plus_ability_modifier' &&
    usesFrom !== 'twice_class_level_plus_ability' &&
    usesFrom !== 'class_level'
  ) {
    return undefined
  }

  const abilityRaw = resourceRaw.ability
  const ability: AbilityScoreKey | undefined =
    abilityRaw === 'str' ||
    abilityRaw === 'dex' ||
    abilityRaw === 'con' ||
    abilityRaw === 'int' ||
    abilityRaw === 'wis' ||
    abilityRaw === 'cha'
      ? abilityRaw
      : undefined

  const linkedRaw =
    resourceRaw.linked_spend && typeof resourceRaw.linked_spend === 'object'
      ? (resourceRaw.linked_spend as Record<string, unknown>)
      : null
  const recoverRaw =
    resourceRaw.recover_one && typeof resourceRaw.recover_one === 'object'
      ? (resourceRaw.recover_one as Record<string, unknown>)
      : null

  return {
    uses: hasUses ? (resourceRaw.uses as number) : 0,
    uses_from: usesFrom,
    ability,
    ...(resourceRaw.per_use_cap === 'half_class_level'
      ? { per_use_cap: 'half_class_level' as const }
      : {}),
    recharge:
      resourceRaw.recharge === 'short_rest' ||
      resourceRaw.recharge === 'long_rest' ||
      resourceRaw.recharge === 'dawn' ||
      resourceRaw.recharge === 'manual'
        ? resourceRaw.recharge
        : 'long_rest',
    scale_uses:
      resourceRaw.scale_uses && typeof resourceRaw.scale_uses === 'object'
        ? Object.fromEntries(
            Object.entries(resourceRaw.scale_uses as Record<string, unknown>).filter(
              (e): e is [string, number] => typeof e[1] === 'number',
            ),
          )
        : undefined,
    pool_id: typeof resourceRaw.pool_id === 'string' ? resourceRaw.pool_id : undefined,
    pool_name_ru:
      typeof resourceRaw.pool_name_ru === 'string' ? resourceRaw.pool_name_ru : undefined,
    alt_pools: Array.isArray(resourceRaw.alt_pools)
      ? resourceRaw.alt_pools.flatMap((row) => {
          if (!row || typeof row !== 'object') return []
          const alt = row as Record<string, unknown>
          if (typeof alt.pool_id !== 'string' || typeof alt.pool_name_ru !== 'string') return []
          return [
            {
              pool_id: alt.pool_id,
              pool_name_ru: alt.pool_name_ru,
              uses: typeof alt.uses === 'number' ? Math.max(1, Math.floor(alt.uses)) : 1,
            },
          ]
        })
      : undefined,
    track: resourceRaw.track === 'stock' ? 'stock' : resourceRaw.track === 'spend' ? 'spend' : undefined,
    spend_cost:
      typeof resourceRaw.spend_cost === 'number'
        ? Math.max(1, Math.floor(resourceRaw.spend_cost))
        : undefined,
    show_on_hot: resourceRaw.show_on_hot === true,
    linked_spend:
      linkedRaw && typeof linkedRaw.pool_id === 'string'
        ? {
            pool_id: linkedRaw.pool_id,
            label_ru:
              typeof linkedRaw.label_ru === 'string'
                ? linkedRaw.label_ru
                : 'сжечь частицу души',
            mode: linkedRaw.mode === 'spend' ? 'spend' : 'stock',
            amount:
              typeof linkedRaw.amount === 'number'
                ? Math.max(1, Math.floor(linkedRaw.amount))
                : undefined,
            amount_max:
              typeof linkedRaw.amount_max === 'number'
                ? Math.max(1, Math.floor(linkedRaw.amount_max))
                : undefined,
          }
        : undefined,
    recover_one:
      recoverRaw && typeof recoverRaw.label_ru === 'string'
        ? {
            label_ru: recoverRaw.label_ru,
            recharge:
              recoverRaw.recharge === 'long_rest' ? 'long_rest' : 'short_rest',
          }
        : undefined,
    grant_one_on_initiative_if_empty: Boolean(
      resourceRaw.grant_one_on_initiative_if_empty,
    ),
    grant_amount_on_initiative_if_empty:
      typeof resourceRaw.grant_amount_on_initiative_if_empty === 'number'
        ? Math.max(1, Math.floor(resourceRaw.grant_amount_on_initiative_if_empty))
        : undefined,
    grant_stock_on_long_rest_if_empty: Boolean(
      resourceRaw.grant_stock_on_long_rest_if_empty,
    ),
    stock_gain_label_ru:
      typeof resourceRaw.stock_gain_label_ru === 'string'
        ? resourceRaw.stock_gain_label_ru
        : undefined,
    stock_spend_label_ru:
      typeof resourceRaw.stock_spend_label_ru === 'string'
        ? resourceRaw.stock_spend_label_ru
        : undefined,
    unlimited_from_level:
      typeof resourceRaw.unlimited_from_level === 'number'
        ? Math.max(1, Math.floor(resourceRaw.unlimited_from_level))
        : undefined,
    success_lock: (() => {
      const raw =
        resourceRaw.success_lock && typeof resourceRaw.success_lock === 'object'
          ? (resourceRaw.success_lock as Record<string, unknown>)
          : null
      if (!raw || typeof raw.label_ru !== 'string') return undefined
      return {
        label_ru: raw.label_ru,
        recharge: 'manual' as const,
      }
    })(),
    failure_spend_label_ru:
      typeof resourceRaw.failure_spend_label_ru === 'string'
        ? resourceRaw.failure_spend_label_ru
        : undefined,
    blocked_while_heavy_armor: Boolean(resourceRaw.blocked_while_heavy_armor),
  }
}

function resolveResourceUses(
  resource: FeatureResource | undefined,
  classLevel: number,
  proficiencyBonus?: number,
  abilities?: Partial<Record<AbilityScoreKey, number>>,
): number | null {
  if (!resource) return null
  if (resource.uses_from === 'proficiency_bonus') {
    return typeof proficiencyBonus === 'number'
      ? Math.max(0, Math.floor(proficiencyBonus))
      : null
  }
  if (resource.uses_from === 'twice_proficiency_bonus') {
    return typeof proficiencyBonus === 'number'
      ? Math.max(0, Math.floor(proficiencyBonus) * 2)
      : null
  }
  if (resource.uses_from === 'ability_modifier') {
    const key = resource.ability ?? 'wis'
    const score = abilities?.[key]
    if (typeof score !== 'number') return Math.max(1, resource.uses || 1)
    return Math.max(1, abilityModifierFromScore(score))
  }
  if (resource.uses_from === 'one_plus_ability_modifier') {
    const key = resource.ability ?? 'cha'
    const score = abilities?.[key]
    if (typeof score !== 'number') return Math.max(1, resource.uses || 1)
    return Math.max(1, 1 + abilityModifierFromScore(score))
  }
  if (resource.uses_from === 'twice_class_level_plus_ability') {
    const key = resource.ability ?? 'int'
    const score = abilities?.[key]
    const mod = typeof score === 'number' ? abilityModifierFromScore(score) : 0
    return Math.max(0, classLevel * 2 + mod)
  }
  if (resource.uses_from === 'twice_ability_modifier_min_2') {
    const key = resource.ability ?? 'int'
    const score = abilities?.[key]
    const mod = typeof score === 'number' ? abilityModifierFromScore(score) : 0
    return Math.max(2, 2 * mod)
  }
  if (resource.uses_from === 'class_level') {
    return Math.max(0, Math.floor(classLevel))
  }
  let uses = resource.uses
  if (resource.scale_uses) {
    for (const [lvlRaw, value] of Object.entries(resource.scale_uses)) {
      const lvl = Number(lvlRaw)
      if (!Number.isFinite(lvl) || lvl > classLevel) continue
      if (value > uses) uses = value
    }
  }
  return uses
}

export function proficiencyBonusForTotalLevel(totalLevel: number): number {
  return 2 + Math.floor((Math.max(totalLevel, 1) - 1) / 4)
}

const CLASS_NAME_TO_SLUG: Record<string, string> = {
  barbarian: 'barbarian',
  варвар: 'barbarian',
  rogue: 'rogue',
  плут: 'rogue',
  fighter: 'fighter',
  воин: 'fighter',
  боец: 'fighter',
  monk: 'monk',
  монах: 'monk',
  cleric: 'cleric',
  жрец: 'cleric',
  paladin: 'paladin',
  паладин: 'paladin',
  ranger: 'ranger',
  следопыт: 'ranger',
  sorcerer: 'sorcerer',
  чародей: 'sorcerer',
  warlock: 'warlock',
  колдун: 'warlock',
  bard: 'bard',
  бард: 'bard',
  druid: 'druid',
  друид: 'druid',
  wizard: 'wizard',
  волшебник: 'wizard',
  artificer: 'artificer',
  изобретатель: 'artificer',
  артефактор: 'artificer',
}

export function resolveClassFeatureSlug(className: string): string | null {
  const key = className.trim().toLowerCase()
  if (!key) return null
  return CLASS_NAME_TO_SLUG[key] ?? null
}

const SUBCLASS_NAME_TO_SLUG: Record<string, string> = {
  thief: 'thief',
  вор: 'thief',
  assassin: 'assassin',
  убийца: 'assassin',
  arcane_trickster: 'arcane_trickster',
  'мистический ловкач': 'arcane_trickster',
  'мистический плут': 'arcane_trickster',
  'арканный плут': 'arcane_trickster',
  'чародейский плут': 'arcane_trickster',
  'arcane trickster': 'arcane_trickster',
  phantom: 'phantom',
  фантом: 'phantom',
  soulknife: 'soulknife',
  'клинок души': 'soulknife',
  battle_master: 'battle_master',
  'мастер боевых искусств': 'battle_master',
  'боевой мастер': 'battle_master',
  path_of_the_berserker: 'path_of_the_berserker',
  berserker: 'path_of_the_berserker',
  берсерк: 'path_of_the_berserker',
  'путь берсерка': 'path_of_the_berserker',
  path_of_the_totem_warrior: 'path_of_the_totem_warrior',
  totem_warrior: 'path_of_the_totem_warrior',
  'тотемный воин': 'path_of_the_totem_warrior',
  'путь тотемного воина': 'path_of_the_totem_warrior',
  way_of_the_open_hand: 'way_of_the_open_hand',
  'открытая ладонь': 'way_of_the_open_hand',
  'путь открытой ладони': 'way_of_the_open_hand',
  way_of_shadow: 'way_of_shadow',
  тень: 'way_of_shadow',
  'путь тени': 'way_of_shadow',
  way_of_the_four_elements: 'way_of_the_four_elements',
  'четыре стихии': 'way_of_the_four_elements',
  'путь четырёх стихий': 'way_of_the_four_elements',
  'путь четырех стихий': 'way_of_the_four_elements',
  knowledge_domain: 'knowledge_domain',
  'домен знания': 'knowledge_domain',
  life_domain: 'life_domain',
  'домен жизни': 'life_domain',
  light_domain: 'light_domain',
  'домен света': 'light_domain',
  nature_domain: 'nature_domain',
  'домен природы': 'nature_domain',
  tempest_domain: 'tempest_domain',
  'домен бури': 'tempest_domain',
  trickery_domain: 'trickery_domain',
  'домен обмана': 'trickery_domain',
  war_domain: 'war_domain',
  'домен войны': 'war_domain',
  death_domain: 'death_domain',
  'домен смерти': 'death_domain',
  arcana_domain: 'arcana_domain',
  'домен тайной магии': 'arcana_domain',
  'домен магии': 'arcana_domain',
  forge_domain: 'forge_domain',
  // Catalog seed uses «Домен кузни»; older sheets may say «кузницы».
  'домен кузницы': 'forge_domain',
  'домен кузни': 'forge_domain',
  кузни: 'forge_domain',
  'forge domain': 'forge_domain',
  grave_domain: 'grave_domain',
  'домен могилы': 'grave_domain',
  order_domain: 'order_domain',
  'домен порядка': 'order_domain',
  peace_domain: 'peace_domain',
  'домен мира': 'peace_domain',
  twilight_domain: 'twilight_domain',
  'домен сумерек': 'twilight_domain',
  oath_of_devotion: 'oath_of_devotion',
  'клятва преданности': 'oath_of_devotion',
  преданность: 'oath_of_devotion',
  oath_of_the_ancients: 'oath_of_the_ancients',
  'клятва древних': 'oath_of_the_ancients',
  древних: 'oath_of_the_ancients',
  oath_of_vengeance: 'oath_of_vengeance',
  'клятва мести': 'oath_of_vengeance',
  мести: 'oath_of_vengeance',
  oathbreaker: 'oathbreaker',
  клятвопреступник: 'oathbreaker',
  oath_of_the_crown: 'oath_of_the_crown',
  'клятва короны': 'oath_of_the_crown',
  короны: 'oath_of_the_crown',
  oath_of_conquest: 'oath_of_conquest',
  'клятва покорения': 'oath_of_conquest',
  покорения: 'oath_of_conquest',
  oath_of_redemption: 'oath_of_redemption',
  'клятва искупления': 'oath_of_redemption',
  искупления: 'oath_of_redemption',
  oath_of_glory: 'oath_of_glory',
  'клятва славы': 'oath_of_glory',
  славы: 'oath_of_glory',
  oath_of_the_watchers: 'oath_of_the_watchers',
  'клятва смотрителей': 'oath_of_the_watchers',
  смотрителей: 'oath_of_the_watchers',
  hunter: 'hunter',
  охотник: 'hunter',
  beast_master: 'beast_master',
  'повелитель зверей': 'beast_master',
  gloom_stalker: 'gloom_stalker',
  'сумрачный охотник': 'gloom_stalker',
  horizon_walker: 'horizon_walker',
  'странник горизонта': 'horizon_walker',
  monster_slayer: 'monster_slayer',
  'истребитель чудовищ': 'monster_slayer',
  fey_wanderer: 'fey_wanderer',
  'странник фей': 'fey_wanderer',
  swarmkeeper: 'swarmkeeper',
  'хранитель роя': 'swarmkeeper',
  drakewarden: 'drakewarden',
  'хранитель дрейка': 'drakewarden',
  draconic_bloodline: 'draconic_bloodline',
  'драконья кровь': 'draconic_bloodline',
  'драконья родословная': 'draconic_bloodline',
  'наследие драконьей крови': 'draconic_bloodline',
  'наследие драконьей родословной': 'draconic_bloodline',
  wild_magic: 'wild_magic',
  'дикая магия': 'wild_magic',
  storm_sorcery: 'storm_sorcery',
  'магия бури': 'storm_sorcery',
  divine_soul: 'divine_soul',
  'божественная душа': 'divine_soul',
  shadow_magic: 'shadow_magic',
  'магия тени': 'shadow_magic',
  'теневая магия': 'shadow_magic',
  aberrant_mind: 'aberrant_mind',
  'аберрантный разум': 'aberrant_mind',
  clockwork_soul: 'clockwork_soul',
  'душа часового механизма': 'clockwork_soul',
  'заводная душа': 'clockwork_soul',
  lunar_sorcery: 'lunar_sorcery',
  'лунная магия': 'lunar_sorcery',
  'лунное чародейство': 'lunar_sorcery',
  the_archfey: 'the_archfey',
  архифея: 'the_archfey',
  the_fiend: 'the_fiend',
  исчадие: 'the_fiend',
  the_great_old_one: 'the_great_old_one',
  'старший': 'the_great_old_one',
  'великий древний': 'the_great_old_one',
  the_undying: 'the_undying',
  бессмертный: 'the_undying',
  the_celestial: 'the_celestial',
  небожитель: 'the_celestial',
  the_hexblade: 'the_hexblade',
  хексблейд: 'the_hexblade',
  the_fathomless: 'the_fathomless',
  бездонный: 'the_fathomless',
  the_genie: 'the_genie',
  джинн: 'the_genie',
  гений: 'the_genie',
  the_undead: 'the_undead',
  нежить: 'the_undead',
  college_of_lore: 'college_of_lore',
  'коллегия знаний': 'college_of_lore',
  college_of_valor: 'college_of_valor',
  'коллегия доблести': 'college_of_valor',
  college_of_glamour: 'college_of_glamour',
  'коллегия очарования': 'college_of_glamour',
  college_of_swords: 'college_of_swords',
  'коллегия мечей': 'college_of_swords',
  college_of_whispers: 'college_of_whispers',
  'коллегия шёпотов': 'college_of_whispers',
  'коллегия шепотов': 'college_of_whispers',
  college_of_eloquence: 'college_of_eloquence',
  'коллегия красноречия': 'college_of_eloquence',
  college_of_creation: 'college_of_creation',
  'коллегия созидания': 'college_of_creation',
  college_of_spirits: 'college_of_spirits',
  'коллегия духов': 'college_of_spirits',
  circle_of_the_land: 'circle_of_the_land',
  'круг земли': 'circle_of_the_land',
  circle_of_the_moon: 'circle_of_the_moon',
  'круг луны': 'circle_of_the_moon',
  circle_of_dreams: 'circle_of_dreams',
  'круг снов': 'circle_of_dreams',
  circle_of_the_shepherd: 'circle_of_the_shepherd',
  'круг пастыря': 'circle_of_the_shepherd',
  circle_of_spores: 'circle_of_spores',
  'круг спор': 'circle_of_spores',
  circle_of_stars: 'circle_of_stars',
  'круг звёзд': 'circle_of_stars',
  'круг звезд': 'circle_of_stars',
  circle_of_wildfire: 'circle_of_wildfire',
  'круг дикого огня': 'circle_of_wildfire',
  school_of_abjuration: 'school_of_abjuration',
  'школа ограждения': 'school_of_abjuration',
  school_of_conjuration: 'school_of_conjuration',
  'школа вызова': 'school_of_conjuration',
  school_of_divination: 'school_of_divination',
  'школа прорицания': 'school_of_divination',
  school_of_enchantment: 'school_of_enchantment',
  'школа очарования': 'school_of_enchantment',
  school_of_evocation: 'school_of_evocation',
  'школа воплощения': 'school_of_evocation',
  school_of_illusion: 'school_of_illusion',
  'школа иллюзии': 'school_of_illusion',
  school_of_necromancy: 'school_of_necromancy',
  'школа некромантии': 'school_of_necromancy',
  school_of_transmutation: 'school_of_transmutation',
  'школа преобразования': 'school_of_transmutation',
  bladesinging: 'bladesinging',
  'песнь клинка': 'bladesinging',
  war_magic: 'war_magic',
  'военная магия': 'war_magic',
  order_of_scribes: 'order_of_scribes',
  'орден писцов': 'order_of_scribes',
  alchemist: 'alchemist',
  алхимик: 'alchemist',
  artillerist: 'artillerist',
  артиллерист: 'artillerist',
  battle_smith: 'battle_smith',
  'боевой кузнец': 'battle_smith',
  armorer: 'armorer',
  бронник: 'armorer',
  // Fighter (remaining)
  champion: 'champion',
  чемпион: 'champion',
  eldritch_knight: 'eldritch_knight',
  'eldritch knight': 'eldritch_knight',
  'мистический рыцарь': 'eldritch_knight',
  'эльдрический рыцарь': 'eldritch_knight',
  'рыцарь-колдун': 'eldritch_knight',
  purple_dragon_knight: 'purple_dragon_knight',
  'рыцарь пурпурного дракона': 'purple_dragon_knight',
  banneret: 'purple_dragon_knight',
  arcane_archer: 'arcane_archer',
  'мистический лучник': 'arcane_archer',
  cavalier: 'cavalier',
  кавалерист: 'cavalier',
  samurai: 'samurai',
  самурай: 'samurai',
  echo_knight: 'echo_knight',
  'рыцарь эха': 'echo_knight',
  psi_warrior: 'psi_warrior',
  'пси-воин': 'psi_warrior',
  rune_knight: 'rune_knight',
  'рунный рыцарь': 'rune_knight',
  // Barbarian paths
  path_of_the_battlerager: 'path_of_the_battlerager',
  'путь яростного бойца': 'path_of_the_battlerager',
  battlerager: 'path_of_the_battlerager',
  path_of_the_ancestral_guardian: 'path_of_the_ancestral_guardian',
  'путь предка-хранителя': 'path_of_the_ancestral_guardian',
  path_of_the_storm_herald: 'path_of_the_storm_herald',
  'путь герольда бури': 'path_of_the_storm_herald',
  'путь герольда шторма': 'path_of_the_storm_herald',
  path_of_the_zealot: 'path_of_the_zealot',
  'путь фанатика': 'path_of_the_zealot',
  path_of_the_beast: 'path_of_the_beast',
  'путь зверя': 'path_of_the_beast',
  path_of_wild_magic: 'path_of_wild_magic',
  'путь дикой магии': 'path_of_wild_magic',
  path_of_the_giant: 'path_of_the_giant',
  'путь великана': 'path_of_the_giant',
  // Monk traditions
  way_of_the_long_death: 'way_of_the_long_death',
  'путь долгой смерти': 'way_of_the_long_death',
  way_of_the_sun_soul: 'way_of_the_sun_soul',
  'путь солнечной души': 'way_of_the_sun_soul',
  way_of_the_drunken_master: 'way_of_the_drunken_master',
  'путь пьяного мастера': 'way_of_the_drunken_master',
  way_of_the_kensei: 'way_of_the_kensei',
  'путь кэнсэя': 'way_of_the_kensei',
  way_of_mercy: 'way_of_mercy',
  'путь милосердия': 'way_of_mercy',
  way_of_the_astral_self: 'way_of_the_astral_self',
  'путь астрального я': 'way_of_the_astral_self',
  way_of_the_ascendant_dragon: 'way_of_the_ascendant_dragon',
  'путь вознёсшегося дракона': 'way_of_the_ascendant_dragon',
  'путь вознесшегося дракона': 'way_of_the_ascendant_dragon',
  // Rogue
  mastermind: 'mastermind',
  кукловод: 'mastermind',
  swashbuckler: 'swashbuckler',
  сорвиголова: 'swashbuckler',
  inquisitive: 'inquisitive',
  сыщик: 'inquisitive',
  scout: 'scout',
  скаут: 'scout',
  // Wizard dunamancy
  chronurgy_magic: 'chronurgy_magic',
  хронургия: 'chronurgy_magic',
  'магия хронургии': 'chronurgy_magic',
  'chronurgy magic': 'chronurgy_magic',
  graviturgy_magic: 'graviturgy_magic',
  гравитургия: 'graviturgy_magic',
  'магия гравитургии': 'graviturgy_magic',
  'graviturgy magic': 'graviturgy_magic',
}

const KNOWN_SUBCLASS_SLUGS = new Set([
  'thief',
  'assassin',
  'arcane_trickster',
  'phantom',
  'soulknife',
  'mastermind',
  'swashbuckler',
  'inquisitive',
  'scout',
  'battle_master',
  'champion',
  'eldritch_knight',
  'purple_dragon_knight',
  'arcane_archer',
  'cavalier',
  'samurai',
  'echo_knight',
  'psi_warrior',
  'rune_knight',
  'path_of_the_berserker',
  'path_of_the_totem_warrior',
  'path_of_the_battlerager',
  'path_of_the_ancestral_guardian',
  'path_of_the_storm_herald',
  'path_of_the_zealot',
  'path_of_the_beast',
  'path_of_wild_magic',
  'path_of_the_giant',
  'way_of_the_open_hand',
  'way_of_shadow',
  'way_of_the_four_elements',
  'way_of_the_long_death',
  'way_of_the_sun_soul',
  'way_of_the_drunken_master',
  'way_of_the_kensei',
  'way_of_mercy',
  'way_of_the_astral_self',
  'way_of_the_ascendant_dragon',
  'knowledge_domain',
  'life_domain',
  'light_domain',
  'nature_domain',
  'tempest_domain',
  'trickery_domain',
  'war_domain',
  'death_domain',
  'arcana_domain',
  'forge_domain',
  'grave_domain',
  'order_domain',
  'peace_domain',
  'twilight_domain',
  'oath_of_devotion',
  'oath_of_the_ancients',
  'oath_of_vengeance',
  'oathbreaker',
  'oath_of_the_crown',
  'oath_of_conquest',
  'oath_of_redemption',
  'oath_of_glory',
  'oath_of_the_watchers',
  'hunter',
  'beast_master',
  'gloom_stalker',
  'horizon_walker',
  'monster_slayer',
  'fey_wanderer',
  'swarmkeeper',
  'drakewarden',
  'draconic_bloodline',
  'wild_magic',
  'storm_sorcery',
  'divine_soul',
  'shadow_magic',
  'aberrant_mind',
  'clockwork_soul',
  'lunar_sorcery',
  'the_archfey',
  'the_fiend',
  'the_great_old_one',
  'the_undying',
  'the_celestial',
  'the_hexblade',
  'the_fathomless',
  'the_genie',
  'the_undead',
  'college_of_lore',
  'college_of_valor',
  'college_of_glamour',
  'college_of_swords',
  'college_of_whispers',
  'college_of_eloquence',
  'college_of_creation',
  'college_of_spirits',
  'circle_of_the_land',
  'circle_of_the_moon',
  'circle_of_dreams',
  'circle_of_the_shepherd',
  'circle_of_spores',
  'circle_of_stars',
  'circle_of_wildfire',
  'school_of_abjuration',
  'school_of_conjuration',
  'school_of_divination',
  'school_of_enchantment',
  'school_of_evocation',
  'school_of_illusion',
  'school_of_necromancy',
  'school_of_transmutation',
  'bladesinging',
  'war_magic',
  'order_of_scribes',
  'chronurgy_magic',
  'graviturgy_magic',
  'alchemist',
  'artillerist',
  'battle_smith',
  'armorer',
])

export function resolveSubclassFeatureSlug(input: string): string | null {
  const key = input.trim().toLowerCase()
  if (!key) return null
  if (SUBCLASS_NAME_TO_SLUG[key]) return SUBCLASS_NAME_TO_SLUG[key]
  if (KNOWN_SUBCLASS_SLUGS.has(key)) return key
  return null
}

/** Subclass slug from a sheet / create row (`subclass_name` and/or `subclass_catalog_id`). */
export function resolveSubclassSlugFromClassRow(
  row: Pick<ClassLevelEntry, 'subclass_name' | 'subclass_catalog_id'>,
): string | null {
  const catalogKey = (row.subclass_catalog_id ?? '').trim()
  const fromName = resolveSubclassFeatureSlug(row.subclass_name)
  const fromCatalog = catalogKey ? resolveSubclassFeatureSlug(catalogKey) : null
  const catalog2024 = /^[a-z][a-z0-9-]*__[a-z0-9-]+$/i.test(catalogKey) ? catalogKey : ''
  return (
    catalog2024 ||
    fromName ||
    fromCatalog ||
    (/^[a-z][a-z0-9_]*$/i.test(catalogKey) ? catalogKey : null)
  )
}

/** Auxiliary pool id for recover_one (1× per rest). */
export function recoverPoolId(poolId: string): string {
  return `${poolId}__recover`
}

/** Optional watermark when archetype was swapped with «только будущие уровни». */
export type SubclassUnlockTransition = {
  mode: 'future_only'
  changedAtClassLevel: number
  previousSlug: string
  previousNameRu?: string
}

export function unlockFeaturesForClasses(input: {
  classes: ClassLevelEntry[]
  /** Total character level — for proficiency-scaled resources. */
  characterLevel?: number
  /** Ability scores — for uses_from: ability_modifier. */
  abilities?: Partial<Record<AbilityScoreKey, number>>
  /** classEntryId → subclass slug from grant/catalog */
  subclassSlugByEntryId?: Record<string, string | null | undefined>
  /** classEntryId → future_only transition (legacy slug ≤ watermark). */
  subclassTransitionByEntryId?: Record<string, SubclassUnlockTransition | null | undefined>
  classFeaturesByEntryId?: Record<string, ClassFeatureDef[]>
  subclassFeaturesByEntryId?: Record<string, ClassFeatureDef[]>
}): UnlockedFeature[] {
  const unlocked: UnlockedFeature[] = []
  const totalLevel =
    input.characterLevel ??
    input.classes.reduce((sum, row) => sum + Math.max(0, Math.floor(row.level)), 0)
  const pb = proficiencyBonusForTotalLevel(totalLevel)
  const abilities = input.abilities

  for (const row of input.classes) {
    if (!row.name.trim() || row.level <= 0) continue
    const classLevel = Math.min(20, Math.max(1, Math.floor(row.level)))
    const classSlug = resolveClassFeatureSlug(row.name)
    const pack = localFeaturePack(classSlug)

    const classFeatures =
      input.classFeaturesByEntryId?.[row.id] ?? pack?.features ?? []

    for (const feature of classFeatures) {
      if (feature.level > classLevel) continue
      if (classSlug === 'paladin' && !shouldShowPaladin2014Feature(feature.id)) continue
      unlocked.push({
        ...feature,
        classEntryId: row.id,
        className: row.name.trim(),
        classLevel,
        source: 'class',
        subclassSlug: null,
        subclassName: null,
        scaleValue: resolveScaleValue(feature.scale, classLevel),
        resourceUses: resolveResourceUses(feature.resource, classLevel, pb, abilities),
      })
    }

    const hasSubclass = Boolean(row.subclass_name.trim() || row.subclass_catalog_id)
    if (!hasSubclass) continue

    const catalogKey = (row.subclass_catalog_id ?? '').trim()
    const activeSlug =
      input.subclassSlugByEntryId?.[row.id] ||
      resolveSubclassFeatureSlug(row.subclass_name) ||
      (catalogKey ? resolveSubclassFeatureSlug(catalogKey) : null) ||
      (/^[a-z][a-z0-9_]*$/i.test(catalogKey) ? catalogKey : null) ||
      null
    const transition = input.subclassTransitionByEntryId?.[row.id]
    const futureOnly =
      transition?.mode === 'future_only' &&
      Number.isFinite(transition.changedAtClassLevel) &&
      transition.changedAtClassLevel >= 1

    const pushSubclassFeatures = (
      features: ClassFeatureDef[],
      subclassSlug: string | null,
      subclassName: string | null,
      levelOk: (level: number) => boolean,
    ) => {
      for (const feature of features) {
        if (feature.level > classLevel) continue
        if (!levelOk(feature.level)) continue
        unlocked.push({
          ...feature,
          classEntryId: row.id,
          className: row.name.trim(),
          classLevel,
          source: 'subclass',
          subclassSlug,
          subclassName,
          scaleValue: resolveScaleValue(feature.scale, classLevel),
          resourceUses: resolveResourceUses(feature.resource, classLevel, pb, abilities),
        })
      }
    }

    if (futureOnly && transition) {
      const watermark = Math.min(20, Math.floor(transition.changedAtClassLevel))
      const previousSlug =
        resolveSubclassFeatureSlug(transition.previousSlug) ||
        transition.previousSlug.trim() ||
        null
      const previousFeatures =
        previousSlug && pack ? pack.subclasses[previousSlug] ?? [] : []
      pushSubclassFeatures(
        previousFeatures,
        previousSlug,
        transition.previousNameRu?.trim() || previousSlug,
        (level) => level <= watermark,
      )
      const activeFeatures =
        input.subclassFeaturesByEntryId?.[row.id] ??
        (activeSlug && pack ? pack.subclasses[activeSlug] ?? [] : [])
      pushSubclassFeatures(
        activeFeatures,
        activeSlug,
        row.subclass_name.trim() || null,
        (level) => level > watermark,
      )
    } else {
      const subclassFeatures =
        input.subclassFeaturesByEntryId?.[row.id] ??
        (activeSlug && pack ? pack.subclasses[activeSlug] ?? [] : [])
      pushSubclassFeatures(
        subclassFeatures,
        activeSlug,
        row.subclass_name.trim() || null,
        () => true,
      )
    }
  }

  unlocked.sort((a, b) => {
    if (a.classEntryId !== b.classEntryId) {
      return a.className.localeCompare(b.className, 'ru')
    }
    if (a.level !== b.level) return a.level - b.level
    if (a.source !== b.source) return a.source === 'class' ? -1 : 1
    return a.name_ru.localeCompare(b.name_ru, 'ru')
  })

  return unlocked
}

/** Subclass feature ids with level > minLevel (exclusive) for pick clearing. */
export function listSubclassFeatureIdsAboveLevel(input: {
  className: string
  subclassSlug: string | null | undefined
  minLevel: number
}): string[] {
  const classSlug = resolveClassFeatureSlug(input.className)
  const pack = localFeaturePack(classSlug)
  const subclassSlug =
    (input.subclassSlug && resolveSubclassFeatureSlug(input.subclassSlug)) ||
    input.subclassSlug?.trim() ||
    null
  if (!pack || !subclassSlug) return []
  const features = pack.subclasses[subclassSlug] ?? []
  return features
    .filter((feature) => feature.level > input.minLevel)
    .map((feature) => feature.id)
}

export function kindLabelRu(kind: FeatureKind): string {
  if (kind === 'action') return 'Действие'
  if (kind === 'bonus') return 'Бонусное'
  if (kind === 'reaction') return 'Реакция'
  if (kind === 'resource') return 'Ресурс'
  return 'Пассив'
}

/** Glance/meta badge for Tasha-style optional class features. */
export function optionalFeatureBadgeRu(feature: {
  optional?: boolean
  source_book?: string
}): string | null {
  if (!feature.optional) return null
  if (feature.source_book === 'tcoe') return 'TCE · опционально'
  return 'опционально'
}

/** Book badge on feature / tradition cards (FTD, SCAG, …). */
export function featureGlanceBookBadgeRu(feature: {
  optional?: boolean
  source_book?: string
}): string | null {
  const optional = optionalFeatureBadgeRu(feature)
  if (optional) return optional
  if (!feature.source_book?.trim()) return null
  return catalogSourceLabelRu(feature.source_book) ?? feature.source_book.trim().toUpperCase()
}
