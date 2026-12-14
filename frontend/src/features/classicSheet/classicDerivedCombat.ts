/**
 * Play Desk computes AC / initiative live; `sheet.combat.ac` / `.initiative`
 * store only manual overrides (null = auto). Classic must show the same
 * derived values or the blank looks empty (esp. 2024 КЗ shield).
 */

import type { CharacterDetail } from '../../shared/api/characters'
import { computeArmorClass, mageArmorCompetingFormula, wornArmorBeatsNatural } from '../../shared/dnd/armor'
import {
  acFormulasFromActiveEffects,
  acMinFromActiveEffects,
} from '../../shared/dnd/activeEffects'
import { readConcentration } from '../../shared/dnd/concentration'
import { unlockFeaturesForClasses } from '../../shared/dnd/classFeatures'
import {
  fightingStyleFromFeatGrants,
  naturalArmorFromFeatGrants,
  readFeatGrantLedger,
  sumFeatInitiativeBonus,
  sumFeatSpeedBonus,
} from '../../shared/dnd/featGrants'
import {
  applyMediumArmorMasterCap,
  dualWielderAcBonus,
} from '../../shared/dnd/b07FeatCombat'
import {
  hasDraconicResilienceFeature,
  initiativeBonusFromFeatures,
} from '../characters/featureCombatBonuses'
import { listFightingStyleIds, readFeaturePicks } from '../../shared/dnd/featurePicks'
import { fightingStyleAcBonusFromIds } from '../../shared/dnd/fightingStyles'
import { aggregateInfusionBonuses } from '../../shared/dnd/infusionEffects'
import { infusionAcFromSharedEffects } from '../../shared/dnd/infusionItems'
import {
  coverBonusBeyondEffects,
  hasFortifiedHalfCover,
  readCoverLevel,
} from '../../shared/dnd/o08ActionsCoverConditions'
import { buildSheetFormulaVars } from '../../shared/dnd/formulas'
import {
  initiativeBonusFromRaceGrant,
  readAppliedRaceGrant,
} from '../../shared/dnd/raceGrants'
import { totalCharacterLevel } from '../../shared/dnd/classLevels'
import { readAttunements } from '../characters/attunement'
import { readClassLevels } from '../characters/classLevels'
import { aggregateGearEffects, resolveGearAcBonus } from '../characters/gearEffects'
import { abilitiesWithGear } from '../characters/effectiveAbilities'
import { attunementGateFromSheet } from '../characters/attunementRules'
import { equippedArmorPieces, readInventory } from '../characters/inventory'
import {
  applyBonusStack,
  bonusesForTarget,
  readModifiers,
  withInitiativeBonus,
} from '../characters/modifiers'
import {
  ABILITY_KEYS,
  abilityModifier,
  asRecord,
  type AbilityKey,
} from '../characters/sheetTypes'
import {
  classWalkSpeedBonusFt,
  resolveWalkSpeedFt,
} from '../../shared/dnd/classMovement'
import { asProfBonus } from './classicPrintShared'
import { abilityScore, combatField } from './fromApi'

/** Scores the blank should print: base + bonuses + item floors. */
export function classicEffectiveAbilities(
  character: CharacterDetail,
): Record<AbilityKey, number> {
  const sheet = asRecord(character.sheet)
  const inventory = readInventory(sheet)
  const classes = readClassLevels(sheet, {
    className: character.class_name ?? '',
    level: character.level,
    subclassName: String(asRecord(sheet.identity).subclass_name ?? ''),
    classCatalogId: null,
  })
  return abilitiesWithGear({
    base: readAbilityScores(character),
    modifiers: readModifiers(sheet),
    items: inventory.items,
    attunements: readAttunements(sheet),
    classes,
    featurePicks: readFeaturePicks(sheet.feature_picks),
    proficiencyBonus: Number(asProfBonus(character)),
    level: totalCharacterLevel(classes),
    gate: attunementGateFromSheet({
      sheet,
      className: character.class_name,
      level: character.level,
    }),
  })
}

function sheetGate(character: CharacterDetail) {
  return attunementGateFromSheet({
    sheet: asRecord(character.sheet),
    className: character.class_name,
    level: character.level,
  })
}

function readAbilityScores(character: CharacterDetail): Record<AbilityKey, number> {
  const out = {} as Record<AbilityKey, number>
  for (const key of ABILITY_KEYS) {
    out[key] = abilityScore(character, key)
  }
  return out
}

function readNullableCombatNumber(
  character: CharacterDetail,
  key: string,
): number | null {
  const raw = combatField(character, key)
  if (raw == null || raw === '') return null
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw
  if (typeof raw === 'string' && raw.trim() && Number.isFinite(Number(raw))) {
    return Number(raw)
  }
  return null
}

/** Auto AC matching Play Desk (override lives in combat.ac when set). */
export function classicAutoArmorClass(character: CharacterDetail): number {
  const sheet = asRecord(character.sheet)
  const inventory = readInventory(sheet)
  const attunements = readAttunements(sheet)
  const gear = aggregateGearEffects({
    items: inventory.items,
    attunements,
    gate: sheetGate(character),
  })
  const abilities = classicEffectiveAbilities(character)
  const mods = {
    str: abilityModifier(abilities.str),
    dex: abilityModifier(abilities.dex),
    con: abilityModifier(abilities.con),
    int: abilityModifier(abilities.int),
    wis: abilityModifier(abilities.wis),
    cha: abilityModifier(abilities.cha),
  }

  const pieces = equippedArmorPieces(inventory.items)
  const raceGrant = readAppliedRaceGrant(sheet.race_grant)
  let naturalArmor = raceGrant?.naturalArmor ?? null
  const featNatural = naturalArmorFromFeatGrants(
    readFeatGrantLedger(sheet.feat_grants),
  )
  if (featNatural && (!naturalArmor || featNatural.base > naturalArmor.base)) {
    naturalArmor = featNatural
  }

  const classes = readClassLevels(sheet, {
    className: character.class_name ?? '',
    level: character.level,
    subclassName: String(asRecord(sheet.identity).subclass_name ?? ''),
    classCatalogId: null,
  })
  const characterLevel = totalCharacterLevel(classes)
  const unlocked = unlockFeaturesForClasses({
    classes,
    characterLevel,
    abilities,
  })
  const unarmoredDefense = (() => {
    if (pieces.armor) return null
    if (unlocked.some((feature) => feature.id === 'unarmored_defense_barb')) {
      return {
        labelRu: 'Защита без доспехов',
        secondMod: 'con' as const,
        allowsShield: true,
      }
    }
    if (unlocked.some((feature) => feature.id === 'unarmored_defense_monk')) {
      return {
        labelRu: 'Защита без доспехов',
        secondMod: 'wis' as const,
        allowsShield: false,
      }
    }
    return null
  })()

  const concentration = readConcentration(asRecord(sheet.combat).concentration)
  const mageArmor = pieces.armor ? null : mageArmorCompetingFormula(concentration?.name)
  const mageFormula = mageArmor ? { ...mageArmor, key: 'mage_armor' } : null
  const combatEffects = asRecord(sheet.combat).effects
  const effectFormulas = pieces.armor ? [] : acFormulasFromActiveEffects(combatEffects)
  const rulesEdition = String(character.rules_edition ?? '2014').trim()
  const hasDraconic = hasDraconicResilienceFeature(unlocked, rulesEdition)
  const draconic = !pieces.armor && hasDraconic
    ? {
        key: 'draconic_resilience',
        label: 'Драконья устойчивость',
        base: rulesEdition === '2024' ? 10 + mods.cha : 13,
        dexCap: null as number | null,
        allowsShield: true,
      }
    : null
  const extraFormulas = pieces.armor
    ? []
    : [
        ...gear.acFormulas,
        ...(mageFormula ? [mageFormula] : []),
        ...effectFormulas,
        ...(draconic ? [draconic] : []),
      ]
  const preferredKey =
    typeof asRecord(sheet.combat).ac_formula_key === 'string'
      ? String(asRecord(sheet.combat).ac_formula_key)
      : null
  const featGrants = readFeatGrantLedger(sheet.feat_grants)
  const armorForAc = applyMediumArmorMasterCap(pieces.armor, featGrants)
  const acMinFloor = acMinFromActiveEffects(combatEffects)
  let base = computeArmorClass({
    dexMod: mods.dex,
    abilityMods: mods,
    armor: armorForAc,
    shield: pieces.shield,
    naturalArmor,
    unarmoredDefense,
    extraFormulas,
    preferredFormulaKey: preferredKey,
    acMinFloor,
  })

  const styleIds = listFightingStyleIds(readFeaturePicks(sheet.feature_picks))
  const fromFeat = fightingStyleFromFeatGrants(featGrants)
  if (fromFeat && !styleIds.includes(fromFeat)) styleIds.push(fromFeat)
  const styleBonus = fightingStyleAcBonusFromIds({
    styleIds,
    wearingArmor: Boolean(pieces.armor),
  })
  if (pieces.armor && naturalArmor) {
    const armorCand = base.candidates.find((row) => row.key === 'armor')
    const naturalCand = base.candidates.find((row) => row.key !== 'armor')
    if (armorCand && naturalCand) {
      const keepArmor = wornArmorBeatsNatural({
        armorAc: armorCand.ac,
        naturalAc: naturalCand.ac,
        styleBonus,
        preferredFormulaKey: preferredKey,
        naturalKey: naturalCand.key,
      })
      const chosenKey = keepArmor ? 'armor' : naturalCand.key
      if (base.formulaKey !== chosenKey) {
        base = computeArmorClass({
          dexMod: mods.dex,
          abilityMods: mods,
          armor: armorForAc,
          shield: pieces.shield,
          naturalArmor,
          unarmoredDefense,
          extraFormulas,
          preferredFormulaKey: chosenKey,
          acMinFloor,
        })
      }
    }
  }

  let coreAc = base.ac
  if (styleBonus > 0 && (!pieces.armor || base.formulaKey === 'armor')) coreAc += styleBonus
  const dualWieldAc = dualWielderAcBonus(featGrants, inventory.items)
  if (dualWieldAc > 0) coreAc += dualWieldAc
  const gearAc = resolveGearAcBonus(gear, {
    wearingArmor: Boolean(pieces.armor),
    wearingShield: Boolean(pieces.shield),
  })
  if (gearAc.total) coreAc += gearAc.total
  const infusion = aggregateInfusionBonuses({
    featurePicks: readFeaturePicks(sheet.feature_picks),
    classes,
    wearingArmor: Boolean(pieces.armor),
    wearingShield: Boolean(pieces.shield),
  })
  if (infusion.acBonus) coreAc += infusion.acBonus
  const combatRow = asRecord(sheet.combat)
  const effectsRaw = combatRow.effects
  coreAc += infusionAcFromSharedEffects(effectsRaw)
  // O-08: manual cover (no double-stack with fortified half-cover)
  coreAc += coverBonusBeyondEffects({
    cover: readCoverLevel(combatRow.cover),
    hasFortifiedHalfCover: hasFortifiedHalfCover(effectsRaw),
  })

  const proficiencyBonus = Number(asProfBonus(character))
  const formulaVars = buildSheetFormulaVars({
    mods,
    proficiencyBonus,
    level: characterLevel,
  })
  const stacked = applyBonusStack(
    coreAc,
    bonusesForTarget(readModifiers(sheet), 'ac'),
    formulaVars,
  )
  return stacked.total
}

/** Value shown in classic AC / КЗ field (override or auto). */
export function classicDisplayAc(character: CharacterDetail): string {
  const override = readNullableCombatNumber(character, 'ac')
  if (override != null) return String(override)
  return String(classicAutoArmorClass(character))
}

/** Initiative: override or DEX (+ feats + subclass + bonus lines), same as Play Desk. */
export function classicDisplayInitiative(character: CharacterDetail): string {
  const override = readNullableCombatNumber(character, 'initiative')
  const sheet = asRecord(character.sheet)
  const abilities = classicEffectiveAbilities(character)
  const mods = {
    str: abilityModifier(abilities.str),
    dex: abilityModifier(abilities.dex),
    con: abilityModifier(abilities.con),
    int: abilityModifier(abilities.int),
    wis: abilityModifier(abilities.wis),
    cha: abilityModifier(abilities.cha),
  }
  const featGrants = readFeatGrantLedger(sheet.feat_grants)
  const classes = readClassLevels(sheet, {
    className: character.class_name ?? '',
    level: character.level,
    subclassName: String(asRecord(sheet.identity).subclass_name ?? ''),
    classCatalogId: null,
  })
  const characterLevel = totalCharacterLevel(classes)
  const proficiencyBonus = Number(asProfBonus(character))
  const raceGrant = readAppliedRaceGrant(sheet.race_grant)
  const unlocked = unlockFeaturesForClasses({
    classes,
    characterLevel,
    abilities,
  })
  const featureInit = initiativeBonusFromFeatures({
    features: unlocked,
    abilities,
    proficiencyBonus,
  })
  const core =
    override ??
    abilityModifier(abilities.dex) +
      sumFeatInitiativeBonus(featGrants) +
      featureInit +
      initiativeBonusFromRaceGrant({
        grant: raceGrant,
        proficiencyBonus,
      })
  const formulaVars = buildSheetFormulaVars({
    mods,
    proficiencyBonus,
    level: characterLevel,
  })
  const total = withInitiativeBonus({
    core,
    modifiers: readModifiers(sheet),
    vars: formulaVars,
  }).total
  return String(total)
}

/**
 * Speed: race / stored + class movement (Fast Movement / Unarmored Movement)
 * + gear — same derivation as Play Desk.
 */
export function classicDisplaySpeed(character: CharacterDetail): string {
  const stored = readNullableCombatNumber(character, 'speed')
  const sheet = asRecord(character.sheet)
  const rulesEdition = String(character.rules_edition ?? sheet.rules_edition ?? '2014').trim()
  const inventory = readInventory(sheet)
  const gear = aggregateGearEffects({
    items: inventory.items,
    attunements: readAttunements(sheet),
    gate: sheetGate(character),
  })
  const race = readAppliedRaceGrant(sheet.race_grant)
  const classes = readClassLevels(sheet, {
    className: character.class_name ?? '',
    level: character.level,
    subclassName: '',
    classCatalogId: null,
  })
  const pieces = equippedArmorPieces(inventory.items)
  const wearingHeavy = pieces.armor?.kind === 'heavy'
  const wearingArmorOrShield = Boolean(pieces.armor || pieces.shield)
  const classBonus = classWalkSpeedBonusFt({
    classes,
    wearingHeavyArmor: wearingHeavy,
    wearingArmorOrShield,
    rulesEdition,
  })
  const classBonusMax = classWalkSpeedBonusFt({
    classes,
    wearingHeavyArmor: false,
    wearingArmorOrShield: false,
    rulesEdition,
  })
  const featBonus = sumFeatSpeedBonus(readFeatGrantLedger(sheet.feat_grants))
  const resolved = resolveWalkSpeedFt({
    storedSpeed: stored,
    raceSpeed: race?.speed ?? null,
    classBonusFt: classBonus,
    classBonusFtMax: classBonusMax,
    featBonusFt: featBonus,
    gearBonusFt: gear.speedBonusFt,
  })
  return resolved == null || resolved === 0 ? '' : String(resolved)
}

export function classicCombatDisplay(
  character: CharacterDetail,
  key: string,
): string {
  if (key === 'ac') return classicDisplayAc(character)
  if (key === 'initiative') return classicDisplayInitiative(character)
  if (key === 'speed') return classicDisplaySpeed(character)
  const v = combatField(character, key)
  return v == null ? '' : String(v)
}
