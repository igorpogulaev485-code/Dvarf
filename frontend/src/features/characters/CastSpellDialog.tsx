import { useEffect, useMemo, useState } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import { itemCastSlotLevel } from './itemSpellCast'
import {
  findDualCastSiblings,
  resolveSpellCastStats,
  type SpellCastProfile,
} from '../../shared/dnd/castProfiles'
import type { FormulaVars } from '../../shared/dnd/formulas'
import {
  formatSpellComponents,
  resolveCastEffectSummary,
  damageTypeChoiceLabels,
  spellOffersDamageTypeChoice,
  spellSchoolLabelRu,
  type DamageTypeChoice,
} from '../../shared/dnd/spellCatalog'
import {
  applyPotentSpellcastingToDamage2024,
  isPotentSpellcastingCantrip2024,
} from '../../shared/dnd/cleric2024Features'
import {
  discipleOfLifeBonus2014,
  isDiscipleOfLifeHealingSpell2014,
} from '../../shared/dnd/cleric2014Features'
import {
  applyBlessedStrikesToCantripDamage,
  canUseBlessedStrikes,
  isBlessedStrikesClericCantrip,
} from '../../shared/dnd/o02TashaFeatures'
import {
  applyEnhancedBondToEffect,
  ENHANCED_BOND_NOTE_RU,
  spellQualifiesForEnhancedBond,
  spellRangeIsSelf,
  type EnhancedBondCastOrigin,
} from './enhancedBond'
import {
  potentSpellcastingRangeApplies2024,
  potentSpellcastingRangeText2024,
  produceFlameHurlFt2024,
} from '../../shared/dnd/druid2024Features'
import {
  availableCastSlotLevels,
  canSpendPactSlot,
  levelLabel,
  slotsRemaining,
  racialSpellAbilityLabel,
  type RacialSpellAbility,
} from '../../shared/dnd/spells'
import { canCastWizardRitualFromBook } from '../../shared/dnd/wizardSpellbook'
import { canCastPreparedSpellAsRitual, castAccessAllowsRitual } from '../../shared/dnd/ritualCasting'
import type { SheetResource } from '../../shared/dnd/rest'
import { ritualBookBlockReason } from './castWithoutSlots'
import { featureCastOffer, featureCastRemaining } from './featureCastSpend'
import { resolveCastTiming } from '../../shared/dnd/upcastDuration'
import {
  isCounterspellOrDispel,
  wizardLeveledCastGate,
} from '../../shared/dnd/wizardTradition'
import {
  counterspellAutoSucceeds,
  counterspellCheckDc,
  counterspellDispelAbilityCheckBonus,
  isCounterspellSpell,
} from '../../shared/dnd/o07Reactions'
import {
  TRANSMUTED_DAMAGE_TYPES,
  metamagicById,
  metamagicSpendCost,
} from '../../shared/dnd/sorcererMetamagic'
import {
  applyMetamagicToCastParams,
  listKnownMetamagic,
  metamagicCostLabel,
  metamagicDisableReason,
  metamagicSelectionCost,
  metamagicShortLabel,
  metamagicSpendCostForCast,
  metamagicStackOk,
  STACKABLE_METAMAGIC_IDS,
  type MetamagicCastFlags,
} from '../../shared/dnd/metamagicCast'
import {
  WORDS_OF_CREATION_SECOND_TARGET_NOTE_RU_2024,
  isWordsOfCreationSpell2024,
  resolveWordsOfCreationSpellSlug2024,
  wordsOfCreationSecondTarget2024,
} from '../../shared/dnd/bard2024Features'
import { Button, Dialog, Field, Stack, Text, ToggleChip } from '../../ui'
import { AllyTargetFields } from '../lobby/AllyTargetFields'
import { useLobbyParty, type AllyPickDemo } from '../lobby/useLobbyParty'
import { useTurnEconomy } from './TurnEconomyContext'
import {
  listCastGrantOptions,
  type SheetSpell,
  type SpellsState,
} from './spells'
import { checkSpellMaterials, type MaterialInventoryItem } from './spellMaterials'
import { bard2014MaterialFocusOk } from '../../shared/dnd/bard2014SpellFocus'
import { withBundledRules } from './alwaysPreparedSpellEnrichment'
import { artificerFocusGate } from './artificerFocus'
import { isSpellSelfFormCast } from './spellForms'
import { type BonusLine, withSpellCastBonuses } from './modifiers'
import { abilityModifier, formatModifier, type AbilityKey } from './sheetTypes'
import {
  agonizingBlastDamageBonus,
  eldritchBlastBeamCount,
  eldritchSpearRangeFt,
  formatEldritchBlastDamagePreview,
  formatEldritchSpearRangeRu,
  hasRepellingBlast,
  isEldritchBlastSpell,
  REPELLING_BLAST_HINT,
} from '../../shared/dnd/o06StylesBreathInvocations'

/**
 * Ally-target heuristics live IN this module on purpose.
 * Cross-chunk named imports of guessAppliesToAllies were mangled to the same
 * short names as locals in MinimalSheetEditor (stealth `io`), so prod cast
 * dialog never opened the lobby target picker for Щит веры / Bless / …
 */
const CAST_ALLY_NAME_RE =
  /благословен|bless|ускорен|haste|щит\s*вер|shield of faith|наставлен|указан|guidance|помощ[ьи]|подмог|\baid\b|героизм|heroism|вардинг|warding bond|вдохновен|inspiration|инфуз|infusion|бафф?|\bбаф\b|сопротивлен|\bresistance\b|скороход|longstrider|доспех[иа]?\s*мага|mage armou?r|дубов|barkskin|охраняющ|пол[её]т|\bfly\b|бесследн|pass without|улучшен[\p{L}]*\s*характерист|enhance ability|магическ[\p{L}]*\s*оруж|magic weapon|защит[аы]\s*от\s*энерг|protection from energy|т[её]мн[\p{L}]*\s*зрен|darkvision|пир\s*геро|heroes'? feast/iu
const CAST_ALLY_CATALOG_RE =
  /shield_of_faith|\bbless\b|\baid\b|\bhaste\b|\bheroism\b|warding_bond|\bguidance\b|\bresistance\b|beacon_of_hope|enhance_ability|longstrider|mage_armou?r|barkskin|fly|pass_without_trace|magic_weapon|protection_from_energy|darkvision|heroes_feast|protection_from_poison|freedom_of_movement|death_ward/i
const CAST_MULTI_TARGET_RE = /благословен|bless|помощ[ьи]|подмог|\baid\b|пир\s*геро|heroes'? feast/i
const CAST_MULTI_CATALOG_RE = /\bbless\b|\baid\b|heroes_feast/i

function castSpellAppliesToAllies(spell: SheetSpell): boolean {
  if (spell.applies_to_allies === true) return true
  const catalog = String(spell.catalog_id ?? '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
  if (catalog && CAST_ALLY_CATALOG_RE.test(catalog)) return true
  const name = String(spell.name ?? '').trim()
  return Boolean(name) && CAST_ALLY_NAME_RE.test(name)
}

function castSpellAllyTargetCount(spell: SheetSpell): number {
  if (typeof spell.ally_target_count === 'number' && spell.ally_target_count >= 1) {
    return Math.min(6, Math.floor(spell.ally_target_count))
  }
  const catalog = String(spell.catalog_id ?? '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
  if (catalog && CAST_MULTI_CATALOG_RE.test(catalog)) return 3
  const name = String(spell.name ?? '').trim()
  if (name && CAST_MULTI_TARGET_RE.test(name)) return 3
  return 1
}

/** §2.8 — путь расхода до подтверждения каста. */
function castPathRestLabel(input: {
  kind: 'slot' | 'pact' | 'grant' | 'ritual'
  level?: number
  grantLabel?: string
  reset?: 'short' | 'long'
}): string {
  if (input.kind === 'slot') {
    return `Обычная, ${input.level ?? '?'} круг — долгий отдых`
  }
  if (input.kind === 'pact') {
    return `Договор, ${input.level ?? '?'} круг — короткий отдых`
  }
  if (input.kind === 'grant') {
    const rest = input.reset === 'short' ? 'короткий отдых' : 'длинный отдых'
    return `Заряд · ${input.grantLabel?.trim() || 'Грант'} — ${rest}`
  }
  return 'Ритуал · без ячейки'
}

function dualSourceLabel(
  row: SheetSpell,
  profiles: SpellCastProfile[],
): string {
  const slug = row.class_slug?.trim().toLowerCase() || ''
  if (slug) {
    const hit = profiles.find((p) => p.slug === slug)
    if (hit) return hit.labelRu
  }
  return row.prepare_source_label?.trim() || row.class_slug?.trim() || '—'
}

export type CastChoice = {
  usePact: boolean
  slotLevel: number
  /** Ritual: no slot / pact spent (PHB +10 min). */
  ritual?: boolean
  /** Invocation at will: no slot, repeatable. */
  atWill?: boolean
  /** Feature charge or ki, not a spell slot. */
  useFeature?: boolean
  /** Total ki spent when casting via feature_spend (elemental upcast). */
  featureKiCost?: number
  /** Spend race/feat/artifact grant free-cast charge instead of a slot. */
  useGrant?: boolean
  /** Which sheet row's grant_cast to spend (sibling race/gear row ok). */
  grantSpellId?: string | null
  /** When material is consumed — whether to decrement inventory. */
  consumeMaterial?: boolean
  /** Inventory item id to consume (cheapest sufficient). */
  consumeItemId?: string | null
  /**
   * Polymorph / Shapechange / True Polymorph:
   * self → open form picker; other → spend only, no self_form card.
   */
  selfFormTarget?: 'self' | 'other'
  /** Выбранные цели (себя и/или союзники), без пустых слотов */
  allyTargetIds?: string[]
  /** Flame Strike: which damage type grows on upcast. */
  damageChoice?: 'first' | 'second'
  /** Order domain: this enchantment is cast as a bonus action. */
  embodimentOfLaw?: boolean
  /** Spell Mastery: base-level cast without a slot, only while prepared. */
  useMastery?: boolean
  /** War Magic: this counterspell or dispel magic ended a spell. */
  powerSurge?: boolean
  lobbyId?: string | null
  /** Item pool or spell scroll: do not spend a spell slot. */
  noSlot?: boolean
  itemResourceId?: string | null
  itemChargeCost?: number
  scrollItemId?: string | null
  /**
   * B-02: optional buff variant — ability (enhance_ability), damage type
   * (protection_from_energy / elemental_weapon), warm|cold (fire_shield), …
   */
  buffOption?: string | null
  /** T-02 Э8: метамагия «Ускоренное заклинание» — каст как бонусное. */
  quickened?: boolean
  /** O-01: TCE «Ищущее заклинание» — 2 очка, переброс к20 при промахе атакой. */
  seeking?: boolean
  /** O-01: TCE «Преобразованное заклинание» — новый тип урона из списка. */
  transmutedType?: string | null
  /** MAG-01: full metamagic flags applied to this cast. */
  metamagic?: MetamagicCastFlags
  /** O-02: Магическое вдохновение — добавить кость BI к урону/лечению одной цели. */
  magicalInspiration?: boolean
  /** O-02 TCE Blessed Strikes: +1к8 излучением к урону заговора (раз в ход). */
  blessedStrikes?: boolean
  /**
   * TCE Enhanced Bond: origin of a non-self spell while wildfire spirit is out.
   * Default `self` when omitted.
   */
  castOrigin?: EnhancedBondCastOrigin
}

type CastSpellDialogProps = {
  open: boolean
  spell: SheetSpell | null
  spells: SpellsState
  /** Inventory snapshot for costly / fallback free components. */
  inventoryItems: MaterialInventoryItem[]
  /** Total character level — cantrip scaling 1/5/11/17. */
  characterLevel: number
  /** Нужен для выбора союзников из лобби этого персонажа. */
  characterId?: string
  /**
   * Wizard: ritual casting requires the spell in the physical spellbook (PHB).
   * When true, ritual path is gated by canCastWizardRitualFromBook.
   */
  wizardRitualFromBook?: boolean
  busy?: boolean
  /** Превью без API */
  allyDemo?: AllyPickDemo | null
  /** M3: resolve DC/attack from class association. */
  abilities?: Record<AbilityKey, number> | null
  proficiencyBonus?: number
  castProfiles?: SpellCastProfile[] | null
  modifiers?: BonusLine[]
  formulaVars?: FormulaVars
  /**
   * When dual-cast siblings exist, parent can switch the active sheet row.
   * Dialog still owns the picker UI.
   */
  onSelectSpellVariant?: (spell: SheetSpell) => void
  onConfirm: (choice: CastChoice) => void
  onClose: () => void
  /** K14: open Rest when no free slots (inline recovery). */
  onRequestRest?: () => void
  /** K14: reset warlock pact used → 0 without leaving cast sheet. */
  onRestorePact?: () => void
  /** Armorer: worn body armor is an artificer focus. */
  arcaneArmor?: boolean
  /** Artillerist: a held wand, staff or rod is the Arcane Firearm. */
  arcaneFirearm?: boolean
  /** Inventory ids that currently bear this character's infusions. */
  infusedItemIds?: string[]
  /** Sheet spell ids chosen for Spell Mastery. */
  masterySpellIds?: string[]
  /** War Wizard can gain a power surge from a successful counterspell or dispel. */
  offerPowerSurge?: boolean
  /** Order domain Embodiment of the Law charges still available. */
  embodimentRemaining?: number
  /** Order domain Voice of Authority is on the sheet. */
  voiceOfAuthority?: boolean
  /** Draconic Elemental Affinity: +CHA on one roll of this damage type. */
  elementalAffinity?: { damageType: string; amount: number } | null
  /** O-06: выбранные воззвания колдуна. */
  knownInvocationIds?: string[]
  /** Warlock class level — EB beams / Eldritch Spear 2024. */
  warlockLevel?: number
  /** Bard class level — Words of Creation second target (2024 L20). */
  bardLevel?: number
  /** 2014 bard: subclass slug (college_of_swords, …) for weapon focus. */
  bardSubclassSlug?: string | null
  /** Tool names on the sheet (musical instruments). */
  identityToolNames?: string[]
  /** 2024 Cleric Potent Spellcasting: +Wis to cleric cantrip damage (0 = off). */
  potentSpellcastingBonus?: number
  /** Class that holds Potent Spellcasting (cleric by default, druid for Elemental Fury). */
  potentSpellcastingClass?: 'cleric' | 'druid'
  /** 2024 Druid L15 Potent Spellcasting: +ft to druid cantrip range (0 = off). */
  potentSpellcastingRangeBonusFt?: number
  /**
   * TCE Blessed Strikes (2014 optional): +1d8 radiant once/turn on cleric cantrip damage.
   * Pass the rider when the feature is active for play; dialog gates once/turn via turnEconomy.
   */
  blessedStrikesCantrip?: { dice: string; type: string; label: string } | null
  /** Life domain Disciple of Life unlocked (2014 PHB). */
  discipleOfLifeActive?: boolean
  /** Feature / ki pools, for cards that do not spend a spell slot. */
  resources?: SheetResource[]
  /** T-02: выбранные варианты метамагии чародея (id из sorcererMetamagic). */
  metamagicIds?: string[]
  /** MAG-01: metamagic pre-selected on the combat row. */
  initialMetamagicId?: string | null
  /** O-02: у кастера есть «Магическое вдохновение» и книга Таши вкл. */
  magicalInspirationAvailable?: boolean
  /**
   * TCE Wildfire Enhanced Bond: feature unlocked and spirit active.
   * Dialog auto-adds +1к8 to fire/heal casts and offers origin chips.
   */
  enhancedBondActive?: boolean
  rulesEdition?: string | null
  sorcererLevel?: number
  innateSorceryActive?: boolean
  /**
   * 2024 Wild Shape (Beast Spells / Moon circle): free non-consumed M may be cast
   * without a focus, pouch, or the component itself.
   */
  waiveFreeMaterialComponents?: boolean
  /**
   * Spell scroll: these numbers replace the character's attack and DC.
   * Item bonuses from the sheet are not added.
   */
  statLock?: { saveDc: number; attackBonus: number } | null
  scrollItemId?: string | null
}

export function CastSpellDialog({
  open,
  spell,
  spells,
  inventoryItems,
  characterLevel,
  characterId,
  wizardRitualFromBook = false,
  busy = false,
  allyDemo = null,
  abilities = null,
  proficiencyBonus = 2,
  castProfiles = null,
  modifiers = [],
  formulaVars = {},
  onSelectSpellVariant,
  onConfirm,
  onClose,
  onRequestRest,
  onRestorePact,
  arcaneArmor = false,
  arcaneFirearm = false,
  infusedItemIds = [],
  masterySpellIds = [],
  offerPowerSurge = false,
  embodimentRemaining = 0,
  voiceOfAuthority = false,
  elementalAffinity = null,
  knownInvocationIds = [],
  warlockLevel,
  bardLevel = 0,
  bardSubclassSlug = null,
  identityToolNames = [],
  potentSpellcastingBonus = 0,
  potentSpellcastingClass = 'cleric',
  potentSpellcastingRangeBonusFt = 0,
  blessedStrikesCantrip = null,
  discipleOfLifeActive = false,
  resources,
  metamagicIds = [],
  initialMetamagicId = null,
  magicalInspirationAvailable = false,
  enhancedBondActive = false,
  rulesEdition = '2014',
  waiveFreeMaterialComponents = false,
  sorcererLevel = 1,
  innateSorceryActive = false,
  statLock = null,
  scrollItemId = null,
}: CastSpellDialogProps) {
  const itemCast = spell?.item_cast ?? null
  const borne = Boolean(itemCast || statLock)
  const [chargeCount, setChargeCount] = useState(1)
  useEffect(() => {
    setChargeCount(Math.max(1, itemCast?.charges ?? 1))
  }, [spell?.id, itemCast?.charges])
  const isCantrip = spell != null && spell.level <= 0
  const spellLevel = spell?.level ?? 0
  const dualOptions = useMemo(
    () => (spell ? findDualCastSiblings(spells.known, spell) : []),
    [spell, spells.known],
  )
  const wizardRitualGate = useMemo(() => {
    if (!wizardRitualFromBook || !spell || isCantrip || !spell.ritual) {
      return { ok: true, message: '' }
    }
    return canCastWizardRitualFromBook({
      spell,
      book: spells.wizard_spellbook,
    })
  }, [wizardRitualFromBook, spell, isCantrip, spells.wizard_spellbook])
  const bookGate =
    wizardRitualFromBook && spell && !isCantrip
      ? wizardLeveledCastGate(spell)
      : { slot: true, ritualOnly: false, message: '' }
  const ritualByClass = canCastPreparedSpellAsRitual({
    ritual: Boolean(spell?.ritual),
    level: spellLevel,
    classSlug: spell?.class_slug,
    casterSlugs: (castProfiles ?? []).map((row) => row.slug),
  })
  const grantedRitual = castAccessAllowsRitual(spell?.cast_access)
  const ritualOnly = spell?.cast_access === 'ritual_only'
  const atWill = spell?.cast_access === 'at_will'
  const featureOffer = featureCastOffer(spell)
  const featureLeft = featureCastRemaining(resources, spell)
  const bookBlock = spell ? ritualBookBlockReason(spells, spell) : null
  const pactOnly = Boolean(spell?.pact_only)
  const showRegularSlots =
    bookGate.slot && !ritualOnly && !atWill && !featureOffer && !pactOnly
  const isRitual = Boolean(
    spell?.ritual &&
      !isCantrip &&
      !atWill &&
      !featureOffer &&
      !bookBlock &&
      (grantedRitual ||
        (wizardRitualGate.ok &&
          (bookGate.slot || bookGate.ritualOnly) &&
          (wizardRitualFromBook || ritualByClass))),
  )
  const masteryAvailable = Boolean(
    spell &&
      bookGate.slot &&
      spell.prepared &&
      masterySpellIds.includes(spell.id),
  )
  const powerSurgeOffer = Boolean(offerPowerSurge && spell && isCounterspellOrDispel(spell))
  const ritualBlockedReason =
    wizardRitualFromBook && spell?.ritual && !isCantrip && !wizardRitualGate.ok
      ? wizardRitualGate.message
      : null
  const grantOptions = useMemo(
    () => (spell && !isCantrip ? listCastGrantOptions(spell, spells.known) : []),
    [spell, isCantrip, spells.known],
  )
  const grantAvailable = grantOptions.filter((row) => row.remaining > 0)
  const slotLevels =
    spell && !isCantrip && showRegularSlots
      ? availableCastSlotLevels(spells.slots, spellLevel)
      : []
  const pactOk =
    spell != null &&
    !isCantrip &&
    !ritualOnly &&
    !atWill &&
    !featureOffer &&
    canSpendPactSlot(spells.pact_slots, spellLevel)
  const hasSlotPath = pactOk || slotLevels.length > 0
  const [usePact, setUsePact] = useState(false)
  const [useRitual, setUseRitual] = useState(false)
  const [useGrant, setUseGrant] = useState(false)
  const [grantSpellId, setGrantSpellId] = useState<string | null>(null)
  const [slotLevel, setSlotLevel] = useState(1)
  /** Counterspell / Dispel Magic: level of the spell being opposed (sets check DC). */
  const [opposedSpellLevel, setOpposedSpellLevel] = useState(3)
  const [damageChoice, setDamageChoice] = useState<DamageTypeChoice>('first')
  const [consumeMaterial, setConsumeMaterial] = useState(true)
  /** COMP-01: player confirms costly M component is on hand when inventory has no match. */
  const [haveMaterial, setHaveMaterial] = useState(false)
  const [selfFormTarget, setSelfFormTarget] = useState<'self' | 'other'>('self')
  const [useMastery, setUseMastery] = useState(false)
  const [useFeature, setUseFeature] = useState(false)
  const [featureKiTotal, setFeatureKiTotal] = useState(1)
  const [powerSurge, setPowerSurge] = useState(false)
  const [useEmbodiment, setUseEmbodiment] = useState(false)
  const [useQuickened, setUseQuickened] = useState(false)
  const [useSeeking, setUseSeeking] = useState(false)
  const [useTransmuted, setUseTransmuted] = useState(false)
  const [useCareful, setUseCareful] = useState(false)
  const [useDistant, setUseDistant] = useState(false)
  const [useEmpowered, setUseEmpowered] = useState(false)
  const [useExtended, setUseExtended] = useState(false)
  const [useHeightened, setUseHeightened] = useState(false)
  const [useSubtle, setUseSubtle] = useState(false)
  const [useTwinned, setUseTwinned] = useState(false)
  const [useMagicalInspiration, setUseMagicalInspiration] = useState(false)
  const [castOrigin, setCastOrigin] = useState<EnhancedBondCastOrigin>('self')
  const [metamagicOpen, setMetamagicOpen] = useState(false)
  const [transmutedType, setTransmutedType] = useState<string>('cold')
  const [buffOption, setBuffOption] = useState<string>('str')
  const isTransformSelf = spell != null && isSpellSelfFormCast(spell)
  const catalogSlug = String(spell?.catalog_id ?? '')
    .trim()
    .toLowerCase()
    .replace(/-/g, '_')
  const needsAbilityOption =
    /enhance_ability|улучшен[\p{L}]*\s*характерист/iu.test(catalogSlug) ||
    /улучшен[\p{L}]*\s*характерист/iu.test(spell?.name ?? '') ||
    /hex$|^сглаз/iu.test(catalogSlug) ||
    /^сглаз/iu.test(spell?.name ?? '')
  const needsEnergyOption =
    /protection_from_energy|защит[аы]\s*от\s*энерг/iu.test(catalogSlug) ||
    /защит[аы]\s*от\s*энерг/iu.test(spell?.name ?? '') ||
    /absorb_elements|поглощен[\p{L}]*\s*стих/iu.test(catalogSlug) ||
    /поглощен[\p{L}]*\s*стих/iu.test(spell?.name ?? '') ||
    /elemental_weapon|стихийн[\p{L}]*\s*оруж/iu.test(catalogSlug) ||
    /стихийн[\p{L}]*\s*оруж/iu.test(spell?.name ?? '')
  const needsSpiritShroudOption =
    /spirit_shroud|покров\s*дух/iu.test(catalogSlug) ||
    /покров\s*дух/iu.test(spell?.name ?? '')
  const needsCeremonyOption =
    (/ceremony|церемони/iu.test(catalogSlug) || /церемони/iu.test(spell?.name ?? '')) &&
    !/венчан|wedding/iu.test(spell?.name ?? '')
  const needsFireShieldOption =
    /fire_shield|огненн[\p{L}]*\s*щит/iu.test(catalogSlug) ||
    /огненн[\p{L}]*\s*щит/iu.test(spell?.name ?? '')

  const appliesToAllies = Boolean(spell && castSpellAppliesToAllies(spell))
  const wordsSpellSlug = spell ? resolveWordsOfCreationSpellSlug2024(spell) : ''
  const wordsOfCreationSecond =
    String(rulesEdition ?? '2014') === '2024' &&
    wordsOfCreationSecondTarget2024({
      bardLevel,
      spellSlug: wordsSpellSlug,
    }).available &&
    isWordsOfCreationSpell2024(wordsSpellSlug)
  /** Показываем блок целей всегда для ally-баффов: в лобби — select, иначе подсказка. */
  const showTargets = appliesToAllies || wordsOfCreationSecond
  const targetCount = Math.max(
    wordsOfCreationSecond ? 2 : 1,
    Math.min(6, spell ? castSpellAllyTargetCount(spell) : 1),
  )
  const [targetSlots, setTargetSlots] = useState<string[]>(() =>
    Array.from({ length: targetCount }, () => ''),
  )
  const party = useLobbyParty(showTargets ? characterId : undefined, allyDemo)
  const turnEco = useTurnEconomy()
  /** T-01: в активном бою цели союзников — из контракта S-04, не второй список. */
  const allyOptions =
    showTargets && turnEco?.combatActive && turnEco.targets.length > 0
      ? turnEco.targets
          .filter((t) => t.is_ally)
          .map((t) => ({
            character_id: t.kind === 'pc' ? t.ref_id : t.id,
            character_name: t.name,
            isSelf: Boolean(characterId && t.kind === 'pc' && t.ref_id === characterId),
          }))
      : party.options

  const rulesSpell = useMemo(
    () => (spell ? withBundledRules(spell) : null),
    [spell],
  )
  const materialText = rulesSpell?.components?.m
  const focusGate = useMemo(() => {
    const classSlug =
      rulesSpell?.class_slug ||
      (castProfiles?.length === 1 ? castProfiles[0]?.slug : null)
    return artificerFocusGate({
      classSlug,
      material: materialText,
      items: inventoryItems,
      arcaneArmor,
      arcaneFirearm,
      infusedItemIds: new Set(infusedItemIds),
    })
  }, [
    rulesSpell,
    materialText,
    inventoryItems,
    arcaneArmor,
    arcaneFirearm,
    infusedItemIds,
    castProfiles,
  ])

  const materialCheck = useMemo(() => {
    const classSlug =
      castProfiles?.find((row) => /bard|бард/i.test(row.slug || row.labelRu || ''))?.slug ??
      (bardLevel && bardLevel > 0 ? 'bard' : null)
  const bardFocusOk =
    classSlug === 'bard' || (bardLevel ?? 0) > 0
      ? bard2014MaterialFocusOk({
          classSlug: 'bard',
          subclassSlug: bardSubclassSlug,
          material: materialText,
          items: inventoryItems,
          toolNames: identityToolNames ?? [],
        })
      : false
    return checkSpellMaterials({
      material: materialText,
      flags: {
        has_spell_focus: Boolean(spells.has_spell_focus),
        has_component_pouch: Boolean(spells.has_component_pouch),
      },
      items: inventoryItems,
      bardMaterialFocusOk: bardFocusOk,
    })
  }, [
    materialText,
    spells.has_spell_focus,
    spells.has_component_pouch,
    inventoryItems,
    castProfiles,
    bardLevel,
    bardSubclassSlug,
    identityToolNames,
  ])

  useEffect(() => {
    if (!open) return
    setConsumeMaterial(true)
    setHaveMaterial(false)
    setUseQuickened(false)
    setUseSeeking(false)
    setUseTransmuted(false)
    setUseCareful(false)
    setUseDistant(false)
    setUseEmpowered(false)
    setUseExtended(false)
    setUseHeightened(false)
    setUseSubtle(false)
    setUseTwinned(false)
    setCastOrigin('self')
    setTransmutedType('cold')
    const seed = (initialMetamagicId ?? '').trim()
    if (seed === 'quickened') setUseQuickened(true)
    else if (seed === 'seeking') setUseSeeking(true)
    else if (seed === 'transmuted') setUseTransmuted(true)
    else if (seed === 'careful') setUseCareful(true)
    else if (seed === 'distant') setUseDistant(true)
    else if (seed === 'empowered') setUseEmpowered(true)
    else if (seed === 'extended') setUseExtended(true)
    else if (seed === 'heightened') setUseHeightened(true)
    else if (seed === 'subtle') setUseSubtle(true)
    else if (seed === 'twinned') setUseTwinned(true)
    setTargetSlots(Array.from({ length: targetCount }, () => ''))
  }, [open, spell?.id, targetCount, initialMetamagicId])

  useEffect(() => {
    if (!spell || isCantrip) {
      setUseRitual(false)
      setUseGrant(false)
      setGrantSpellId(null)
      setSelfFormTarget('self')
      return
    }
    setSelfFormTarget('self')
    setUseMastery(false)
    setPowerSurge(false)
    if (atWill) {
      setUseGrant(false)
      setGrantSpellId(null)
      setUsePact(false)
      setUseRitual(false)
      setUseFeature(false)
      setUseMastery(false)
      return
    }
    if (featureOffer) {
      setUseGrant(false)
      setGrantSpellId(null)
      setUsePact(false)
      setUseRitual(false)
      setUseFeature(true)
      setFeatureKiTotal(featureOffer.cost)
      setUseMastery(false)
      return
    }
    if (bookGate.ritualOnly || ritualOnly) {
      setUseGrant(false)
      setGrantSpellId(null)
      setUsePact(false)
      setUseRitual(true)
      setUseFeature(false)
      return
    }
    // Prefer first available grant; else slots/pact; else ritual.
    if (grantAvailable.length > 0) {
      setUseGrant(true)
      setGrantSpellId(grantAvailable[0]!.spellId)
      setUseRitual(false)
      setUsePact(false)
      setSlotLevel(spellLevel)
      return
    }
    if (hasSlotPath) {
      setUseGrant(false)
      setGrantSpellId(null)
      setUseRitual(false)
      if (pactOk) {
        setUsePact(true)
        setSlotLevel(spells.pact_slots?.level ?? spellLevel)
      } else {
        setUsePact(false)
        setSlotLevel(slotLevels[0] ?? spellLevel)
      }
      return
    }
    setUseGrant(false)
    setGrantSpellId(null)
    setUsePact(false)
    setUseRitual(isRitual)
    setSlotLevel(spellLevel)
    if (spell && isCounterspellOrDispel(spell)) {
      setOpposedSpellLevel(Math.max(1, spellLevel))
    }
  }, [
    spell?.id,
    spell?.name,
    spellLevel,
    isCantrip,
    isRitual,
    grantAvailable.map((row) => `${row.spellId}:${row.remaining}`).join('|'),
    hasSlotPath,
    pactOk,
    slotLevels.join(','),
    spells.pact_slots?.level,
    bookGate.ritualOnly,
    atWill,
    ritualOnly,
    featureOffer?.label,
    featureOffer?.cost,
  ])

  const selectedGrant = useMemo(
    () => grantOptions.find((row) => row.spellId === grantSpellId) ?? null,
    [grantOptions, grantSpellId],
  )
  const grantOk = Boolean(useGrant && selectedGrant && selectedGrant.remaining > 0)

  const effectiveSlotLevel = useMemo(() => {
    if (!spell || isCantrip || useRitual || useGrant) return spell?.level ?? 0
    if (usePact && spells.pact_slots) return spells.pact_slots.level
    if (slotLevels.includes(slotLevel)) return slotLevel
    return slotLevels[0] ?? spellLevel
  }, [
    spell,
    isCantrip,
    useRitual,
    useGrant,
    usePact,
    spells.pact_slots,
    slotLevel,
    slotLevels,
    spellLevel,
  ])

  const castSlot = itemCast
    ? itemCastSlotLevel(
        itemCast,
        itemCast.chargePerLevel ? chargeCount : Math.max(itemCast.charges, itemCast.castLevel > 0 ? itemCast.charges : 0),
      )
    : statLock
      ? spellLevel
      : effectiveSlotLevel

  const castEffect = useMemo(() => {
    if (!rulesSpell) return { effect: '', scaled: false, lines: [] as string[] }
    const resolved = abilities
      ? resolveSpellCastStats({
          spell: rulesSpell,
          profiles: castProfiles ?? [],
          abilityModFor: (ability: RacialSpellAbility) =>
            abilityModifier(abilities[ability]),
          proficiencyBonus,
          fallbackAbility: spells.casting_ability,
        })
      : null
    const chaMod = abilities ? abilityModifier(abilities.cha) : 0
    const isEb = isEldritchBlastSpell({
      name: rulesSpell.name ?? spell?.name,
      catalogId: spell?.catalog_id,
      slug: (rulesSpell as { slug?: string }).slug,
    })
    const agonizing = agonizingBlastDamageBonus({
      knownInvocationIds,
      chaMod,
      spellName: rulesSpell.name ?? spell?.name,
      catalogId: spell?.catalog_id,
      slug: (rulesSpell as { slug?: string }).slug,
    })
    const affinity =
      agonizing !== 0
        ? { damageType: 'силовое поле', amount: agonizing }
        : elementalAffinity
    const slotForLife = castSlot || rulesSpell.level
    const discipleBonus =
      discipleOfLifeActive &&
      rulesEdition === '2014' &&
      isDiscipleOfLifeHealingSpell2014(
        {
          ...rulesSpell,
          catalog_id: spell?.catalog_id,
          slug: (rulesSpell as { slug?: string }).slug ?? spell?.catalog_id,
          name: rulesSpell.name ?? spell?.name,
        },
        slotForLife,
      )
        ? discipleOfLifeBonus2014(slotForLife)
        : 0
    const summary = resolveCastEffectSummary(rulesSpell, {
      characterLevel,
      slotLevel: slotForLife,
      spellMod: resolved?.ability ? abilityModifier(abilities![resolved.ability]) : null,
      spellModLabel: resolved?.ability
        ? racialSpellAbilityLabel(resolved.ability)
        : null,
      damageChoice,
      affinity,
      discipleOfLifeBonus: discipleBonus,
    })
    const withBlessed = (base: typeof summary) => {
      if (
        !blessedStrikesCantrip ||
        !spell ||
        !isBlessedStrikesClericCantrip({
          level: rulesSpell.level,
          class_slug: spell.class_slug,
        }) ||
        (turnEco != null && !canUseBlessedStrikes(turnEco.turnEconomy))
      ) {
        return base
      }
      const effect = applyBlessedStrikesToCantripDamage(base.effect, blessedStrikesCantrip)
      if (effect === base.effect) return base
      return {
        ...base,
        effect,
        scaled: true,
        lines: base.lines.map((line) => (line === base.effect ? effect : line)),
      }
    }
    const withBond = (base: typeof summary) => {
      if (!enhancedBondActive || !spell) return base
      const qualifies = spellQualifiesForEnhancedBond({
        name: rulesSpell.name ?? spell.name,
        effect: base.effect,
        damage: typeof rulesSpell.damage === 'string' ? rulesSpell.damage : null,
        description: spell.description,
        attack_or_save: spell.attack_or_save,
      })
      if (!qualifies || !base.effect.trim()) return base
      const effect = applyEnhancedBondToEffect(base.effect)
      if (effect === base.effect) return base
      return {
        ...base,
        effect,
        scaled: true,
        lines: [
          ...base.lines.map((line) => (line === base.effect ? effect : line)),
          ENHANCED_BOND_NOTE_RU,
        ],
      }
    }
    if (!isEb) {
      if (
        potentSpellcastingBonus > 0 &&
        spell &&
        isPotentSpellcastingCantrip2024(
          { level: rulesSpell.level, class_slug: spell.class_slug },
          potentSpellcastingClass,
        )
      ) {
        const effect = applyPotentSpellcastingToDamage2024(summary.effect, potentSpellcastingBonus)
        return withBond(
          withBlessed({
            ...summary,
            effect,
            lines: summary.lines.map((line) => (line === summary.effect ? effect : line)),
          }),
        )
      }
      return withBond(withBlessed(summary))
    }
    const beamLevel =
      rulesEdition === '2024' && warlockLevel != null && warlockLevel > 0
        ? warlockLevel
        : characterLevel
    const beams = eldritchBlastBeamCount(beamLevel)
    const preview = formatEldritchBlastDamagePreview({
      characterLevel: beamLevel,
      chaMod,
      hasAgonizing: agonizing !== 0,
    })
    const lines = [...summary.lines]
    if (beams > 1) {
      lines.unshift(preview)
    } else if (agonizing !== 0) {
      lines.unshift(preview)
    }
    const spearFt = eldritchSpearRangeFt({
      knownInvocationIds,
      warlockLevel: warlockLevel ?? characterLevel,
      rulesEdition,
    })
    if (spearFt != null) {
      lines.push(
        `Мистическое копьё: дальность ${formatEldritchSpearRangeRu(spearFt)}` +
          (rulesEdition === '2024' ? ' (база +30×ур. колдуна)' : ' (300 фт)'),
      )
    }
    if (hasRepellingBlast(knownInvocationIds)) {
      lines.push(REPELLING_BLAST_HINT)
    }
    return withBond(
      withBlessed({
        effect: beams > 1 || agonizing !== 0 ? preview : summary.effect || preview,
        scaled: summary.scaled || beams > 1 || agonizing !== 0 || spearFt != null,
        lines,
      }),
    )
  }, [
    rulesSpell,
    spell,
    characterLevel,
    warlockLevel,
    rulesEdition,
    castSlot,
    damageChoice,
    elementalAffinity,
    knownInvocationIds,
    potentSpellcastingBonus,
    potentSpellcastingClass,
    blessedStrikesCantrip,
    discipleOfLifeActive,
    enhancedBondActive,
    turnEco,
    rulesEdition,
    abilities,
    castProfiles,
    proficiencyBonus,
    spells.casting_ability,
  ])

  const blessedStrikesFragment = blessedStrikesCantrip
    ? `${blessedStrikesCantrip.dice.replace(/[dD]/g, 'к')} ${blessedStrikesCantrip.type}`
    : ''
  const blessedStrikesApplies = Boolean(
    blessedStrikesFragment && castEffect.effect.includes(blessedStrikesFragment),
  )
  const enhancedBondApplies = Boolean(
    enhancedBondActive &&
      spell &&
      spellQualifiesForEnhancedBond({
        name: spell.name,
        effect: castEffect.effect,
        damage: typeof rulesSpell?.damage === 'string' ? rulesSpell.damage : null,
        description: spell.description,
        attack_or_save: spell.attack_or_save,
      }) &&
      /\+?\s*1\s*[кk]\s*8\b/i.test(castEffect.effect),
  )

  const selectedIds = useMemo(
    () => targetSlots.filter((id) => id.trim().length > 0),
    [targetSlots],
  )
  const duplicateTarget = useMemo(() => {
    const seen = new Set<string>()
    for (const id of selectedIds) {
      if (seen.has(id)) return true
      seen.add(id)
    }
    return false
  }, [selectedIds])

  const castStats = useMemo(() => {
    if (!spell || !abilities) return null
    const resolved = resolveSpellCastStats({
      spell,
      profiles: castProfiles ?? [],
      abilityModFor: (ability: RacialSpellAbility) =>
        abilityModifier(abilities[ability]),
      proficiencyBonus,
      fallbackAbility: spells.casting_ability,
    })
    if (statLock) {
      return {
        ...resolved,
        saveDc: statLock.saveDc,
        attackBonus: statLock.attackBonus,
        sourceLabel: 'Свиток',
      }
    }
    if (resolved.saveDc == null && resolved.attackBonus == null && itemCast?.saveDc == null) {
      return null
    }
    const boosted = withSpellCastBonuses({
      baseDc: resolved.saveDc,
      baseAttack: resolved.attackBonus,
      modifiers,
      vars: formulaVars,
      classSlug: spell.class_slug ?? resolved.profile?.slug ?? null,
    })
    return {
      ...resolved,
      saveDc: itemCast?.saveDc != null ? itemCast.saveDc : boosted.dc,
      attackBonus: itemCast?.attackBonus != null ? itemCast.attackBonus : boosted.attack,
    }
  }, [
    spell,
    abilities,
    castProfiles,
    proficiencyBonus,
    spells.casting_ability,
    modifiers,
    formulaVars,
    statLock,
    itemCast,
  ])

  const reactionAbilityCheck = useMemo(() => {
    if (!spell || !isCounterspellOrDispel(spell) || !abilities || !castStats?.ability) return null
    const spellcastingMod = abilityModifier(abilities[castStats.ability])
    const checkDc = counterspellCheckDc(opposedSpellLevel)
    const checkBonus = counterspellDispelAbilityCheckBonus({
      spellcastingMod,
      proficiencyBonus,
      bardLevel,
    })
    const auto =
      isCounterspellSpell(spell) &&
      !useRitual &&
      !useGrant &&
      counterspellAutoSucceeds(effectiveSlotLevel, opposedSpellLevel)
    return { checkDc, checkBonus, auto }
  }, [
    spell,
    abilities,
    castStats?.ability,
    opposedSpellLevel,
    proficiencyBonus,
    bardLevel,
    useRitual,
    useGrant,
    effectiveSlotLevel,
  ])

  // P0: all hooks must run even when spell is null (dialog closed).
  // Early return below used to skip this useMemo → «Rendered more hooks…» → ErrorBoundary.
  const sorceryLeft = useMemo(() => {
    const pool = (resources ?? []).find(
      (row) =>
        row.id.includes('sorcery_points') ||
        /очки чародейства/i.test(row.name) ||
        /sorcery points/i.test(row.name),
    )
    return pool ? Math.max(0, pool.max - pool.used) : 0
  }, [resources])

  if (!spell) {
    return null
  }

  const freeMaterialWaived = Boolean(
    waiveFreeMaterialComponents &&
      materialCheck.requirement &&
      materialCheck.requirement.minCostGp <= 0 &&
      !/расход|поглощ|consumed|consumes/i.test(materialCheck.requirement.raw || ''),
  )
  const materialsOk =
    borne ||
    freeMaterialWaived ||
    ((materialCheck.ok || haveMaterial) && focusGate.ok)
  const chargePool = itemCast?.resourceId
    ? resources?.find((row) => row.id === itemCast.resourceId) ?? null
    : null
  const chargesLeft = chargePool ? Math.max(0, chargePool.max - chargePool.used) : 0
  const chargePickMax = itemCast?.chargePerLevel
    ? Math.max(
        itemCast.charges,
        Math.min(
          chargesLeft || itemCast.charges,
          (itemCast.maxLevel ?? 9) - itemCast.castLevel + itemCast.charges,
        ),
      )
    : itemCast?.charges ?? 1
  const pickedCharges = itemCast?.chargePerLevel
    ? Math.min(Math.max(itemCast.charges, chargeCount), chargePickMax)
    : itemCast?.charges ?? 0
  const chargeOk =
    !itemCast ||
    itemCast.charges <= 0 ||
    itemCast.resourceId == null ||
    chargesLeft >= pickedCharges
  const needsConsumeChoice = Boolean(
    materialCheck.ok &&
      materialCheck.requirement &&
      materialCheck.requirement.minCostGp > 0 &&
      materialCheck.requirement.consumed &&
      materialCheck.cheapest,
  )

  const featureOk = Boolean(featureOffer && featureLeft >= featureKiTotal)
  const canCast =
    materialsOk &&
    (borne ? chargeOk : !bookBlock) &&
    (borne ||
      isCantrip ||
      atWill ||
      (useFeature && featureOk) ||
      grantOk ||
      (useMastery && masteryAvailable) ||
      (useRitual && isRitual) ||
      (!useGrant && !useRitual && !useMastery && !useFeature && hasSlotPath && (bookGate.slot || pactOnly)))
  /** Цели необязательны; блок только при дублях в слотах */
  const targetsOk = !showTargets || !duplicateTarget
  const selectedSlot =
    !usePact && !useRitual && !useGrant
      ? spells.slots[String(effectiveSlotLevel)]
      : null
  const remaining = selectedSlot ? slotsRemaining(selectedSlot) : 0
  const pactRemaining = spells.pact_slots
    ? Math.max(0, spells.pact_slots.max - spells.pact_slots.used)
    : 0

  const isEbMeta = isEldritchBlastSpell({
    name: spell.name,
    catalogId: spell.catalog_id,
    slug: (rulesSpell as { slug?: string } | null)?.slug,
  })
  const spearRangeFt = isEbMeta
    ? eldritchSpearRangeFt({
        knownInvocationIds,
        warlockLevel: warlockLevel ?? characterLevel,
        rulesEdition,
      })
    : null
  const baseSpellRange = rulesSpell?.range || spell.range
  const offerSpiritOrigin = Boolean(
    enhancedBondActive && spell && !spellRangeIsSelf(baseSpellRange),
  )
  const potentHurlFt = produceFlameHurlFt2024({
    name: spell.name,
    slug: (rulesSpell as { slug?: string } | null | undefined)?.slug,
    catalog_id: spell.catalog_id,
  })
  const potentRangeBonusFt =
    potentSpellcastingRangeBonusFt > 0 &&
    !isEbMeta &&
    isPotentSpellcastingCantrip2024(
      { level: rulesSpell?.level ?? spell.level, class_slug: spell.class_slug },
      'druid',
    ) &&
    potentSpellcastingRangeApplies2024(
      baseSpellRange,
      potentSpellcastingRangeBonusFt,
      potentHurlFt,
    )
      ? potentSpellcastingRangeBonusFt
      : 0
  const spellRangeText =
    potentRangeBonusFt > 0
      ? potentSpellcastingRangeText2024(baseSpellRange, potentRangeBonusFt, false, potentHurlFt)
      : baseSpellRange
  const metaPartsBase = [
    rulesSpell?.casting_time || spell.casting_time,
    spearRangeFt != null ? formatEldritchSpearRangeRu(spearRangeFt) : spellRangeText,
    (rulesSpell?.duration || spell.duration)
      ? `длится ${rulesSpell?.duration || spell.duration}`
      : '',
    rulesSpell?.components ? formatSpellComponents(rulesSpell.components) : '',
    (rulesSpell?.school || spell.school)
      ? spellSchoolLabelRu(rulesSpell?.school || spell.school || '')
      : '',
    rulesSpell?.attack_or_save || spell.attack_or_save,
    castEffect.effect || rulesSpell?.damage || spell.damage,
  ].filter((part) => {
    if (!part) return false
    const t = String(part).trim()
    return t && t !== '—' && t !== '-' && t !== '–'
  })

  const showHigherLevels =
    Boolean(spell.higher_levels) &&
    !isCantrip &&
    !useRitual &&
    !useGrant &&
    effectiveSlotLevel > spell.level
  const castTiming = resolveCastTiming({
    name: spell.name,
    catalogId: spell.catalog_id,
    duration: spell.duration,
    concentration: spell.concentration,
    slotLevel: useRitual || useGrant ? spell.level : effectiveSlotLevel || spell.level,
  })
  const enchantment = /enchant|очарован/i.test(spell.school ?? '')
  const notOneAction = /бонус|реакц|мин|час|bonus|reaction|minute|hour/i.test(
    spell.casting_time ?? '',
  )
  const offerEmbodiment = Boolean(
    embodimentRemaining > 0 && enchantment && !isCantrip && !notOneAction,
  )
  const knownMetamagic =
    spell && !useRitual
      ? listKnownMetamagic(metamagicIds, { rulesEdition })
      : []
  const castingIsAction = !/бонус|реакц|мин|час|bonus|reaction|minute|hour/i.test(
    spell.casting_time ?? '',
  )
  const metaFlags: MetamagicCastFlags = {
    careful: useCareful,
    distant: useDistant,
    empowered: useEmpowered,
    extended: useExtended,
    heightened: useHeightened,
    quickened: useQuickened && castingIsAction && !useEmbodiment,
    subtle: useSubtle,
    twinned: useTwinned,
    seeking: useSeeking,
    transmutedType: useTransmuted ? transmutedType : null,
  }
  const metaSlotLevel = usePact
    ? (spells.pact_slots?.level ?? spell.level)
    : Math.max(spell.level, slotLevel)
  const metaCost = metamagicSelectionCost(metaFlags, metaSlotLevel, rulesEdition)
  const metaAffordable =
    metaCost <= sorceryLeft &&
    metamagicStackOk(metaFlags, {
      rulesEdition,
      sorcererLevel,
      innateSorceryActive,
      metamagicKnown: metamagicIds,
      spell: {
        level: spell?.level ?? spellLevel,
        casting_time: spell?.casting_time ?? '',
      },
    })
  const metaSpellSource = rulesSpell ?? spell
  const metaPreview = applyMetamagicToCastParams(
    potentRangeBonusFt > 0 ? { ...metaSpellSource, range: spellRangeText } : metaSpellSource,
    metaFlags,
    rulesEdition,
  )
  const metaActive = metaCost > 0 || Boolean(metaFlags.transmutedType)
  const metaSelectedLabels = knownMetamagic
    .filter((def) => {
      if (def.id === 'careful') return useCareful
      if (def.id === 'distant') return useDistant
      if (def.id === 'empowered') return useEmpowered
      if (def.id === 'extended') return useExtended
      if (def.id === 'heightened') return useHeightened
      if (def.id === 'quickened') return useQuickened
      if (def.id === 'subtle') return useSubtle
      if (def.id === 'twinned') return useTwinned
      if (def.id === 'seeking') return useSeeking
      if (def.id === 'transmuted') return useTransmuted
      return false
    })
    .map((def) => metamagicShortLabel(def))
  const metaParts = metaActive
    ? [
        metaPreview.casting_time,
        metaPreview.range,
        metaPreview.duration !== '—' ? `длится ${metaPreview.duration}` : '',
        metaPreview.componentsLabel !== '—'
          ? metaPreview.componentsLabel
          : rulesSpell?.components
            ? formatSpellComponents(rulesSpell.components)
            : '',
        spell.school ? spellSchoolLabelRu(spell.school) : '',
        rulesSpell?.attack_or_save || spell.attack_or_save,
        castEffect.effect || rulesSpell?.damage || spell.damage,
      ].filter(Boolean)
    : metaPartsBase
  const knowsQuickened = knownMetamagic.some((row) => row.id === 'quickened')
  const knowsSeeking = knownMetamagic.some((row) => row.id === 'seeking')
  const knowsTransmuted = knownMetamagic.some((row) => row.id === 'transmuted')
  const quickenedDef = metamagicById('quickened')
  const seekingDef = metamagicById('seeking')
  const transmutedDef = metamagicById('transmuted')
  const quickenedCost = quickenedDef ? metamagicSpendCost(quickenedDef, 1) : 2
  const seekingCost = seekingDef ? metamagicSpendCost(seekingDef, 1) : 2
  const transmutedCost = transmutedDef ? metamagicSpendCost(transmutedDef, 1) : 1
  const offerQuickened = Boolean(
    knowsQuickened &&
      castingIsAction &&
      !useRitual &&
      !useEmbodiment &&
      sorceryLeft >= quickenedCost,
  )
  const spAfterQuickened =
    offerQuickened && useQuickened ? sorceryLeft - quickenedCost : sorceryLeft
  const offerSeeking = Boolean(
    knowsSeeking && !useRitual && spAfterQuickened >= seekingCost,
  )
  const spellDamageText = String(
    spell.damage ?? (spell as { damage_type?: string }).damage_type ?? '',
  )
  const transmutable = /звук|кисл|огн|холод|электр|яд|thunder|acid|fire|cold|lightning|poison/i.test(
    spellDamageText,
  )
  const spAfterSeeking =
    offerSeeking && useSeeking ? spAfterQuickened - seekingCost : spAfterQuickened
  const offerTransmuted = Boolean(
    knowsTransmuted && !useRitual && transmutable && spAfterSeeking >= transmutedCost,
  )

  function togglePrimaryMeta(id: string, next: boolean) {
    if (!next) {
      if (id === 'careful') setUseCareful(false)
      if (id === 'distant') setUseDistant(false)
      if (id === 'extended') setUseExtended(false)
      if (id === 'heightened') setUseHeightened(false)
      if (id === 'quickened') setUseQuickened(false)
      if (id === 'subtle') setUseSubtle(false)
      if (id === 'twinned') setUseTwinned(false)
      if (id === 'transmuted') setUseTransmuted(false)
      return
    }
    setUseCareful(id === 'careful')
    setUseDistant(id === 'distant')
    setUseExtended(id === 'extended')
    setUseHeightened(id === 'heightened')
    setUseQuickened(id === 'quickened')
    setUseSubtle(id === 'subtle')
    setUseTwinned(id === 'twinned')
    setUseTransmuted(id === 'transmuted')
    if (id === 'quickened') setUseEmbodiment(false)
  }

  const grantLabel = selectedGrant?.label ?? 'Грант'
  const activeRestLabel = isCantrip
    ? null
    : useGrant && selectedGrant
      ? castPathRestLabel({
          kind: 'grant',
          grantLabel: selectedGrant.label,
          reset: selectedGrant.reset,
        })
      : atWill
        ? 'По желанию · без ячейки'
        : useFeature && featureOffer
          ? `${featureOffer.label} · ${featureKiTotal} ци`
      : useRitual
        ? castPathRestLabel({ kind: 'ritual' })
        : usePact && spells.pact_slots
          ? castPathRestLabel({
              kind: 'pact',
              level: spells.pact_slots.level,
            })
          : hasSlotPath
            ? castPathRestLabel({ kind: 'slot', level: effectiveSlotLevel })
            : null

  const primaryLabel = !materialsOk
    ? 'Нет компонента'
    : bookBlock
      ? 'Нет книги'
      : !canCast
        ? borne
          ? 'Нет зарядов'
          : featureOffer
            ? 'Нет заряда'
            : 'Нет ячеек'
      : busy
        ? 'Кастуем…'
        : useFeature && featureOffer
          ? `Каст (${featureOffer.label})`
        : useGrant
          ? `Каст (${grantLabel})`
          : useRitual
            ? 'Ритуал'
            : 'Каст'

  function clearGrant() {
    setUseGrant(false)
    setGrantSpellId(null)
  }

  return (
    <Dialog
      open={open}
      title={isCantrip ? 'Использовать заговор?' : 'Кастовать заклинание?'}
      primaryLabel={primaryLabel}
      secondaryLabel="Отмена"
      size={showTargets ? 'wide' : undefined}
      onPrimary={() => {
        if (!canCast || busy || !targetsOk) return
        onConfirm({
          useGrant: !isCantrip && grantOk && !atWill && !useFeature,
          grantSpellId: !isCantrip && grantOk && !atWill && !useFeature ? grantSpellId : null,
          ritual: !isCantrip && !useGrant && !useMastery && !atWill && !useFeature && useRitual && isRitual,
          atWill,
          useFeature: Boolean(useFeature && featureOk),
          featureKiCost:
            useFeature && featureOk ? featureKiTotal : undefined,
          useMastery: !isCantrip && useMastery && masteryAvailable,
          powerSurge: powerSurgeOffer && powerSurge,
          embodimentOfLaw: offerEmbodiment && useEmbodiment && !useRitual && !useGrant,
          // PHB 2014: metamagic applies to any spell the sorcerer casts
          // (class slot, feat/racial/item grant, feature charge) — not rituals.
          quickened: offerQuickened && useQuickened && !useRitual && metaAffordable,
          seeking: offerSeeking && useSeeking && !useRitual && metaAffordable,
          transmutedType:
            offerTransmuted && useTransmuted && !useRitual && metaAffordable
              ? transmutedType
              : null,
          metamagic:
            !useRitual && metaAffordable
              ? {
                  careful: useCareful,
                  distant: useDistant,
                  empowered: useEmpowered,
                  extended: useExtended,
                  heightened: useHeightened,
                  quickened: offerQuickened && useQuickened,
                  subtle: useSubtle,
                  twinned: useTwinned,
                  seeking: offerSeeking && useSeeking,
                  transmutedType:
                    offerTransmuted && useTransmuted ? transmutedType : null,
                }
              : undefined,
          magicalInspiration:
            magicalInspirationAvailable &&
            useMagicalInspiration &&
            !useRitual,
          blessedStrikes: blessedStrikesApplies,
          castOrigin:
            offerSpiritOrigin && castOrigin === 'spirit' ? 'spirit' : 'self',
          usePact:
            !isCantrip &&
            !useGrant &&
            !useRitual &&
            !useMastery &&
            !atWill &&
            !useFeature &&
            usePact &&
            pactOk,
          slotLevel: borne
            ? castSlot
            : isCantrip || useRitual || useGrant
              ? spellLevel
              : usePact
                ? (spells.pact_slots?.level ?? spellLevel)
                : effectiveSlotLevel,
          noSlot: borne,
          itemResourceId: itemCast?.resourceId ?? null,
          itemChargeCost: itemCast && itemCast.charges > 0 ? pickedCharges : 0,
          scrollItemId: scrollItemId ?? null,
          damageChoice,
          consumeMaterial: needsConsumeChoice ? consumeMaterial : false,
          consumeItemId:
            needsConsumeChoice && consumeMaterial
              ? materialCheck.cheapest?.item.id ?? null
              : null,
          selfFormTarget: isTransformSelf ? selfFormTarget : undefined,
          allyTargetIds: showTargets ? selectedIds : [],
          lobbyId: showTargets ? party.lobbyId : null,
          buffOption: (() => {
            if (
              !(
                needsAbilityOption ||
                needsEnergyOption ||
                needsFireShieldOption ||
                needsSpiritShroudOption ||
                needsCeremonyOption
              )
            ) {
              return null
            }
            if (
              needsCeremonyOption &&
              !['dedication', 'coming_of_age', 'wedding'].includes(buffOption)
            ) {
              return 'dedication'
            }
            if (
              needsSpiritShroudOption &&
              !['radiant', 'necrotic', 'cold'].includes(buffOption)
            ) {
              return 'radiant'
            }
            if (
              needsEnergyOption &&
              !['acid', 'cold', 'fire', 'lightning', 'thunder'].includes(buffOption)
            ) {
              return 'fire'
            }
            if (needsFireShieldOption && !['warm', 'cold'].includes(buffOption)) {
              return 'warm'
            }
            return buffOption
          })(),
        })
      }}
      onSecondary={onClose}
      busy={busy}
      primaryDisabled={!canCast || busy || !targetsOk}
    >
      <Stack gap={10}>
        <Text>
          <strong>{spell.name || 'Без названия'}</strong>
          {' · '}
          {levelLabel(spell.level)}
          {spell.ritual ? ' · ритуал' : ''}
          {spell.concentration ? ' · концентрация' : ''}
          {appliesToAllies ? ` · до ${targetCount} цел.` : ''}
          {spell.source_book ? ` · ${spell.source_book}` : ''}
        </Text>
        {needsAbilityOption ? (
          <div className="chip-row" role="group" aria-label="Характеристика">
            {(
              [
                ['str', 'Сила'],
                ['dex', 'Ловкость'],
                ['con', 'Телосложение'],
                ['int', 'Интеллект'],
                ['wis', 'Мудрость'],
                ['cha', 'Харизма'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`sheet-chip${buffOption === key ? ' is-on' : ''}`}
                onClick={() => setBuffOption(key)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {needsEnergyOption ? (
          <div className="chip-row" role="group" aria-label="Тип урона">
            {(
              [
                ['acid', 'кислота'],
                ['cold', 'холод'],
                ['fire', 'огонь'],
                ['lightning', 'молния'],
                ['thunder', 'звук'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`sheet-chip${buffOption === key ? ' is-on' : ''}`}
                onClick={() => setBuffOption(key)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {needsFireShieldOption ? (
          <div className="chip-row" role="group" aria-label="Огненный щит">
            <button
              type="button"
              className={`sheet-chip${buffOption === 'warm' ? ' is-on' : ''}`}
              onClick={() => setBuffOption('warm')}
            >
              Тёплый
            </button>
            <button
              type="button"
              className={`sheet-chip${buffOption === 'cold' ? ' is-on' : ''}`}
              onClick={() => setBuffOption('cold')}
            >
              Холодный
            </button>
          </div>
        ) : null}
        {needsSpiritShroudOption ? (
          <div className="chip-row" role="group" aria-label="Тип покрова духа">
            {(
              [
                ['radiant', 'излучение'],
                ['necrotic', 'некротика'],
                ['cold', 'холод'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`sheet-chip${buffOption === key ? ' is-on' : ''}`}
                onClick={() => setBuffOption(key)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {needsCeremonyOption ? (
          <div className="chip-row" role="group" aria-label="Обряд церемонии">
            {(
              [
                ['dedication', 'Посвящение'],
                ['coming_of_age', 'Становление'],
                ['wedding', 'Венчание'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`sheet-chip${buffOption === key ? ' is-on' : ''}`}
                onClick={() => setBuffOption(key)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {borne ? (
          <Stack gap={8}>
            <Text tone="muted">
              {statLock
                ? 'Свиток: Сл и атака свитка, ячейка и материальные компоненты не тратятся. После каста свиток рассыпается.'
                : itemCast?.charges
                  ? `${itemCast.itemName}: ${itemCast.chargePerLevel ? `от ${itemCast.charges} зарядов, уровень растёт с каждым` : `${pickedCharges} зарядов`}. Ячейка не тратится.`
                  : `${itemCast?.itemName ?? 'Предмет'}: без затраты зарядов. Ячейка не тратится.`}
            </Text>
            {itemCast?.chargePerLevel ? (
              <div className="chip-row">
                {Array.from(
                  { length: Math.max(1, chargePickMax - itemCast.charges + 1) },
                  (_, index) => itemCast.charges + index,
                ).map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`sheet-chip${pickedCharges === count ? ' is-on' : ''}`}
                    onClick={() => setChargeCount(count)}
                  >
                    {count} зар. · {itemCastSlotLevel(itemCast, count)} ур.
                  </button>
                ))}
              </div>
            ) : null}
          </Stack>
        ) : null}
        {dualOptions.length > 1 && onSelectSpellVariant ? (
          <div>
            <Text tone="muted">Как кастуем (класс-источник)</Text>
            <div className="chip-row cast-source-row" style={{ marginTop: 8 }}>
              {dualOptions.map((row) => {
                const selected = row.id === spell.id
                const label = dualSourceLabel(row, castProfiles ?? [])
                return (
                  <button
                    key={row.id}
                    type="button"
                    className={`sheet-chip cast-source-chip${selected ? ' is-on' : ''}`}
                    title={`Каст как ${label}`}
                    onClick={() => onSelectSpellVariant(row)}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}
        {castStats && (castStats.saveDc != null || castStats.attackBonus != null) ? (
          <div
            className="cast-stats-banner"
            aria-label="Сл. спас. и атака для этого заклинания"
          >
            <Text>
              {castStats.sourceLabel}
              {castStats.saveDc != null ? (
                <>
                  {' · '}Сл <strong>{castStats.saveDc}</strong>
                </>
              ) : null}
              {castStats.attackBonus != null ? (
                <>
                  {' · '}Атака{' '}
                  <strong>{formatModifier(castStats.attackBonus)}</strong>
                </>
              ) : null}
            </Text>
          </div>
        ) : null}
        {reactionAbilityCheck ? (
          <div
            className="cast-stats-banner"
            aria-label="Сл и бонус проверки характеристики заклинателя"
          >
            <label className="ui-text" style={{ display: 'block' }}>
              Круг целевого заклинания
              <input
                className="ui-input"
                type="number"
                min={0}
                max={9}
                value={opposedSpellLevel}
                onChange={(e) =>
                  setOpposedSpellLevel(Math.max(0, Math.min(9, Number(e.target.value) || 0)))
                }
                style={{ display: 'block', width: '100%', marginTop: 4 }}
              />
            </label>
            <div style={{ marginTop: 8 }}>
              <Text>
              {reactionAbilityCheck.auto ? (
                <>
                  Успех без проверки (ячейка {effectiveSlotLevel} {'>'} круг {opposedSpellLevel})
                </>
              ) : (
                <>
                  Сл проверки <strong>{reactionAbilityCheck.checkDc}</strong>
                  {' · бонус '}
                  <strong>{formatModifier(reactionAbilityCheck.checkBonus)}</strong>
                </>
              )}
              </Text>
            </div>
          </div>
        ) : null}
        {metaParts.length > 0 ? <Text tone="muted">{metaParts.join(' · ')}</Text> : null}
        {(() => {
          const isEmptyEffectLine = (line: string) => {
            const t = line.trim()
            return !t || t === '—' || t === '-' || t === '–'
          }
          const effectLines = castEffect.lines.filter((line) => !isEmptyEffectLine(line))
          const effectText = castEffect.effect?.trim() ?? ''
          const showEffectText = effectText && !isEmptyEffectLine(effectText)
          if (effectLines.length === 0 && !showEffectText) return null
          return (
            <div className="cast-effect-summary" aria-label="Итог эффекта для выбранной ячейки">
              <Text>
                Эффект сейчас
                {isCantrip
                  ? ` (ур. персонажа ${Math.max(1, characterLevel)})`
                  : borne
                    ? ` (${castSlot} ур.${itemCast?.chargePerLevel ? '' : ''})`
                    : !useRitual && !useGrant
                      ? ` (ячейка ${Math.max(spell.level, effectiveSlotLevel)} · база ${spell.level})`
                    : ''}
                :
              </Text>
              {effectLines.length > 0 ? (
                <ul className="cast-effect-summary__list">
                  {effectLines.map((line) => (
                    <li key={line}>
                      <strong>{line}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <Text>
                  <strong>{effectText}</strong>
                </Text>
              )}
            </div>
          )
        })()}
        {rulesSpell &&
        spellOffersDamageTypeChoice(rulesSpell) &&
        !isCantrip &&
        !useRitual &&
        !useGrant &&
        effectiveSlotLevel > spell.level ? (
          <div className="chip-row" role="group" aria-label="Какой урон растёт">
            <Text tone="muted">Какой тип урона растёт</Text>
            <button
              type="button"
              className={`sheet-chip${damageChoice === 'first' ? ' is-on' : ''}`}
              onClick={() => setDamageChoice('first')}
            >
              {damageTypeChoiceLabels(rulesSpell)?.first ?? 'Первый'}
            </button>
            <button
              type="button"
              className={`sheet-chip${damageChoice === 'second' ? ' is-on' : ''}`}
              onClick={() => setDamageChoice('second')}
            >
              {damageTypeChoiceLabels(rulesSpell)?.second ?? 'Второй'}
            </button>
          </div>
        ) : null}
        {showHigherLevels &&
        castEffect.lines.filter((line) => {
          const t = line.trim()
          return t && t !== '—' && t !== '-' && t !== '–'
        }).length === 0 ? (
          <Text tone="muted">На больших уровнях: {spell.higher_levels}</Text>
        ) : null}

        {materialCheck.requirement ? (
          <div className="cast-material-box">
            <Text tone={materialsOk ? 'muted' : 'danger'}>
              {freeMaterialWaived
                ? 'Дикий облик: свободный материальный компонент не требуется'
                : focusGate.ok
                  ? materialCheck.message
                  : focusGate.message}
            </Text>
            {materialCheck.requirement.raw ? (
              <Text tone="muted">М: {materialCheck.requirement.raw}</Text>
            ) : null}
            {needsConsumeChoice ? (
              <button
                type="button"
                className={`sheet-chip${consumeMaterial ? ' is-on' : ''}`}
                onClick={() => setConsumeMaterial((prev) => !prev)}
              >
                {consumeMaterial
                  ? `Списать «${materialCheck.cheapest?.item.name}»`
                  : 'Не списывать (тест)'}
              </button>
            ) : null}
            {!borne &&
            !materialCheck.ok &&
            focusGate.ok &&
            materialCheck.requirement.minCostGp > 0 ? (
              <ToggleChip
                main="Компонент есть"
                rest="в ноше нет подходящей вещи — каст без списания"
                checked={haveMaterial}
                onChange={setHaveMaterial}
                data-testid="cast-have-material"
              />
            ) : null}
          </div>
        ) : null}

        {knownMetamagic.length > 0 && !useRitual ? (
          <div className="cast-metamagic-block" data-testid="cast-metamagic-block">
            <button
              type="button"
              className={`cast-metamagic-block__toggle${metamagicOpen ? ' is-open' : ''}${
                metaActive ? ' has-active' : ''
              }`}
              aria-expanded={metamagicOpen}
              onClick={() => setMetamagicOpen((open) => !open)}
            >
              <span className="cast-metamagic-block__chevron" aria-hidden>
                {metamagicOpen ? '▾' : '▸'}
              </span>
              <span>
                Метамагия · очки {sorceryLeft}
                {metaCost > 0 ? ` · к трате ${metaCost}` : ''}
                {!metaAffordable && metaCost > 0 ? ' · не хватает / нельзя совместить' : ''}
                {metaSelectedLabels.length > 0
                  ? ` · ${metaSelectedLabels.join(', ')}`
                  : ''}
              </span>
            </button>
            {metaActive ? (
              <p className="cast-metamagic-block__params" data-testid="cast-metamagic-params">
                <strong>С метамагией:</strong> {metaPreview.casting_time}
                {' · '}
                {metaPreview.range}
                {metaPreview.duration !== '—' ? ` · ${metaPreview.duration}` : ''}
                {' · '}
                {metaPreview.componentsLabel}
                {metaPreview.notes.length > 0 ? ` · ${metaPreview.notes.join(' · ')}` : ''}
              </p>
            ) : null}
            {metamagicOpen ? (
              <div className="chip-row cast-source-row cast-metamagic-block__body">
                {knownMetamagic.map((def) => {
                  const cost = metamagicSpendCostForCast(def, metaSlotLevel, rulesEdition)
                  const stackable = STACKABLE_METAMAGIC_IDS.has(def.id)
                  const checked =
                    def.id === 'careful'
                      ? useCareful
                      : def.id === 'distant'
                        ? useDistant
                        : def.id === 'empowered'
                          ? useEmpowered
                          : def.id === 'extended'
                            ? useExtended
                            : def.id === 'heightened'
                              ? useHeightened
                              : def.id === 'quickened'
                                ? useQuickened
                                : def.id === 'subtle'
                                  ? useSubtle
                                  : def.id === 'twinned'
                                    ? useTwinned
                                    : def.id === 'seeking'
                                      ? useSeeking
                                      : def.id === 'transmuted'
                                        ? useTransmuted
                                        : false
                  const reason = metamagicDisableReason(def, spell, {
                    sorceryLeft,
                    cost,
                    checked,
                    castingIsAction,
                    useEmbodiment,
                    rulesEdition,
                  })
                  const disabled = useRitual || Boolean(reason)
                  const rest = reason
                    ? reason
                    : `${metamagicCostLabel(cost)}${
                        stackable ? ' · можно с другой' : ''
                      }`
                  return (
                    <span key={def.id} className="cast-metamagic-block__chip-wrap">
                      <ToggleChip
                        main={metamagicShortLabel(def)}
                        rest={rest}
                        checked={checked}
                        disabled={disabled}
                        title={displayDiceNotation(def.summaryRu)}
                        onChange={(next) => {
                          if (stackable) {
                            if (def.id === 'empowered') setUseEmpowered(next)
                            if (def.id === 'seeking') setUseSeeking(next)
                            return
                          }
                          togglePrimaryMeta(def.id, next)
                        }}
                      />
                      {def.id === 'transmuted' && checked ? (
                        <select
                          value={transmutedType}
                          onChange={(ev) => setTransmutedType(ev.target.value)}
                          aria-label="Тип урона преобразованного"
                        >
                          {TRANSMUTED_DAMAGE_TYPES.map((row) => (
                            <option key={row.id} value={row.id}>
                              {row.nameRu}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </span>
                  )
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {isCantrip ? (
          <Text tone="muted">Заговоры не тратят ячейки.</Text>
        ) : (
          <>
            <div>
              <Text tone="muted">За счёт чего кастуем</Text>
              <div className="chip-row cast-source-row" style={{ marginTop: 8 }}>
                {showRegularSlots ? slotLevels.map((level) => {
                  const rest = castPathRestLabel({ kind: 'slot', level })
                  return (
                    <button
                      key={level}
                      type="button"
                      className={`sheet-chip cast-source-chip${
                        !useRitual && !useGrant && !usePact && effectiveSlotLevel === level
                          ? ' is-on'
                          : ''
                      }`}
                      title={rest}
                      onClick={() => {
                        setUseRitual(false)
                        setUseMastery(false)
                        clearGrant()
                        setUsePact(false)
                        setSlotLevel(level)
                      }}
                    >
                      <span className="cast-source-chip__main">
                        Обычная {level}
                        {level > spellLevel ? ' ↑' : ''}
                      </span>
                      <span className="cast-source-chip__rest">долгий отдых</span>
                    </button>
                  )
                }) : null}
                {pactOk && spells.pact_slots ? (
                  <button
                    type="button"
                    className={`sheet-chip cast-source-chip${
                      !useRitual && !useGrant && usePact ? ' is-on' : ''
                    }`}
                    title={castPathRestLabel({
                      kind: 'pact',
                      level: spells.pact_slots.level,
                    })}
                    onClick={() => {
                      setUseRitual(false)
                      clearGrant()
                      setUsePact(true)
                      setSlotLevel(spells.pact_slots?.level ?? spellLevel)
                    }}
                  >
                    <span className="cast-source-chip__main">
                      Договор {spells.pact_slots.level}
                    </span>
                    <span className="cast-source-chip__rest">короткий отдых</span>
                  </button>
                ) : null}
                {grantOptions.map((option) => {
                  const exhausted = option.remaining <= 0
                  const selected = useGrant && grantSpellId === option.spellId
                  const rest = castPathRestLabel({
                    kind: 'grant',
                    grantLabel: option.label,
                    reset: option.reset,
                  })
                  return (
                    <button
                      key={option.spellId}
                      type="button"
                      className={`sheet-chip cast-source-chip${selected ? ' is-on' : ''}${
                        exhausted ? ' is-disabled' : ''
                      }`}
                      disabled={exhausted}
                      title={
                        exhausted
                          ? `${option.label}: заряд исчерпан до отдыха`
                          : rest
                      }
                      onClick={() => {
                        if (exhausted) return
                        setUseGrant(true)
                        setGrantSpellId(option.spellId)
                        setUseRitual(false)
                        setUsePact(false)
                      }}
                    >
                      <span className="cast-source-chip__main">
                        {option.label} {option.remaining}/{option.max}
                      </span>
                      <span className="cast-source-chip__rest">
                        {option.reset === 'short' ? 'короткий отдых' : 'длинный отдых'}
                      </span>
                    </button>
                  )
                })}
                {masteryAvailable ? (
                  <button
                    type="button"
                    className={`sheet-chip cast-source-chip${useMastery ? ' is-on' : ''}`}
                    onClick={() => {
                      setUseMastery(true)
                      setUseRitual(false)
                      clearGrant()
                      setUsePact(false)
                      setSlotLevel(spellLevel)
                    }}
                  >
                    <span className="cast-source-chip__main">Мастерство</span>
                    <span className="cast-source-chip__rest">базовый круг, без ячейки</span>
                  </button>
                ) : null}
                {atWill ? (
                  <button
                    type="button"
                    className="sheet-chip cast-source-chip is-on"
                    title="По желанию · без ячейки"
                  >
                    <span className="cast-source-chip__main">По желанию</span>
                    <span className="cast-source-chip__rest">без ячейки</span>
                  </button>
                ) : null}
                {featureOffer ? (
                  <button
                    type="button"
                    className={`sheet-chip cast-source-chip${useFeature ? ' is-on' : ''}${
                      featureOk ? '' : ' is-disabled'
                    }`}
                    disabled={!featureOk}
                    title={featureOffer.label}
                  >
                    <span className="cast-source-chip__main">{featureOffer.label}</span>
                    <span className="cast-source-chip__rest">
                      {featureKiTotal} ци · осталось {featureLeft}
                    </span>
                  </button>
                ) : null}
                {featureOffer &&
                featureOffer.costMax != null &&
                featureOffer.costMax > featureOffer.cost ? (
                  <Field label="Всего ци на каст (база + усиление)">
                    <select
                      className="play-select"
                      value={featureKiTotal}
                      onChange={(event) =>
                        setFeatureKiTotal(Number(event.target.value) || featureOffer.cost)
                      }
                    >
                      {Array.from(
                        {
                          length: featureOffer.costMax - featureOffer.cost + 1,
                        },
                        (_, i) => featureOffer.cost + i,
                      ).map((n) => (
                        <option key={n} value={n}>
                          {n} ци
                          {n > featureOffer.cost
                            ? ` · круг ${(spell?.level ?? 1) + (n - featureOffer.cost)}`
                            : ''}
                        </option>
                      ))}
                    </select>
                  </Field>
                ) : null}
                {isRitual ? (
                  <button
                    type="button"
                    className={`sheet-chip cast-source-chip${useRitual ? ' is-on' : ''}`}
                    title={castPathRestLabel({ kind: 'ritual' })}
                    onClick={() => {
                      setUseRitual(true)
                      clearGrant()
                      setUsePact(false)
                    }}
                  >
                    <span className="cast-source-chip__main">Ритуал</span>
                    <span className="cast-source-chip__rest">без ячейки</span>
                  </button>
                ) : ritualBlockedReason ? (
                  <button
                    type="button"
                    className="sheet-chip cast-source-chip is-disabled"
                    disabled
                    title={ritualBlockedReason}
                  >
                    Ритуал (книга)
                  </button>
                ) : null}
              </div>
              {bookBlock ? <Text tone="danger">{bookBlock}</Text> : null}
              {ritualBlockedReason ? (
                <Text tone="muted">{ritualBlockedReason}</Text>
              ) : null}
              {!bookGate.slot ? <Text tone="muted">{bookGate.message}</Text> : null}
              {powerSurgeOffer ? (
                <label className="field">
                  <input
                    type="checkbox"
                    checked={powerSurge}
                    onChange={(event) => setPowerSurge(event.target.checked)}
                  />{' '}
                  Заклинание сорвано — +1 Всплеск силы
                </label>
              ) : null}
              {offerEmbodiment ? (
                <label className="field">
                  <input
                    type="checkbox"
                    checked={useEmbodiment}
                    onChange={(event) => {
                      setUseEmbodiment(event.target.checked)
                      if (event.target.checked) setUseQuickened(false)
                    }}
                  />{' '}
                  Воплощение закона: бонусное действие (−1 заряд, осталось {embodimentRemaining})
                </label>
              ) : null}
              {magicalInspirationAvailable && !useRitual ? (
                <label className="field">
                  <input
                    type="checkbox"
                    checked={useMagicalInspiration}
                    onChange={(event) => setUseMagicalInspiration(event.target.checked)}
                  />{' '}
                  Магическое вдохновение: добавить кость BI цели к урону или лечению
                  одной цели (кость тратится)
                </label>
              ) : null}
              {offerSpiritOrigin ? (
                <div className="field" role="group" aria-label="Источник каста">
                  <Text tone="muted">Усиленная связь: источник заклинания</Text>
                  <div className="chip-row" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className={`sheet-chip${castOrigin === 'self' ? ' is-on' : ''}`}
                      onClick={() => setCastOrigin('self')}
                    >
                      От себя
                    </button>
                    <button
                      type="button"
                      className={`sheet-chip${castOrigin === 'spirit' ? ' is-on' : ''}`}
                      onClick={() => setCastOrigin('spirit')}
                    >
                      От духа
                    </button>
                  </div>
                </div>
              ) : null}
              {enhancedBondApplies ? (
                <Text tone="muted">{ENHANCED_BOND_NOTE_RU} к одному броску урона или лечения</Text>
              ) : null}
            </div>
            {activeRestLabel ? (
              <Text tone="muted">
                <strong>{activeRestLabel}</strong>
                {useGrant && selectedGrant
                  ? `. Останется ${selectedGrant.remaining - 1} из ${selectedGrant.max}.`
                  : useRitual
                    ? '. +10 минут к времени каста по PHB. Upcast недоступен.'
                    : usePact && spells.pact_slots
                      ? `. Останется ${pactRemaining - 1} из ${spells.pact_slots.max}.`
                      : hasSlotPath
                        ? `. Останется ${remaining - 1} из ${selectedSlot?.max ?? 0}${
                            effectiveSlotLevel > spellLevel ? ' (upcast)' : ''
                          }.`
                        : '.'}
              </Text>
            ) : hasSlotPath || useGrant || useRitual || atWill || featureOk || borne ? null : (
              <Stack gap={8}>
                <Text tone="danger">
                  {bookBlock
                    ? bookBlock
                    : featureOffer
                      ? `Не хватает «${featureOffer.label}» (нужно ${featureOffer.cost}, есть ${featureLeft}).`
                      : `Нет свободных ячеек ${spell.level}-го уровня или выше${
                          spells.pact_slots ? ' и подходящей ячейки договора' : ''
                        }. Верни пипс или сделай отдых${
                          isRitual || grantOptions.some((row) => row.remaining <= 0)
                            ? `, либо ${
                                grantOptions.some((row) => row.remaining <= 0)
                                  ? 'восстанови заряд умения/предмета'
                                  : 'выбери ритуал'
                              }`
                            : ''
                        }.`}
                </Text>
                {onRequestRest ||
                (onRestorePact &&
                  spells.pact_slots &&
                  spells.pact_slots.max > 0 &&
                  spells.pact_slots.used > 0) ? (
                  <div className="cast-recovery" role="group" aria-label="Восстановить ресурс">
                    {onRequestRest ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={onRequestRest}
                      >
                        Отдых…
                      </Button>
                    ) : null}
                    {onRestorePact &&
                    spells.pact_slots &&
                    spells.pact_slots.max > 0 &&
                    spells.pact_slots.used > 0 ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={onRestorePact}
                      >
                        Сброс ячеек договора
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </Stack>
            )}
          </>
        )}

        {castTiming.duration ? (
          <Text tone="muted">Длительность: {castTiming.duration}</Text>
        ) : null}
        {castTiming.concentration && !useRitual ? (
          <Text tone="muted">
            Это концентрация — станет активной на листе (предыдущая снимется).
          </Text>
        ) : null}
        {voiceOfAuthority && !isCantrip && !useRitual && (effectiveSlotLevel || spell.level) >= 1 ? (
          <Text tone="muted">
            Голос власти: если заклинание нацелено на союзника, он может реакцией атаковать.
            Не только лечение.
          </Text>
        ) : null}

        {isTransformSelf ? (
          <div>
            <Text tone="muted">Цель превращения (v1)</Text>
            <div className="chip-row" style={{ marginTop: 8 }}>
              <button
                type="button"
                className={`sheet-chip${selfFormTarget === 'self' ? ' is-on' : ''}`}
                onClick={() => setSelfFormTarget('self')}
              >
                На себя → облик
              </button>
              <button
                type="button"
                className={`sheet-chip${selfFormTarget === 'other' ? ' is-on' : ''}`}
                onClick={() => setSelfFormTarget('other')}
              >
                Другая цель (без карточки)
              </button>
            </div>
            <Text tone="muted">
              «На себя» после каста откроет пикер формы в Напарниках. На союзника/врага в
              v1 карточку не создаём.
            </Text>
          </div>
        ) : null}

        {showTargets ? (
          <>
            {wordsOfCreationSecond ? (
              <Text tone="muted">{WORDS_OF_CREATION_SECOND_TARGET_NOTE_RU_2024}</Text>
            ) : null}
            <AllyTargetFields
              count={targetCount}
              values={targetSlots}
              onChange={(index, nextId) => {
                setTargetSlots((prev) => {
                  const next = [...prev]
                  next[index] = nextId
                  return next
                })
              }}
              options={allyOptions}
              loading={party.loading && !(turnEco?.combatActive && turnEco.targets.length > 0)}
              busy={busy}
              lobbyName={
                turnEco?.combatActive ? 'Текущий бой' : party.lobbyName
              }
              lobbies={party.lobbies}
              lobbyId={party.lobbyId}
              onLobbyIdChange={party.setLobbyId}
            />
            {duplicateTarget ? (
              <Text tone="danger">Одна и та же цель в двух слотах — выберите разных.</Text>
            ) : null}
          </>
        ) : null}
      </Stack>
    </Dialog>
  )
}
