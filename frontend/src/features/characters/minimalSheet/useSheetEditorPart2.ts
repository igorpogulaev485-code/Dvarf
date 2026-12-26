/** Состояние и эффекты листа, часть 2. Порядок хуков совпадает с прежним компонентом. */
import type { SheetModel } from './sheetModel'
import { useEffect, useMemo, useRef } from 'react'
import { createSheetSyncChannel, publishSheetSync } from '../../../shared/sync/characterSheetChannel'
import { totalCharacterLevel } from '../../../shared/dnd/classLevels'
import { hydrateAlwaysPreparedFromSubclassCatalog, hydrateAlwaysPreparedMechanics } from '../hydrateAlwaysPrepared'
import { listCatalogEntries } from '../../../shared/api/catalog'
import {
  emptyRacePicks,
  raceMovementSpecForPicks,
  raceTraitCardsForPicks,
  resolveRaceDarkvision,
  resolveRaceGrantDef,
  inferRacialFlyEqualsWalk,
  resolveRaceMovement,
  resolveRacialSpellsForGrant,
} from '../../../shared/dnd/raceGrants'
import { vedalkenChoicesForSheet, vedalkenRollBonuses } from '../../../shared/dnd/raceRollBonuses'
import { mergeRaceLanguages } from '../../../shared/dnd/race'
import {
  formatRaceSaveAdvantageNote,
  raceFlightArmorGate,
  raceSaveAdvantageSources,
  resolveDisplayFlySpeed,
} from '../../../shared/dnd/b08RaceCombat'
import { aggregateGearEffects } from '../gearEffects'
import { fightingStyleFromFeatGrants, sumFeatInitiativeBonus, sumFeatPassiveBonus, type AppliedFeatGrant } from '../../../shared/dnd/featGrants'
import { buildAsiFeatGrantFromCatalog, findMissingAsiFeatEntries, matchFeatCatalogEntry } from '../asiFeatHydrate'
import { hydrateManeuversFromSubclassGrants } from '../../../shared/dnd/battleMasterManeuverBridge'
import { hydrateSwordsFightingStyleFromGrants } from '../../../shared/dnd/swordsFightingStyleBridge'
import { knowledgeBlessingSkillIds } from '../../../shared/dnd/expertise'
import { applyFeatGrantToDraft, ensureFeatActionResources, ensureFeatSpellsFromLedger, featSpellRowsStale, featSpellsMissingFromKnown, recalcFeatGrantsOnOpen, refreshFeatCatalogTextOnOpen } from '../featEffects'
import { syncFeatureResources } from '../../../shared/dnd/featureResources'
import { desiredRaceResources, syncRaceResources } from '../../../shared/dnd/raceResources'
import {
  proficiencyBonusForTotalLevel,
  resolveClassFeatureSlug,
  unlockFeaturesForClasses,
} from '../../../shared/dnd/classFeatures'
import {
  applyRovingClimbSwim,
  classWalkSpeedBonusFt,
  resolveWalkSpeedFt,
} from '../../../shared/dnd/classMovement'
import {
  applySpeedModsToWalk,
  initiativeBonusFromActiveEffects,
  speedModsFromActiveEffects,
} from '../../../shared/dnd/activeEffects'
import { withSpeedBonus } from '../modifiers'
import { wildShapeHeaderVitals2024 } from '../../../shared/dnd/druid2024Features'
import { auraOfAlacritySpeedBonusFt2024 } from '../../../shared/dnd/paladin2024Features'
import { activeBeastWildShape } from '../wildShape'
import { applyFeatureSaveProficiencies, ironMindSaveKey, wisdomSaveAlreadyGranted } from '../../../shared/dnd/featureSaveProficiency'
import { revokeFalseSubclassCompanions } from '../companions'
import { backfillCompanionStatsFromTemplates } from '../companionBackfill'
import { syncPrimalCompanion2024 } from '../primalCompanion2024'
import { syncArtificerCompanions2024 } from '../artificerCompanions2024'
import { syncVestigeCompanion2024 } from '../vestigeCompanion2024'
import {
  fighterSkillAndLanguageGrants,
  hydrateTotemSpiritFromGrants,
} from '../../../shared/dnd/fighterArchetypeGrants'
import {
  dropDuplicateFightingStyles,
  findFightingStylePick,
  getFeaturePick,
  listFightingStyleIds,
} from '../../../shared/dnd/featurePicks'
import { syncMonkUnarmedAttack } from '../../../shared/dnd/martialArts'
import {
  blindsightFtFromFeatures,
  darkvisionFtFromFeatures,
  initiativeBonusFromFeatures,
  initiativeBonusFromRace,
} from '../featureCombatBonuses'
import { jackOfAllTradesBonus2014 } from '../../../shared/dnd/bard2014JackOfAllTrades'
import { raceDarkvisionFallbackFt } from '../../../shared/dnd/race'
import {
  CLERIC_ARCANE_MASTERY_SPELL_LABELS_RU_2014,
  syncClericArcaneMasterySpells2014,
} from '../../../shared/dnd/clericArcaneMastery2014'
import { parseSpellCatalogData } from '../../../shared/dnd/spellCatalog'
import {
  isClericClassName,
  resolveClericCantripFromCatalogRow,
  syncClericCantripGains,
} from '../clericCantripLevelUp'
import {
  resolveSorcererSpellFromCatalogRow,
  syncSorcererLevelUpSpells,
} from '../sorcererLevelUp2014'
import {
  resolveDruidSpellFromCatalogRow,
  syncDruidLevelUpSpells,
} from '../druidLevelUp2014'
import {
  resolveWarlockSpellFromCatalogRow,
  syncWarlockLevelUpSpells,
} from '../warlockLevelUp2014'
import { enrichAlwaysPreparedSheetSpell } from '../alwaysPreparedSpellEnrichment'
import { createSheetSpell, sheetSpellFromCatalog } from '../spells'
import {
  spellResistanceSaveNote2024,
  syncWizardSubclassSpells2024,
  wizard2024Context,
  wizard2024Flags,
  wizardSubclassSpellSlugs2024,
} from '../../../shared/dnd/wizard2024Features'
import {
  bladesongBonuses,
  syncWizardCapstoneSpells,
  syncWizardSchoolSpellbook,
  thirdEyeDarkvisionBonus,
  thirdEyeDarkvisionFloor2024,
} from '../../../shared/dnd/wizardTradition'
import {
  bladesongBonuses2024,
  wizardBookSkillGrants2024,
} from '../../../shared/dnd/wizardBook2024Features'
import { saveBonusFromFeatures } from '../ClassFeaturesPanel'
import { ensureRaceNaturalWeaponAttacks, raceNaturalWeaponAttacksMatch, recalcRaceGrantOnOpen, refreshSimicGrantForLevel, syncRaceSpellsForSheetState } from '../raceEffects'
import { catalogSheetFeatTextRefreshDue, catalogSheetHealDone, stampCatalogSheetHeal } from '../catalogSheetHeal'
import { refreshClassCatalogOnOpen } from '../classSheetHeal'
import { characterHasCasterClass, highestSpellSlotLevelForClasses } from '../../../shared/dnd/casterProgression'
import { syncSubclassAlwaysPreparedSpells } from '../subclassEffects'
import { resolveDragonbornAncestryBreath } from '../../../shared/dnd/o06StylesBreathInvocations'
import { equippedArmorPieces } from '../inventory'
import { refreshInventoryItemsFromCatalog } from '../gearCatalogRefresh'
import {
  ensureInventoryWeaponAttacks,
  syncAttacksHeldFromInventory,
} from '../attacksInventorySync'
import { SKILL_DEFS, abilityModifier } from '../sheetTypes'
import { passiveScore, skillModifierFromState } from '../../../shared/dnd/passives'

export function useSheetEditorPart2(model: SheetModel) {

  // Prefetch full race catalog so subrace popup opens without a second network round-trip.
  useEffect(() => {
    let active = true
    model.raceCatalogCacheRef.current = null
    model.setRaceCatalogRows([])
    listCatalogEntries({ kind: 'race', edition: model.rulesEdition })
      .then((rows) => {
        if (!active) return
        model.raceCatalogCacheRef.current = rows
        model.setRaceCatalogRows(rows)
        // Backfill natural-weapon cards + movement speeds for races chosen earlier.
        model.setDraft((prevDraft) => {
          let prev = prevDraft
          if (!prev.raceGrant) {
            if (catalogSheetHealDone(prev.migrations, 'race')) return prev
            return { ...prev, migrations: stampCatalogSheetHeal(prev.migrations, 'race') }
          }
          const entry =
            rows.find((row) => row.id === prev.raceGrant!.raceCatalogId) ??
            rows.find((row) => row.slug === prev.raceGrant!.slug)
          const parent = entry?.parent_id
            ? rows.find((row) => row.id === entry.parent_id)
            : null
          const catalogDef = entry
            ? resolveRaceGrantDef({
                raceName: entry.name_ru,
                catalogSlug: entry.slug,
                catalogData: entry.data,
                parentSlug: parent?.slug ?? prev.raceGrant.parentSlug,
                nameRu: entry.name_ru,
              })
            : null
          if (!catalogSheetHealDone(prev.migrations, 'race')) {
            const slice =
              typeof model.raceSliceFrom === 'function'
                ? model.raceSliceFrom(prev)
                : {
                    identity: prev.identity,
                    skills: prev.skills,
                    abilities: prev.abilities,
                    speed: prev.speed,
                    climbSpeed: prev.climbSpeed,
                    swimSpeed: prev.swimSpeed,
                    flySpeed: prev.flySpeed,
                    textBlocks: prev.textBlocks,
                    weapons: prev.weapons,
                    spells: prev.spells,
                    raceGrant: prev.raceGrant,
                    raceGrantPicks: prev.raceGrantPicks,
                    classGrantedSkills: new Set<string>(prev.backgroundGrant?.skills ?? []),
                    classGrantedTools: new Set<string>(),
                    classGrantedArmor: new Set<never>(),
                    classGrantedWeaponExtras: new Set<string>(),
                  }
            const next = recalcRaceGrantOnOpen({
              draft: slice,
              selected: entry ?? null,
              catalogDef,
              characterLevel: totalCharacterLevel(prev.classes),
              hasCasterClass: characterHasCasterClass(prev.classes),
            })
            prev = {
              ...(next === slice
                ? prev
                : {
                    ...prev,
                    identity: next.identity,
                    skills: next.skills,
                    abilities: next.abilities,
                    speed: next.speed,
                    climbSpeed: next.climbSpeed,
                    swimSpeed: next.swimSpeed,
                    flySpeed: next.flySpeed,
                    textBlocks: next.textBlocks,
                    weapons: next.weapons,
                    spells: next.spells,
                    raceGrant: next.raceGrant,
                    raceGrantPicks: next.raceGrantPicks,
                  }),
              migrations: stampCatalogSheetHeal(prev.migrations, 'race'),
            }
          }
          if (!prev.raceGrant) return prev
          const catalogWeapons = catalogDef?.naturalWeapons ?? null
          const weaponsSource =
            catalogWeapons && catalogWeapons.length > 0
              ? catalogWeapons
              : prev.raceGrant.naturalWeapons ?? []
          const weaponsMatch =
            weaponsSource.length === 0 ||
            raceNaturalWeaponAttacksMatch({
              weapons: prev.weapons,
              raceSlug: prev.raceGrant.slug,
              naturalWeapons: weaponsSource,
            })
          const nextWeapons = weaponsMatch
            ? prev.weapons
            : ensureRaceNaturalWeaponAttacks({
                weapons: prev.weapons,
                grant: prev.raceGrant,
                catalogWeapons,
              })

          let nextGrant = prev.raceGrant
          let climbSpeed = prev.climbSpeed
          let swimSpeed = prev.swimSpeed
          let flySpeed = prev.flySpeed
          let nextIdentity = prev.identity
          let nextSkills = prev.skills
          if (catalogDef) {
            const picks = prev.raceGrantPicks ?? emptyRacePicks()
            const movement = resolveRaceMovement({
              walk: catalogDef.speed,
              movement: raceMovementSpecForPicks({
                def: catalogDef,
                picks,
                characterLevel: totalCharacterLevel(prev.classes),
              }),
            })
            const grantMove = prev.raceGrant.movement
            const grantEmpty =
              grantMove == null ||
              (grantMove.climb == null &&
                grantMove.swim == null &&
                grantMove.fly == null)
            const draftEmpty =
              climbSpeed == null && swimSpeed == null && flySpeed == null
            const hasCatalogMove =
              movement.climb != null ||
              movement.swim != null ||
              movement.fly != null
            // Only fill when both ledger and draft lack alt speeds (pre-feature sheets).
            if (hasCatalogMove && grantEmpty && draftEmpty) {
              nextGrant = { ...nextGrant, movement }
              climbSpeed = movement.climb
              swimSpeed = movement.swim
              flySpeed = movement.fly
            }
          }
          if (catalogWeapons && catalogWeapons.length > 0) {
            nextGrant = { ...nextGrant, naturalWeapons: catalogWeapons }
          }
          if (catalogDef) {
            const picks = prev.raceGrantPicks ?? emptyRacePicks()
            const resolvedSpells = resolveRacialSpellsForGrant({ def: catalogDef, picks })
            const legacy = catalogDef.legacyTraitChoices.find(
              (row) => row.id === (picks.legacyTraitId ?? nextGrant.legacyTraitId),
            )
            if (resolvedSpells.length > 0 || legacy?.replacesRacialSpells) {
              const ability =
                prev.raceGrantPicks?.castingAbility ??
                nextGrant.castingAbility ??
                null
              nextGrant = {
                ...nextGrant,
                racialSpells: resolvedSpells.map((spell) => {
                  if (spell.castingAbility) return spell
                  const choices = spell.castingAbilityChoices ?? []
                  if (ability && choices.includes(ability)) {
                    return { ...spell, castingAbility: ability }
                  }
                  return spell
                }),
                castingAbility: ability,
              }
            }
            const traitCards = raceTraitCardsForPicks({
              def: catalogDef,
              picks: {
                ...picks,
                legacyTraitId: picks.legacyTraitId ?? nextGrant.legacyTraitId ?? null,
              },
            })
            if (traitCards.length > 0) {
              // Always refresh from catalog so trait renames/copy fixes (e.g. Hungry Jaws)
              // reach sheets that already snapshotted an older trait_cards blob.
              nextGrant = { ...nextGrant, traitCards }
            }
          }
          if (catalogDef?.racialResources && catalogDef.racialResources.length > 0) {
            nextGrant = { ...nextGrant, racialResources: catalogDef.racialResources }
          }
          if (catalogDef?.slug === 'vedalken') {
            const skillFrom =
              catalogDef.skillChoices && catalogDef.skillChoices.from !== 'any'
                ? catalogDef.skillChoices.from
                : undefined
            const recovered = vedalkenChoicesForSheet({
              pickSkills: prev.raceGrantPicks?.skills,
              pickTools: prev.raceGrantPicks?.tools,
              grantSkills: nextGrant.skills,
              grantTools: nextGrant.tools,
              skills: nextSkills,
              tools: nextIdentity.tools,
              skillFrom,
              toolFrom: catalogDef.toolChoices?.from,
            })
            nextGrant = {
              ...nextGrant,
              rollBonuses: vedalkenRollBonuses({
                skills: recovered.skills,
                tools: recovered.tools,
              }),
            }
          } else if (catalogDef?.rollBonuses) {
            // Always refresh from catalog so mark d4 / pale-elf advantage reach older sheets.
            nextGrant = { ...nextGrant, rollBonuses: catalogDef.rollBonuses }
          }
          if (catalogDef) {
            const picks = prev.raceGrantPicks ?? emptyRacePicks()
            const catalogDv = resolveRaceDarkvision({ def: catalogDef, picks })
            if (nextGrant.darkvision !== catalogDv) {
              const identityFollowsRace =
                nextIdentity.darkvision === nextGrant.darkvision || nextIdentity.darkvision === 0
              nextGrant = { ...nextGrant, darkvision: catalogDv }
              if (identityFollowsRace) {
                nextIdentity = { ...nextIdentity, darkvision: catalogDv }
              }
            }
            const fixedLanguages = catalogDef.languages ?? []
            const missingLanguages = fixedLanguages.filter(
              (name) =>
                !nextGrant.languages.some(
                  (item) => item.trim().toLowerCase() === name.trim().toLowerCase(),
                ),
            )
            if (missingLanguages.length > 0) {
              const languages = mergeRaceLanguages({
                current: nextIdentity.languages,
                previousApplied: [],
                next: missingLanguages,
              })
              nextIdentity = {
                ...nextIdentity,
                languages,
                raceAppliedLanguages: mergeRaceLanguages({
                  current: nextIdentity.raceAppliedLanguages ?? [],
                  previousApplied: [],
                  next: missingLanguages,
                }),
              }
              nextGrant = {
                ...nextGrant,
                languages: mergeRaceLanguages({
                  current: nextGrant.languages,
                  previousApplied: [],
                  next: missingLanguages,
                }),
              }
            }
            const fixedSkills = catalogDef.skillProficiencies ?? []
            const missingSkills = fixedSkills.filter((key) => !nextGrant.skills.includes(key))
            if (missingSkills.length > 0) {
              nextGrant = { ...nextGrant, skills: [...nextGrant.skills, ...missingSkills] }
              nextSkills = { ...nextSkills }
              for (const key of missingSkills) {
                const current = nextSkills[key] ?? { is_proficient: false, is_expertise: false }
                nextSkills[key] = { ...current, is_proficient: true }
              }
            }
          }
          if (catalogDef?.traitsText && !nextGrant.traitsText?.trim()) {
            nextGrant = { ...nextGrant, traitsText: catalogDef.traitsText }
          }
          // B-08: refresh structured resists (dwarf poison, sea elf cold, …) and
          // dragonborn ancestry damage when the ledger snapshot is empty.
          if (catalogDef) {
            let resists = [...(catalogDef.damageResistances ?? [])]
            if (
              resists.length === 0 &&
              nextGrant.ancestryId &&
              catalogDef.ancestryChoices.length > 0
            ) {
              const ancestry = catalogDef.ancestryChoices.find(
                (row) => row.id === nextGrant.ancestryId,
              )
              if (ancestry?.damage && ancestry.grantsResistance) resists = [ancestry.damage]
            }
            const prevResists = nextGrant.damageResistances ?? []
            const same =
              resists.length === prevResists.length &&
              resists.every((row, i) => row === prevResists[i])
            // Catalog is authoritative, including an empty list (EGW drops ancestry resistance).
            if (!same) {
              nextGrant = { ...nextGrant, damageResistances: resists }
            }
            const immunities = [...(catalogDef.damageImmunities ?? [])]
            const prevImmunities = nextGrant.damageImmunities ?? []
            const immunitiesSame =
              immunities.length === prevImmunities.length &&
              immunities.every((row, i) => row === prevImmunities[i])
            if (!immunitiesSame) {
              nextGrant = { ...nextGrant, damageImmunities: immunities }
            }
            const conditions = [...(catalogDef.conditionImmunities ?? [])]
            const prevConditions = nextGrant.conditionImmunities ?? []
            const conditionsSame =
              conditions.length === prevConditions.length &&
              conditions.every((row, i) => row === prevConditions[i])
            if (!conditionsSame) {
              nextGrant = { ...nextGrant, conditionImmunities: conditions }
            }
          }

          const nextSpells = syncRaceSpellsForSheetState({
            spells: prev.spells,
            grant: nextGrant,
            characterLevel: totalCharacterLevel(prev.classes),
            hasCasterClass: characterHasCasterClass(prev.classes),
            catalogSpells: catalogDef
              ? resolveRacialSpellsForGrant({
                  def: catalogDef,
                  picks: prev.raceGrantPicks ?? emptyRacePicks(),
                })
              : null,
            raceLabelRu: catalogDef?.labelRu || prev.raceName,
            picks: prev.raceGrantPicks,
          })

          const synced = {
            ...prev,
            weapons: nextWeapons,
            spells: nextSpells,
            raceGrant: nextGrant,
            identity: nextIdentity,
            skills: nextSkills,
            climbSpeed,
            swimSpeed,
            flySpeed,
          }
          const refreshed =
            typeof model.raceSliceFrom === 'function'
              ? refreshSimicGrantForLevel({
                  draft: model.raceSliceFrom(synced),
                  catalogDef,
                  characterLevel: totalCharacterLevel(prev.classes),
                })
              : synced
          if (
            refreshed.weapons === prev.weapons &&
            refreshed.raceGrant === prev.raceGrant &&
            nextSpells === prev.spells &&
            nextIdentity === prev.identity &&
            nextSkills === prev.skills &&
            refreshed.climbSpeed === prev.climbSpeed &&
            refreshed.swimSpeed === prev.swimSpeed &&
            refreshed.flySpeed === prev.flySpeed &&
            refreshed.textBlocks === prev.textBlocks
          ) {
            return prev
          }
          return {
            ...synced,
            weapons: refreshed.weapons,
            raceGrant: refreshed.raceGrant,
            climbSpeed: refreshed.climbSpeed,
            swimSpeed: refreshed.swimSpeed,
            flySpeed: refreshed.flySpeed,
            textBlocks: refreshed.textBlocks,
          }
        })
      })
      .catch(() => {
        if (!active) return
        model.raceCatalogCacheRef.current = null
        model.setRaceCatalogRows([])
      })
    return () => {
      active = false
    }
  }, [model.rulesEdition, model.character.id])

  // I23: refresh gear rules from catalog when weapon/armor/item lists load.
  useEffect(() => {
    let active = true
    Promise.all([
      listCatalogEntries({ kind: 'item', edition: model.rulesEdition }),
      listCatalogEntries({ kind: 'weapon', edition: model.rulesEdition }),
      listCatalogEntries({ kind: 'armor', edition: model.rulesEdition }),
    ])
      .then(([items, weapons, armor]) => {
        if (!active) return
        const catalog = [...items, ...weapons, ...armor]
        model.setDraft((prev) => {
          const nextItems = refreshInventoryItemsFromCatalog(
            prev.inventory.items,
            catalog,
          )
          const catalogBySlug = new Map(
            catalog
              .filter((row) => row.kind === 'weapon')
              .map((row) => {
                const data = (row.data ?? {}) as Record<string, unknown>
                return [
                  row.slug,
                  {
                    slug: row.slug,
                    name_ru: row.name_ru,
                    damage: typeof data.damage === 'string' ? data.damage : undefined,
                    damage_type:
                      typeof data.damage_type === 'string' ? data.damage_type : undefined,
                    ability: typeof data.ability === 'string' ? data.ability : undefined,
                  },
                ] as const
              }),
          )
          const healed = ensureInventoryWeaponAttacks({
            items: nextItems,
            weapons: prev.weapons,
            catalogBySlug,
          })
          if (
            nextItems === prev.inventory.items &&
            healed.weapons === prev.weapons &&
            healed.items === prev.inventory.items
          ) {
            return prev
          }
          return {
            ...prev,
            inventory: { ...prev.inventory, items: healed.items },
            weapons: syncAttacksHeldFromInventory(healed.weapons, healed.items),
          }
        })
      })
      .catch(() => {
        /* catalog optional — stale item effects stay until next load */
      })
    return () => {
      active = false
    }
  }, [model.rulesEdition, model.character.id])

  // Keep feat:* pools in play.resources aligned with unlocked features (PB, archetype).
  useEffect(() => {
    model.setDraft((prev) => {
      const nextResources = syncFeatureResources(
        prev.play.resources,
        model.featureDesiredResources,
      )
      if (
        nextResources.length === prev.play.resources.length &&
        nextResources.every((row, index) => {
          const cur = prev.play.resources[index]
          return (
            cur &&
            cur.id === row.id &&
            cur.name === row.name &&
            cur.max === row.max &&
            cur.used === row.used &&
            cur.reset === row.reset
          )
        })
      ) {
        return prev
      }
      return {
        ...prev,
        play: { ...prev.play, resources: nextResources },
      }
    })
  }, [model.featureDesiredResources])

  // Keep race-res:* pools aligned with racialResources + PB.
  useEffect(() => {
    model.setDraft((prev) => {
      const desired = desiredRaceResources({
        racialResources: prev.raceGrant?.racialResources ?? [],
        proficiencyBonus: proficiencyBonusForTotalLevel(
          totalCharacterLevel(prev.classes),
        ),
        constitutionModifier: abilityModifier(prev.abilities.con ?? 10),
      })
      const nextResources = syncRaceResources(prev.play.resources, desired)
      if (
        nextResources.length === prev.play.resources.length &&
        nextResources.every((row, index) => {
          const cur = prev.play.resources[index]
          return (
            cur &&
            cur.id === row.id &&
            cur.name === row.name &&
            cur.max === row.max &&
            cur.used === row.used &&
            cur.reset === row.reset
          )
        })
      ) {
        return prev
      }
      return {
        ...prev,
        play: { ...prev.play, resources: nextResources },
      }
    })
  }, [
    model.draft.raceGrant?.racialResources,
    model.characterLevel,
    model.draft.classes,
    model.draft.abilities.con,
  ])

  // Diamond Soul (and similar): force-enable save proficiencies from features.
  useEffect(() => {
    model.setDraft((prev) => {
      const baseSaves = applyFeatureSaveProficiencies(prev.saves, model.unlockedFeatures)
      const alreadyWis = wisdomSaveAlreadyGranted({
        classes: prev.classes,
        featGrants: prev.featGrants,
        features: model.unlockedFeatures,
      })
      const conditionalSaves = model.unlockedFeatures.filter(
        (row: { id: string }) => row.id === 'iron_mind' || row.id === 'elegant_courtier',
      )
      let nextSaves = baseSaves
      for (const feature of conditionalSaves) {
        const pickId = feature.id === 'iron_mind' ? 'iron_mind_save' : 'elegant_courtier'
        const key = ironMindSaveKey({
          alreadyHasWisdom: alreadyWis,
          pick: getFeaturePick(prev.featurePicks, feature.classEntryId, pickId),
        })
        if (key && !nextSaves[key]) nextSaves = { ...nextSaves, [key]: true }
      }
      if (nextSaves === prev.saves) return prev
      return { ...prev, saves: nextSaves }
    })
  }, [model.unlockedFeatures, model.draft.featurePicks])

  // Cavalier / samurai skill-or-language, Royal Envoy proficiency and expertise.
  // P24-M02B: enchanter orator / bladesinger war-song skill picks.
  useEffect(() => {
    model.setDraft((prev) => {
      const persuasionFromOtherSources = [
        ...(prev.classGrants ?? []).map((row: { skills?: string[] }) => row.skills),
        prev.backgroundGrant?.skills,
        prev.raceGrant?.skills,
        ...(prev.featGrants ?? []).map(
          (row: { applied?: { skills?: string[] } }) => row.applied?.skills,
        ),
        ...(prev.subclassGrants ?? []).map((row: { skills?: string[] }) => row.skills),
      ].some((list: string[] | undefined) => Array.isArray(list) && list.includes('persuasion'))
      const plan = fighterSkillAndLanguageGrants({
        features: model.unlockedFeatures,
        featurePicks: prev.featurePicks,
        persuasionFromOtherSources,
      })
      let changed = false
      const skills = { ...prev.skills }
      for (const key of plan.skills) {
        const current = skills[key] ?? { is_proficient: false, is_expertise: false }
        const expertise = plan.expertise.includes(key) || current.is_expertise
        if (!current.is_proficient || expertise !== current.is_expertise) {
          skills[key] = { is_proficient: true, is_expertise: expertise }
          changed = true
        }
      }
      for (const key of plan.expertise) {
        const current = skills[key] ?? { is_proficient: false, is_expertise: false }
        if (!current.is_proficient || !current.is_expertise) {
          skills[key] = { is_proficient: true, is_expertise: true }
          changed = true
        }
      }
      if ((model.rulesEdition ?? model.baseCharacter?.rules_edition) === '2024') {
        for (const cls of prev.classes) {
          if (!/волшебник|wizard/i.test(cls.name)) continue
          const bookSkills = wizardBookSkillGrants2024({
            subclassSlug: model.subclassSlugByEntryId?.[cls.id] ?? null,
            classEntryId: cls.id,
            featurePicks: prev.featurePicks,
            wizardLevel: cls.level,
          })
          for (const key of bookSkills) {
            const current = skills[key] ?? { is_proficient: false, is_expertise: false }
            if (!current.is_proficient) {
              skills[key] = { ...current, is_proficient: true }
              changed = true
            }
          }
        }
      }
      const languages = [...prev.identity.languages]
      for (const name of plan.languages) {
        if (languages.some((item) => item.trim().toLowerCase() === name.toLowerCase())) continue
        languages.push(name)
        changed = true
      }
      if (!changed) return prev
      return {
        ...prev,
        skills,
        identity: { ...prev.identity, languages },
      }
    })
  }, [
    model.unlockedFeatures,
    model.draft.featurePicks,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
    model.subclassSlugByEntryId,
  ])

  const companionBackfillToastSent = useRef(false)
  useEffect(() => {
    model.setDraft((prev) => {
      const revoked = revokeFalseSubclassCompanions(prev.companions)
      const hostClassLevel = Math.max(
        1,
        ...prev.classes.map((row) => Math.floor(row.level) || 1),
        1,
      )
      const backfilled = backfillCompanionStatsFromTemplates({
        companions: revoked,
        ctx: {
          hostClassLevel,
          characterLevel: totalCharacterLevel(prev.classes),
          hostIntMod: abilityModifier(prev.abilities.int ?? 10),
          hostWisMod: abilityModifier(prev.abilities.wis ?? 10),
          spellMod: abilityModifier(prev.abilities.wis ?? 10),
          rulesEdition: model.rulesEdition,
        },
      })
      const featurePicks = dropDuplicateFightingStyles(
        hydrateTotemSpiritFromGrants({
          featurePicks: prev.featurePicks,
          subclassGrants: prev.subclassGrants,
        }).featurePicks,
      )
      if (
        backfilled.companions === prev.companions &&
        revoked === prev.companions &&
        featurePicks === prev.featurePicks
      ) {
        return prev
      }
      if (backfilled.filledCount > 0 && !companionBackfillToastSent.current) {
        companionBackfillToastSent.current = true
        queueMicrotask(() => {
          model.onToast?.('Напарники дозаполнены по способностям')
        })
      }
      return { ...prev, companions: backfilled.companions, featurePicks }
    })
  }, [model.draft.companions, model.draft.featurePicks, model.draft.subclassGrants])

  useEffect(() => {
    model.setDraft((prev) => {
      const edition =
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014'
      const synced = syncPrimalCompanion2024({
        companions: prev.companions,
        classes: prev.classes,
        featurePicks: prev.featurePicks,
        classOptions2024: prev.classOptions2024,
        rulesEdition: edition,
        characterLevel: totalCharacterLevel(prev.classes),
        wisMod: abilityModifier(prev.abilities.wis ?? 10),
      })
      if (!synced.changed) return prev
      return { ...prev, companions: synced.companions }
    })
  }, [
    model.draft.featurePicks,
    model.draft.classes,
    model.draft.classOptions2024,
    model.draft.abilities.wis,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])

  useEffect(() => {
    model.setDraft((prev) => {
      const edition =
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014'
      const synced = syncArtificerCompanions2024({
        companions: prev.companions,
        classes: prev.classes,
        rulesEdition: edition,
        characterLevel: totalCharacterLevel(prev.classes),
        intMod: abilityModifier(prev.abilities.int ?? 10),
        featurePicks: prev.featurePicks,
      })
      if (!synced.changed) return prev
      return { ...prev, companions: synced.companions }
    })
  }, [
    model.draft.classes,
    model.draft.abilities.int,
    model.draft.featurePicks,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])

  useEffect(() => {
    model.setDraft((prev) => {
      const edition =
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014'
      const synced = syncVestigeCompanion2024({
        companions: prev.companions,
        classes: prev.classes,
        featurePicks: prev.featurePicks,
        classOptions2024: prev.classOptions2024,
        rulesEdition: edition,
        characterLevel: totalCharacterLevel(prev.classes),
        chaMod: abilityModifier(prev.abilities.cha ?? 10),
      })
      if (!synced.changed) return prev
      return { ...prev, companions: synced.companions }
    })
  }, [
    model.draft.featurePicks,
    model.draft.classes,
    model.draft.classOptions2024,
    model.draft.abilities.cha,
    // Re-sync if the card was wiped (e.g. stale revoke) while vestige options remain.
    model.draft.companions.length,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])

  // Martial Arts: keep a live «Безоружный удар» card while the feature is unlocked.
  useEffect(() => {
    model.setDraft((prev) => {
      const nextWeapons = syncMonkUnarmedAttack({
        weapons: prev.weapons,
        martialArtsDie: model.martialArtsDie,
        str: prev.abilities.str,
        dex: prev.abilities.dex,
      })
      if (
        nextWeapons.length === prev.weapons.length &&
        nextWeapons.every((row, index) => {
          const cur = prev.weapons[index]
          return (
            cur &&
            cur.id === row.id &&
            cur.name === row.name &&
            cur.damage === row.damage &&
            cur.ability === row.ability
          )
        })
      ) {
        return prev
      }
      return { ...prev, weapons: nextWeapons }
    })
  }, [model.martialArtsDie, model.draft.abilities.str, model.draft.abilities.dex])

  const onRemoteSaveRef = useRef(model.onRemoteSave)
  model.onRemoteSaveRef = onRemoteSaveRef
  useEffect(() => {
    onRemoteSaveRef.current = model.onRemoteSave
  }, [model.onRemoteSave])

  useEffect(() => {
    const channel = createSheetSyncChannel((message) => {
      if (message.type !== 'sheet-saved') {
        return
      }
      if (message.characterId !== model.character.id) {
        return
      }
      onRemoteSaveRef.current?.(message)
    })
    model.channelRef.current = channel
    publishSheetSync(channel, {
      type: 'sheet-opened',
      characterId: model.character.id,
      sheetVersion: model.character.sheet_version,
    })
    return () => {
      channel?.close()
      model.channelRef.current = null
    }
    // Channel is per open character; avoid reconnect on every local save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.character.id])

  const proficiencyBonus = useMemo(
    () => 2 + Math.floor((Math.max(model.characterLevel, 1) - 1) / 4),
    [model.characterLevel],
  )
  model.proficiencyBonus = proficiencyBonus

  // Feat journal: first open still repairs missing proficiencies. A later
  // text pass rewrites name and benefitsRu only. Race, background, and gold stay.
  const featCatalogHealAttemptedRef = useRef(false)
  useEffect(() => {
    if (featCatalogHealAttemptedRef.current) return
    if (catalogSheetHealDone(model.draft.migrations, 'feat')) {
      featCatalogHealAttemptedRef.current = true
      return
    }
    if (!model.draft.featGrants.length) {
      featCatalogHealAttemptedRef.current = true
      model.setDraft((prev) => {
        if (catalogSheetHealDone(prev.migrations, 'feat')) return prev
        return { ...prev, migrations: stampCatalogSheetHeal(prev.migrations, 'feat') }
      })
      return
    }
    featCatalogHealAttemptedRef.current = true
    let active = true
    listCatalogEntries({ kind: 'feat', edition: model.rulesEdition })
      .then((rows) => {
        if (!active) return
        model.setDraft((prev) => {
          if (catalogSheetHealDone(prev.migrations, 'feat')) return prev
          const slice = model.featSliceFrom(prev)
          const next = catalogSheetFeatTextRefreshDue(prev.migrations)
            ? refreshFeatCatalogTextOnOpen({ draft: slice, catalog: rows })
            : recalcFeatGrantsOnOpen({
                draft: slice,
                catalog: rows,
                characterLevel: totalCharacterLevel(prev.classes),
              })
          const merged = next === slice ? prev : model.mergeFeatSlice(prev, next)
          return {
            ...merged,
            migrations: stampCatalogSheetHeal(merged.migrations, 'feat'),
          }
        })
      })
      .catch(() => {
        featCatalogHealAttemptedRef.current = false
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot catalog heal
  }, [model.draft.featGrants, model.draft.migrations, model.rulesEdition])

  // Class catalog heal (2014 wave): names, spell snapshots, pool formulas; notes and gold stay.
  const classCatalogHealAttemptedRef = useRef(false)
  useEffect(() => {
    if (classCatalogHealAttemptedRef.current) return
    if (catalogSheetHealDone(model.draft.migrations, 'class')) {
      classCatalogHealAttemptedRef.current = true
      return
    }
    if (!model.draft.classes.length) {
      classCatalogHealAttemptedRef.current = true
      model.setDraft((prev) => {
        if (catalogSheetHealDone(prev.migrations, 'class')) return prev
        return { ...prev, migrations: stampCatalogSheetHeal(prev.migrations, 'class') }
      })
      return
    }
    classCatalogHealAttemptedRef.current = true
    let active = true
    Promise.all([
      listCatalogEntries({ kind: 'class', edition: model.rulesEdition }),
      listCatalogEntries({ kind: 'subclass', edition: model.rulesEdition }),
      listCatalogEntries({ kind: 'spell', edition: model.rulesEdition }),
    ])
      .then(([classRows, subclassRows, spellRows]) => {
        if (!active) return
        model.setDraft((prev) => {
          if (catalogSheetHealDone(prev.migrations, 'class')) return prev
          const characterLevel = totalCharacterLevel(prev.classes)
          const unlocked =
            model.sheetRulesEdition === '2024' && model.progression2024
              ? model.progression2024.features
              : unlockFeaturesForClasses({
                  classes: prev.classes,
                  characterLevel,
                  abilities: prev.abilities,
                  subclassSlugByEntryId: model.subclassSlugByEntryId,
                  subclassTransitionByEntryId: model.subclassTransitionByEntryId,
                })
          const resourceFeatures =
            model.playActiveFeatures?.length ? model.playActiveFeatures : unlocked
          const slice = {
            classes: prev.classes,
            identity: prev.identity,
            spells: prev.spells,
            play: prev.play,
            companions: prev.companions,
            inventory: prev.inventory,
            textBlocks: prev.textBlocks,
            customFeatures: prev.customFeatures,
          }
          const healed = refreshClassCatalogOnOpen({
            draft: slice,
            classCatalog: classRows ?? [],
            subclassCatalog: subclassRows ?? [],
            spellCatalog: spellRows ?? [],
            unlockedFeatures: unlocked,
            resourceFeatures,
            abilities: prev.abilities,
            classSlugByEntryId: Object.fromEntries(
              prev.classes.map((row) => [
                row.id,
                resolveClassFeatureSlug(row.name) || row.catalog_id,
              ]),
            ),
            featurePicks: prev.featurePicks,
          })
          const next = healed === slice ? prev : { ...prev, ...healed }
          return {
            ...next,
            migrations: stampCatalogSheetHeal(next.migrations, 'class'),
          }
        })
      })
      .catch(() => {
        classCatalogHealAttemptedRef.current = false
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot class catalog heal
  }, [model.draft.classes, model.draft.migrations, model.rulesEdition])

  // Older create dropped feat spells (Magic Initiate) from known while keeping ledger.
  useEffect(() => {
    if (model.featSpellsHydrateAttemptedRef.current) return
    const level = totalCharacterLevel(model.draft.classes)
    if (
      !featSpellRowsStale({
        known: model.draft.spells.known,
        featGrants: model.draft.featGrants,
        characterLevel: level,
      })
    ) {
      return
    }
    model.featSpellsHydrateAttemptedRef.current = true
    model.setDraft((prev) => {
      const againLevel = totalCharacterLevel(prev.classes)
      if (
        !featSpellRowsStale({
          known: prev.spells.known,
          featGrants: prev.featGrants,
          characterLevel: againLevel,
        })
      ) {
        return prev
      }
      const missing = featSpellsMissingFromKnown({
        known: prev.spells.known,
        featGrants: prev.featGrants,
        characterLevel: againLevel,
      })
      const nextSpells = ensureFeatSpellsFromLedger({
        spells: prev.spells,
        featGrants: prev.featGrants,
        characterLevel: againLevel,
      })
      if (missing) model.onToast('Восстановлены заклинания от черт')
      return { ...prev, spells: nextSpells }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot backfill
  }, [model.draft.featGrants, model.draft.spells.known, model.draft.classes])

  useEffect(() => {
    model.setDraft((prev) => {
      if (!model.featSliceFrom || !model.mergeFeatSlice) return prev
      const slice = model.featSliceFrom(prev)
      const next = ensureFeatActionResources(slice)
      if (next === slice) return prev
      return model.mergeFeatSlice(prev, next)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pools follow the feat ledger
  }, [model.draft.featGrants])

  // Older create discarded ASI→feat packages; rebuild Alert/Mobile/etc. from catalog once.
  useEffect(() => {
    if (model.asiFeatHydrateAttemptedRef.current) return
    const missing = findMissingAsiFeatEntries(model.draft.classAsi, model.draft.featGrants)
    if (!missing.length) return
    model.asiFeatHydrateAttemptedRef.current = true
    let active = true
    listCatalogEntries({ kind: 'feat', edition: model.rulesEdition })
      .then((rows) => {
        if (!active) return
        const level = totalCharacterLevel(model.draft.classes)
        const rebuilt: AppliedFeatGrant[] = []
        for (const entry of missing) {
          if (entry.resolution.kind !== 'feat') continue
          const catalogEntry = matchFeatCatalogEntry(rows, entry.resolution)
          if (!catalogEntry) continue
          const grant = buildAsiFeatGrantFromCatalog({
            entry,
            catalogEntry,
            characterLevel: level,
          })
          if (grant) rebuilt.push(grant)
        }
        if (!rebuilt.length) return
        model.setDraft((prev) => {
          let next = prev
          let applied = 0
          const names: string[] = []
          for (const grant of rebuilt) {
            if (grant.source.kind !== 'asi') continue
            const source = grant.source
            const already = next.featGrants.some(
              (row) =>
                row.id === grant.id ||
                (row.source.kind === 'asi' &&
                  row.featCatalogId === grant.featCatalogId &&
                  row.source.classEntryId === source.classEntryId &&
                  row.source.featureId === source.featureId),
            )
            if (already) continue
            next = model.mergeFeatSlice(
              next,
              applyFeatGrantToDraft({ draft: model.featSliceFrom(next), grant }),
            )
            applied += 1
            names.push(grant.nameRu)
          }
          if (applied > 0) {
            model.onToast(
              applied === 1
                ? `Восстановлено Увеличение характеристик: черта «${names[0]}»`
                : `Восстановлено Увеличение характеристик: черты ${names.join(', ')}`,
            )
          }
          return next
        })
      })
      .catch(() => {
        /* allow a later remount to retry */
        model.asiFeatHydrateAttemptedRef.current = false
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot backfill
  }, [model.draft.classAsi, model.draft.featGrants, model.draft.classes, model.rulesEdition])

  // Older create stored BM maneuvers only in subclass_grants (flavor); copy into feature_picks.
  useEffect(() => {
    if (model.bmManeuverHydrateAttemptedRef.current) return
    const probe = hydrateManeuversFromSubclassGrants({
      featurePicks: model.draft.featurePicks,
      subclassGrants: model.draft.subclassGrants,
    })
    if (!probe.bridgedClassEntryIds.length) return
    model.bmManeuverHydrateAttemptedRef.current = true
    model.setDraft((prev) => {
      const again = hydrateManeuversFromSubclassGrants({
        featurePicks: prev.featurePicks,
        subclassGrants: prev.subclassGrants,
      })
      if (!again.bridgedClassEntryIds.length) return prev
      model.onToast('Восстановлены манёвры Мастера боя из выбора архетипа')
      return { ...prev, featurePicks: again.featurePicks }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot backfill
  }, [model.draft.subclassGrants, model.draft.featurePicks])

  useEffect(() => {
    const probe = hydrateSwordsFightingStyleFromGrants({
      featurePicks: model.draft.featurePicks,
      subclassGrants: model.draft.subclassGrants,
    })
    if (!probe.bridgedClassEntryIds.length) return
    model.setDraft((prev) => {
      const again = hydrateSwordsFightingStyleFromGrants({
        featurePicks: prev.featurePicks,
        subclassGrants: prev.subclassGrants,
      })
      if (!again.bridgedClassEntryIds.length) return prev
      return { ...prev, featurePicks: again.featurePicks }
    })
  }, [model.draft.subclassGrants, model.draft.featurePicks])

  // Ritual grants and bonus cantrips (totem, shadow, giant, arcane trickster)
  // follow the archetype and the feature-card cantrip pick.
  useEffect(() => {
    model.setDraft((prev) => {
      const slice = model.subclassSliceFrom(prev)
      const synced = syncSubclassAlwaysPreparedSpells({
        draft: slice,
        maxSpellLevel: highestSpellSlotLevelForClasses(
          prev.classes,
          prev.subclassGrants
            .filter((row) => row.caster?.progression === 'third')
            .map((row) => ({
              classEntryId: row.classEntryId,
              progression: 'third' as const,
              ability: row.caster?.ability ?? null,
            })),
        ),
        classLevelByEntryId: Object.fromEntries(
          prev.classes.map((row) => [row.id, row.level]),
        ),
        featurePicks: prev.featurePicks,
      })
      if (synced === slice) return prev
      return model.mergeSubclassSlice(prev, synced)
    })
  }, [model.draft.subclassGrants, model.draft.featurePicks, model.draft.classes])

  // Dragonborn ancestry resistance when create left damageResistances empty
  // (catalog refresh may not have run yet; o06 table is enough for PHB/FTD colors).
  useEffect(() => {
    model.setDraft((prev) => {
      const grant = prev.raceGrant
      if (!grant?.ancestryId) return prev
      if ((grant.damageResistances?.length ?? 0) > 0) return prev
      const ancestry = resolveDragonbornAncestryBreath({
        raceSlug: grant.slug,
        ancestryId: grant.ancestryId,
      })
      if (!ancestry?.damage) return prev
      const slug = grant.slug || ''
      if (slug.includes('draconblood') || slug.includes('ravenite')) return prev
      return {
        ...prev,
        raceGrant: { ...grant, damageResistances: [ancestry.damage] },
      }
    })
  }, [
    model.draft.raceGrant?.slug,
    model.draft.raceGrant?.ancestryId,
    model.draft.raceGrant?.damageResistances,
  ])

  // PHB Blessings of Knowledge: chosen skills keep doubled proficiency on old sheets.
  useEffect(() => {
    const ids = knowledgeBlessingSkillIds(model.draft.subclassGrants)
    if (!ids.length) return
    model.setDraft((prev) => {
      let changed = false
      const skills = { ...prev.skills }
      for (const key of knowledgeBlessingSkillIds(prev.subclassGrants)) {
        const current = skills[key] ?? { is_proficient: false, is_expertise: false }
        if (current.is_proficient && current.is_expertise) continue
        skills[key] = { is_proficient: true, is_expertise: true }
        changed = true
      }
      return changed ? { ...prev, skills } : prev
    })
  }, [model.draft.subclassGrants])

  useEffect(() => {
    model.setDraft((prev) => {
      const school = syncWizardSchoolSpellbook({
        known: prev.spells.known,
        classes: prev.classes,
        grants: prev.subclassGrants,
        makeSpell: (draft) => ({
          ...createSheetSpell(),
          id: draft.id,
          name: draft.name,
          level: draft.level,
          school: draft.school,
          prepared: false,
          in_spellbook: true,
          spellbook_acquisition: 'feature' as const,
          class_slug: 'wizard',
        }),
      })
      let known = school.known
      let changed = school.changed
      for (const row of prev.classes) {
        if (!/волшебник|wizard/i.test(row.name)) continue
        const cap = syncWizardCapstoneSpells({
          known,
          featurePicks: prev.featurePicks,
          classEntryId: row.id,
          edition: model.rulesEdition,
        })
        if (cap.changed) {
          known = cap.known
          changed = true
        }
      }
      if (!changed) return prev
      return { ...prev, spells: { ...prev.spells, known } }
    })
  }, [model.draft.subclassGrants, model.draft.classes, model.draft.featurePicks])

  // 2014 cleric: Arcana always-prepared wizard picks + level 4/10 cantrip grants.
  useEffect(() => {
    if (model.rulesEdition !== '2014') return
    const hasCleric = model.draft.classes.some((row) => isClericClassName(row.name))
    if (!hasCleric) return
    let active = true
    const apply = (bySlug: Map<string, { slug: string; name_ru: string; data: Record<string, unknown> }>) => {
      const resolveRow = (slug: string) => {
        const entry = bySlug.get(slug)
        if (!entry) return null
        const parsed = parseSpellCatalogData(entry.data)
        return {
          slug,
          nameRu: entry.name_ru?.trim() || slug,
          catalogId: slug,
          school: parsed.school,
          ritual: parsed.ritual,
        }
      }
      model.setDraft((prev) => {
        let known = prev.spells.known
        let changed = false
        for (const row of prev.classes) {
          if (!isClericClassName(row.name)) continue
          const arc = syncClericArcaneMasterySpells2014({
            known,
            featurePicks: prev.featurePicks,
            classEntryId: row.id,
            clericLevel: row.level,
            resolveSpell: (slug, circle) => {
              const resolved = resolveRow(slug)
              if (!resolved) return null
              return {
                slug,
                circle,
                nameRu:
                  CLERIC_ARCANE_MASTERY_SPELL_LABELS_RU_2014[slug] ?? resolved.nameRu,
                catalogId: resolved.catalogId,
                school: resolved.school,
                ritual: resolved.ritual,
              }
            },
            createBase: () => createSheetSpell(),
            enrich: (spell, nameRu) => enrichAlwaysPreparedSheetSpell(spell, nameRu),
          })
          if (arc.changed) {
            known = arc.known
            changed = true
          }
        }
        const cant = syncClericCantripGains({
          spells: { ...prev.spells, known },
          featurePicks: prev.featurePicks,
          classes: prev.classes,
          resolveSpell: (slug) => {
            const row = resolveRow(slug)
            if (!row) return null
            return resolveClericCantripFromCatalogRow({
              slug: row.slug,
              name_ru: row.nameRu,
              data: bySlug.get(slug)?.data ?? {},
            })
          },
        })
        if (cant.changed) {
          known = cant.spells.known
          changed = true
        }
        const sorc = syncSorcererLevelUpSpells({
          spells: { ...prev.spells, known },
          featurePicks: prev.featurePicks,
          classes: prev.classes,
          resolveSpell: (slug) => {
            const row = resolveRow(slug)
            if (!row) return null
            return resolveSorcererSpellFromCatalogRow({
              slug: row.slug,
              name_ru: row.nameRu,
              data: bySlug.get(slug)?.data ?? {},
            })
          },
        })
        if (sorc.changed) {
          known = sorc.spells.known
          changed = true
        }
        const druid = syncDruidLevelUpSpells({
          spells: { ...prev.spells, known },
          featurePicks: prev.featurePicks,
          classes: prev.classes,
          resolveSpell: (slug) => {
            const row = resolveRow(slug)
            if (!row) return null
            return resolveDruidSpellFromCatalogRow({
              slug: row.slug,
              name_ru: row.nameRu,
              data: bySlug.get(slug)?.data ?? {},
            })
          },
        })
        if (druid.changed) {
          known = druid.spells.known
          changed = true
        }
        const warlock = syncWarlockLevelUpSpells({
          spells: { ...prev.spells, known },
          featurePicks: prev.featurePicks,
          classes: prev.classes,
          resolveSpell: (slug) => {
            const row = resolveRow(slug)
            if (!row) return null
            return resolveWarlockSpellFromCatalogRow({
              slug: row.slug,
              name_ru: row.nameRu,
              data: bySlug.get(slug)?.data ?? {},
            })
          },
        })
        if (warlock.changed) {
          known = warlock.spells.known
          changed = true
        }
        if (!changed) return prev
        return {
          ...prev,
          spells: { ...prev.spells, known },
          featurePicks: warlock.changed ? warlock.featurePicks : prev.featurePicks,
        }
      })
    }
    listCatalogEntries({ kind: 'spell', edition: '2014' })
      .then((entries) => {
        if (!active) return
        const bySlug = new Map(
          (entries ?? []).map((entry) => [
            entry.slug,
            {
              slug: entry.slug,
              name_ru: entry.name_ru,
              data: entry.data as Record<string, unknown>,
            },
          ]),
        )
        apply(bySlug)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [model.rulesEdition, model.draft.classes, model.draft.featurePicks])

  useEffect(() => {
    if (model.rulesEdition !== '2024') return
    const contextFor = (classes: typeof model.draft.classes) =>
      wizard2024Context({
        rulesEdition: model.rulesEdition,
        classes,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
      })
    const run = (resolve: (slug: string) => ReturnType<typeof sheetSpellFromCatalog> | null) => {
      model.setDraft((prev) => {
        const synced = syncWizardSubclassSpells2024({
          known: prev.spells.known,
          ctx: contextFor(prev.classes),
          resolve,
        })
        if (!synced.changed) return prev
        return { ...prev, spells: { ...prev.spells, known: synced.known } }
      })
    }
    const ctx = contextFor(model.draft.classes)
    const slugs = wizardSubclassSpellSlugs2024(ctx?.subclassSlug, ctx?.level ?? 0)
    if (slugs.length === 0) {
      run(() => null)
      return
    }
    let active = true
    listCatalogEntries({ kind: 'spell', edition: '2024' })
      .then((entries) => {
        if (!active) return
        const bySlug = new Map((entries ?? []).map((entry) => [entry.slug, entry]))
        run((slug) => {
          const entry = bySlug.get(slug)
          return entry ? sheetSpellFromCatalog(entry) : null
        })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- classes + subclass drive the sync
  }, [model.rulesEdition, model.draft.classes, model.subclassSlugByEntryId])

  // QA 22.10: backfill always-prepared mechanics (Bless concentration) + Artillerist lists.
  useEffect(() => {
    if (model.alwaysPreparedHydrateAttemptedRef.current) return
    if (model.draft.subclassGrants.length === 0 && model.draft.spells.known.length === 0) return
    model.alwaysPreparedHydrateAttemptedRef.current = true
    let active = true

    const applyLocalMechanics = () => {
      model.setDraft((prev) => {
        const mechanics = hydrateAlwaysPreparedMechanics(prev.spells.known)
        if (!mechanics.changed) return prev
        return {
          ...prev,
          spells: { ...prev.spells, known: mechanics.known },
        }
      })
    }

    listCatalogEntries({ kind: 'subclass', edition: model.rulesEdition })
      .then((entries) => {
        if (!active) return
        model.setDraft((prev) => {
          const hydrated = hydrateAlwaysPreparedFromSubclassCatalog({
            draft: model.subclassSliceFrom(prev),
            subclassEntries: Array.isArray(entries) ? entries : [],
            classLevelByEntryId: Object.fromEntries(
              prev.classes.map((row) => [row.id, row.level]),
            ),
            maxSpellLevel: highestSpellSlotLevelForClasses(
              prev.classes,
              prev.subclassGrants
                .filter((row) => row.caster?.progression === 'third')
                .map((row) => ({
                  classEntryId: row.classEntryId,
                  progression: 'third' as const,
                  ability: row.caster?.ability ?? null,
                })),
            ),
          })
          if (!hydrated.changed) return prev
          return model.mergeSubclassSlice(prev, hydrated.draft)
        })
      })
      .catch(() => {
        // Offline / catalog fail: still fix Bless concentration from bundled JSON.
        if (active) applyLocalMechanics()
      })

    // Immediate local pass (Bless) without waiting for subclass catalog.
    applyLocalMechanics()

    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot backfill
  }, [model.draft.subclassGrants, model.draft.spells.known.length, model.rulesEdition])

  const featPassiveBonus = useMemo(
    () => sumFeatPassiveBonus(model.draft.featGrants),
    [model.draft.featGrants],
  )
  model.featPassiveBonus = featPassiveBonus
  const featInitiativeBonus = useMemo(
    () => sumFeatInitiativeBonus(model.draft.featGrants),
    [model.draft.featGrants],
  )
  model.featInitiativeBonus = featInitiativeBonus
  const featureInitiativeBonus = useMemo(
    () =>
      initiativeBonusFromFeatures({
        features: model.unlockedFeatures,
        abilities: model.draft.abilities,
        proficiencyBonus,
      }),
    [model.unlockedFeatures, model.draft.abilities, proficiencyBonus],
  )
  model.featureInitiativeBonus = featureInitiativeBonus
  const raceInitiativeBonus = useMemo(
    () =>
      initiativeBonusFromRace({
        grant: model.draft.raceGrant,
        proficiencyBonus,
      }),
    [model.draft.raceGrant, proficiencyBonus],
  )
  model.raceInitiativeBonus = raceInitiativeBonus
  const effectInitiativeBonus = useMemo(
    () => initiativeBonusFromActiveEffects(model.draft.play.effects),
    [model.draft.play.effects],
  )
  const fightingStyleIds = useMemo(() => {
    const ids = listFightingStyleIds(model.draft.featurePicks)
    const fromFeat = fightingStyleFromFeatGrants(model.draft.featGrants)
    if (fromFeat && !ids.includes(fromFeat)) ids.push(fromFeat)
    return ids
  }, [model.draft.featurePicks, model.draft.featGrants])
  model.fightingStyleIds = fightingStyleIds
  const activeFightingStyleId = useMemo(
    () =>
      findFightingStylePick(model.draft.featurePicks) ??
      fightingStyleFromFeatGrants(model.draft.featGrants),
    [model.draft.featurePicks, model.draft.featGrants],
  )
  model.activeFightingStyleId = activeFightingStyleId
  const featureDarkvisionFt = useMemo(() => {
    // ABL-01: identity may be 0 while race (grant / name) still has 60 ft ТЗ.
    const raceDv = raceDarkvisionFallbackFt({
      grantDarkvision: model.draft.raceGrant?.darkvision,
      slug: model.draft.raceGrant?.slug,
      parentSlug: model.draft.raceGrant?.parentSlug,
      raceName: model.draft.raceName,
    })
    const baseDarkvision = Math.max(
      Math.max(model.draft.identity.darkvision, raceDv) +
        thirdEyeDarkvisionBonus(model.draft.play.resources),
      thirdEyeDarkvisionFloor2024(model.draft.play.resources),
    )
    return darkvisionFtFromFeatures({
      features: model.unlockedFeatures,
      baseDarkvision,
      rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014',
    })
  }, [
    model.unlockedFeatures,
    model.draft.identity.darkvision,
    model.draft.play.resources,
    model.draft.raceGrant?.darkvision,
    model.draft.raceGrant?.slug,
    model.draft.raceGrant?.parentSlug,
    model.draft.raceName,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])
  model.featureDarkvisionFt = featureDarkvisionFt

  const featureBlindsightFt = useMemo(
    () =>
      blindsightFtFromFeatures({
        features: model.unlockedFeatures ?? [],
        rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition,
      }),
    [model.unlockedFeatures, model.rulesEdition, model.baseCharacter?.rules_edition],
  )
  model.featureBlindsightFt = featureBlindsightFt

  const passives = useMemo(() => {
    const modFor = (skillKey: string) => {
      const def = SKILL_DEFS.find((skill) => skill.key === skillKey)
      if (!def) return 0
      const state = model.draft.skills[skillKey]
      return skillModifierFromState({
        abilityMod: abilityModifier(model.draft.abilities[def.base]),
        proficiencyBonus,
        isProficient: state.is_proficient,
        isExpertise: state.is_expertise,
      })
    }
    return {
      perception: passiveScore(modFor('perception')) + featPassiveBonus,
      investigation: passiveScore(modFor('investigation')) + featPassiveBonus,
      insight: passiveScore(modFor('insight')),
    }
  }, [model.draft.abilities, model.draft.skills, proficiencyBonus, featPassiveBonus])
  model.passives = passives

  const auraSaveBonus = useMemo(
    () =>
      saveBonusFromFeatures({
        features: model.unlockedFeatures,
        abilities: model.draft.abilities,
      }),
    [model.unlockedFeatures, model.draft.abilities],
  )
  model.auraSaveBonus = auraSaveBonus

  const gearEffects = useMemo(
    () =>
      aggregateGearEffects({
        items: model.draft.inventory.items,
        attunements: model.draft.attunements,
        gate: {
          classes: model.draft.classes,
          raceCatalogId: model.draft.raceCatalogId,
          raceSlug: model.draft.raceGrant?.slug ?? null,
          raceParentSlug: model.draft.raceGrant?.parentSlug ?? null,
          alignmentSlug: model.draft.identity.alignment,
          alignmentUnresolved: Boolean(model.draft.identity.alignmentText),
        },
      }),
    [
      model.draft.inventory.items,
      model.draft.attunements,
      model.draft.classes,
      model.draft.raceCatalogId,
      model.draft.raceGrant,
      model.draft.identity.alignment,
      model.draft.identity.alignmentText,
    ],
  )
  model.gearEffects = gearEffects

  const gearInitiativeCheckBonus =
    (gearEffects.abilityCheckBonuses.all ?? 0) +
    (gearEffects.abilityCheckBonuses.dex ?? 0)
  /** 2014 Jack of All Trades: initiative is a Dexterity check without proficiency. */
  const jackInitiativeBonus2014 =
    model.rulesEdition !== '2024'
      ? jackOfAllTradesBonus2014({
          bardLevel: model.draft.classes
            .filter((row) => resolveClassFeatureSlug(row.name) === 'bard')
            .reduce((sum, row) => sum + Math.max(0, Math.floor(row.level) || 0), 0),
          proficiencyBonus,
          includesProficiency: false,
        })
      : 0
  model.jackInitiativeBonus2014 = jackInitiativeBonus2014
  const totalInitiativeBonus =
    featInitiativeBonus +
    featureInitiativeBonus +
    raceInitiativeBonus +
    effectInitiativeBonus +
    gearInitiativeCheckBonus +
    jackInitiativeBonus2014
  model.totalInitiativeBonus = totalInitiativeBonus

  const armorPiecesForSpeed = useMemo(
    () => equippedArmorPieces(model.draft.inventory.items),
    [model.draft.inventory.items],
  )
  model.armorPiecesForSpeed = armorPiecesForSpeed
  const rangerLevelForRoving = useMemo(() => {
    let level = 0
    for (const row of model.draft.classes) {
      if (resolveClassFeatureSlug(row.name) === 'ranger') {
        level = Math.max(level, Math.floor(row.level || 0))
      }
    }
    return level
  }, [model.draft.classes])
  model.rangerLevelForRoving = rangerLevelForRoving
  const displaySpeedAuto = useMemo(() => {
    const wearingHeavy = armorPiecesForSpeed.armor?.kind === 'heavy'
    const wearingArmorOrShield = Boolean(
      armorPiecesForSpeed.armor || armorPiecesForSpeed.shield,
    )
    const edition2024 =
      (model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014') === '2024'
    const classBonus = classWalkSpeedBonusFt({
      classes: model.draft.classes,
      wearingHeavyArmor: wearingHeavy,
      wearingArmorOrShield,
      rulesEdition: edition2024 ? '2024' : '2014',
    })
    const classBonusMax = classWalkSpeedBonusFt({
      classes: model.draft.classes,
      wearingHeavyArmor: false,
      wearingArmorOrShield: false,
      rulesEdition: edition2024 ? '2024' : '2014',
    })
    const song2024 = bladesongBonuses2024({
      rulesEdition: edition2024 ? '2024' : '2014',
      subclassSlug:
        Object.values(model.subclassSlugByEntryId ?? {}).find(
          (slug): slug is string =>
            typeof slug === 'string' && slug.toLowerCase().includes('bladesinger'),
        ) ?? null,
      resources: model.draft.play.resources,
      intelligenceScore: model.draft.abilities.int ?? 10,
      wizardLevel:
        model.draft.classes.find((row) => /волшебник|wizard/i.test(row.name))?.level ?? 0,
    })
    const song = edition2024
      ? song2024
      : bladesongBonuses({
          resources: model.draft.play.resources,
          intelligenceScore: model.draft.abilities.int ?? 10,
        })
    const alacrityBonus = edition2024
      ? auraOfAlacritySpeedBonusFt2024(model.unlockedFeatures ?? [])
      : 0
    const base =
      (resolveWalkSpeedFt({
        storedSpeed: model.draft.speed,
        raceSpeed: model.draft.raceGrant?.speed ?? null,
        classBonusFt: classBonus,
        classBonusFtMax: classBonusMax,
        featBonusFt: model.featSpeedBonusFt,
        gearBonusFt: gearEffects.speedBonusFt,
      }) ?? 0) +
      song.speed +
      (model.infusionBonuses?.speedWalkBonusFt ?? 0) +
      alacrityBonus
    const effectMods = speedModsFromActiveEffects(model.draft.play.effects)
    return applySpeedModsToWalk(base, effectMods)
  }, [
    armorPiecesForSpeed,
    model.draft.classes,
    model.draft.speed,
    model.draft.play.resources,
    model.draft.abilities.int,
    model.draft.raceGrant?.speed,
    model.featSpeedBonusFt,
    gearEffects.speedBonusFt,
    model.draft.play.effects,
    model.infusionBonuses?.speedWalkBonusFt,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
    model.unlockedFeatures,
  ])
  model.displaySpeedAuto = displaySpeedAuto

  const displaySpeedWalkNoFeat = useMemo(() => {
    const wearingHeavy = armorPiecesForSpeed.armor?.kind === 'heavy'
    const wearingArmorOrShield = Boolean(
      armorPiecesForSpeed.armor || armorPiecesForSpeed.shield,
    )
    const edition2024 =
      (model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014') === '2024'
    const classBonus = classWalkSpeedBonusFt({
      classes: model.draft.classes,
      wearingHeavyArmor: wearingHeavy,
      wearingArmorOrShield,
      rulesEdition: edition2024 ? '2024' : '2014',
    })
    const classBonusMax = classWalkSpeedBonusFt({
      classes: model.draft.classes,
      wearingHeavyArmor: false,
      wearingArmorOrShield: false,
      rulesEdition: edition2024 ? '2024' : '2014',
    })
    const song2024 = bladesongBonuses2024({
      rulesEdition: edition2024 ? '2024' : '2014',
      subclassSlug:
        Object.values(model.subclassSlugByEntryId ?? {}).find(
          (slug): slug is string =>
            typeof slug === 'string' && slug.toLowerCase().includes('bladesinger'),
        ) ?? null,
      resources: model.draft.play.resources,
      intelligenceScore: model.draft.abilities.int ?? 10,
      wizardLevel:
        model.draft.classes.find((row) => /волшебник|wizard/i.test(row.name))?.level ?? 0,
    })
    const song = edition2024
      ? song2024
      : bladesongBonuses({
          resources: model.draft.play.resources,
          intelligenceScore: model.draft.abilities.int ?? 10,
        })
    const alacrityBonus = edition2024
      ? auraOfAlacritySpeedBonusFt2024(model.unlockedFeatures ?? [])
      : 0
    const base =
      (resolveWalkSpeedFt({
        storedSpeed: model.draft.speed,
        raceSpeed: model.draft.raceGrant?.speed ?? null,
        classBonusFt: classBonus,
        classBonusFtMax: classBonusMax,
        featBonusFt: 0,
        gearBonusFt: gearEffects.speedBonusFt,
      }) ?? 0) +
      song.speed +
      (model.infusionBonuses?.speedWalkBonusFt ?? 0) +
      alacrityBonus
    const effectMods = speedModsFromActiveEffects(model.draft.play.effects)
    return applySpeedModsToWalk(base, effectMods)
  }, [
    armorPiecesForSpeed,
    model.draft.classes,
    model.draft.speed,
    model.draft.play.resources,
    model.draft.play.effects,
    model.draft.abilities.int,
    model.draft.raceGrant?.speed,
    gearEffects.speedBonusFt,
    model.infusionBonuses?.speedWalkBonusFt,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
    model.unlockedFeatures,
    model.subclassSlugByEntryId,
  ])
  model.displaySpeedWalkNoFeat = displaySpeedWalkNoFeat

  const formHeaderVitals = useMemo(
    () =>
      wildShapeHeaderVitals2024({
        rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition,
        formStats: activeBeastWildShape(model.draft.companions)?.stats ?? null,
      }),
    [
      model.rulesEdition,
      model.baseCharacter?.rules_edition,
      model.draft.companions,
    ],
  )
  model.wildShapeFormLabel2024 = formHeaderVitals?.labelRu ?? null

  const displaySpeed = useMemo(() => {
    if (formHeaderVitals) return formHeaderVitals.speedWalk
    return withSpeedBonus({
      core: displaySpeedAuto,
      target: 'speed',
      modifiers: model.draft.modifiers,
      vars: model.formulaVarsBase ?? {},
    })
  }, [
    formHeaderVitals,
    displaySpeedAuto,
    model.draft.modifiers,
    model.formulaVarsBase,
  ])
  model.displaySpeed = displaySpeed

  const displayClimbSpeed = useMemo(() => {
    if (formHeaderVitals) return formHeaderVitals.speedClimb
    const edition2024 =
      (model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014') === '2024'
    const core = withSpeedBonus({
      core: model.draft.climbSpeed,
      target: 'speed_climb',
      modifiers: model.draft.modifiers,
      vars: model.formulaVarsBase ?? {},
    })
    if (!edition2024) return core
    const wearingHeavy = armorPiecesForSpeed.armor?.kind === 'heavy'
    return applyRovingClimbSwim({
      walkFt: displaySpeedAuto,
      climb: core,
      swim: null,
      rangerLevel: rangerLevelForRoving,
      wearingHeavyArmor: wearingHeavy,
      rulesEdition: '2024',
    }).climb
  }, [
    formHeaderVitals,
    model.draft.climbSpeed,
    model.draft.modifiers,
    model.formulaVarsBase,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
    displaySpeedAuto,
    armorPiecesForSpeed,
    rangerLevelForRoving,
  ])
  model.displayClimbSpeed = displayClimbSpeed

  const displaySwimSpeed = useMemo(() => {
    if (formHeaderVitals) return formHeaderVitals.speedSwim
    const edition2024 =
      (model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014') === '2024'
    const core = withSpeedBonus({
      core: model.draft.swimSpeed,
      target: 'speed_swim',
      modifiers: model.draft.modifiers,
      vars: model.formulaVarsBase ?? {},
    })
    if (!edition2024) return core
    const wearingHeavy = armorPiecesForSpeed.armor?.kind === 'heavy'
    return applyRovingClimbSwim({
      walkFt: displaySpeedAuto,
      climb: null,
      swim: core,
      rangerLevel: rangerLevelForRoving,
      wearingHeavyArmor: wearingHeavy,
      rulesEdition: '2024',
    }).swim
  }, [
    formHeaderVitals,
    model.draft.swimSpeed,
    model.draft.modifiers,
    model.formulaVarsBase,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
    displaySpeedAuto,
    armorPiecesForSpeed,
    rangerLevelForRoving,
  ])
  model.displaySwimSpeed = displaySwimSpeed

  const displayFlySpeedAuto = useMemo(() => {
    const mods = speedModsFromActiveEffects(model.draft.play.effects)
    const raceSlug = model.draft.raceGrant?.slug ?? null
    const armorKind = armorPiecesForSpeed.armor?.kind ?? null
    // B-08 / B29: racial flight (aarakocra, fairy, owlin, EEPC) gated by medium/heavy armor.
    const armorGate = raceFlightArmorGate(
      raceSlug,
      model.draft.raceGrant?.legacyTraitId ?? model.draft.raceGrantPicks?.legacyTraitId,
    )
    const grant = model.draft.raceGrant
    const racialFlyEqualsWalk =
      grant?.flyEqualsWalk === true ||
      inferRacialFlyEqualsWalk({
        slug: grant?.slug,
        raceWalkFt: grant?.speed ?? 0,
        resolvedFlyFt: grant?.movement?.fly ?? model.draft.flySpeed,
      })
    const resolved = resolveDisplayFlySpeed({
      baseFly: model.draft.flySpeed,
      walkSpeed: displaySpeedAuto,
      flyEqualWalk: mods.flyEqualWalk,
      racialFlyEqualsWalk,
      flySpeedFt: mods.flySpeedFt,
      armorKind,
      armorGate,
    })
    model.displayFlySpeedNote = resolved.note
    return resolved.fly
  }, [
    model.draft.play.effects,
    model.draft.flySpeed,
    model.draft.raceGrant?.slug,
    model.draft.raceGrant?.flyEqualsWalk,
    model.draft.raceGrant?.speed,
    model.draft.raceGrant?.movement,
    model.draft.raceGrant?.legacyTraitId,
    model.draft.raceGrantPicks?.legacyTraitId,
    displaySpeedAuto,
    armorPiecesForSpeed.armor?.kind,
  ])
  model.displayFlySpeedAuto = displayFlySpeedAuto

  const displayFlySpeed = useMemo(() => {
    if (formHeaderVitals) return formHeaderVitals.speedFly
    return withSpeedBonus({
      core: displayFlySpeedAuto,
      target: 'speed_fly',
      modifiers: model.draft.modifiers,
      vars: model.formulaVarsBase ?? {},
    })
  }, [
    formHeaderVitals,
    displayFlySpeedAuto,
    model.draft.modifiers,
    model.formulaVarsBase,
  ])
  model.displayFlySpeed = displayFlySpeed

  model.raceSaveAdvantageNotes = useMemo(() => {
    const rows = raceSaveAdvantageSources({
      slug: model.draft.raceGrant?.slug ?? null,
      parentSlug: model.draft.raceGrant?.parentSlug ?? null,
    })
    const note = formatRaceSaveAdvantageNote(rows)
    const notes = note ? note.split(' · ') : []
    if (
      (model.draft.featGrants ?? []).some((row: { applied?: { flags?: string[] } }) =>
        (row.applied?.flags ?? []).some(
          (flag) => String(flag).toLowerCase().replace(/-/g, '_') === 'infernal_constitution',
        ),
      )
    ) {
      notes.push('Инфернальное телосложение: преимущество на спасы от отравления')
    }
    if (model.rulesEdition === '2024') {
      const spellNote = spellResistanceSaveNote2024(
        wizard2024Flags(
          wizard2024Context({
            rulesEdition: model.rulesEdition,
            classes: model.draft.classes,
            subclassSlugByEntryId: model.subclassSlugByEntryId,
          }),
        ),
      )
      if (spellNote) notes.push(spellNote)
    }
    return notes
  }, [
    model.draft.raceGrant?.slug,
    model.draft.raceGrant?.parentSlug,
    model.rulesEdition,
    model.draft.classes,
    model.subclassSlugByEntryId,
    model.draft.featGrants,
  ])
}
