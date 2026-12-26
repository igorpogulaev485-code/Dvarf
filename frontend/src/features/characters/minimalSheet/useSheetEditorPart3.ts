/** Состояние и эффекты листа, часть 3. Порядок хуков совпадает с прежним компонентом. */
import type { SheetModel } from './sheetModel'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getCharacter, updateCharacter } from '../../../shared/api/characters'
import { ApiRequestError } from '../../../shared/api/client'
import { publishSheetSync } from '../../../shared/sync/characterSheetChannel'
import { adoptServerSheetVersion } from './sheetVersionSync'
import { formatClassSummary, totalCharacterLevel } from '../../../shared/dnd/classLevels'
import { armorKindLabel, computeArmorClass, mageArmorCompetingFormula, wornArmorBeatsNatural } from '../../../shared/dnd/armor'
import {
  pickUnarmoredDefense2014,
  resolveUnarmoredDefenseCandidates2014,
} from '../../../shared/dnd/monk2014Features'
import {
  abilityFloorsFromActiveEffects,
  acFormulasFromActiveEffects,
  acMinFromActiveEffects,
  darkvisionFromActiveEffects,
  speedModsFromActiveEffects,
  spellAttackBonusFromActiveEffects,
} from '../../../shared/dnd/activeEffects'
import { bladesongBonuses } from '../../../shared/dnd/wizardTradition'
import {
  bladesongBonuses2024,
  enchantingOratorSkillBonus2024,
} from '../../../shared/dnd/wizardBook2024Features'
import { buildSheetFormulaVars } from '../../../shared/dnd/formulas'
import {
  abilityCheckBonus,
  abilitySaveBonus,
  applyAbilityScoreBonuses,
  applyBonusStack,
  bonusesForTarget,
  formatBonusSummary,
  modifiersToSheet,
} from '../modifiers'
import { resolveRaceGrantDef } from '../../../shared/dnd/raceGrants'
import { DEFAULT_ABILITY_SCORE_MAX, clampAbilityScore, resolveAbilityMaxes } from '../../../shared/dnd/abilityScoreCaps'
import { applyHpDelta, constitutionHpDelta } from '../../../shared/dnd/constitutionHp'
import {
  applyPassiveHpReconcile,
  expectedPassiveHpBonuses,
  hasDwarvenToughness,
  passiveHpBonusesEqual,
} from '../../../shared/dnd/hpPassiveBonuses'
import { syncPrimalChampion } from '../../../shared/dnd/primalChampion'
import { pietyAbilityMaxes, syncPietyChampion } from '../../../shared/dnd/therosPiety'
import { customFeaturesToSheet } from '../customFeatures'
import {
  appendSpellCastModifiers,
  applyGearAbilityScores,
  attunedItemIdSet,
  gearDarkvisionFt,
  resolveGearAcBonus,
} from '../gearEffects'
import { passiveScore, skillModifierFromState } from '../../../shared/dnd/passives'
import { syncGearCompanions, syncGearGrantSpells, syncGearResources } from '../gearGrantsSync'
import { syncMountCompanions } from '../mountGearCompanions'
import { syncArtificerSubclassCompanions } from '../artificer2014Companions'
import { syncArtificer2014InfusionInventory } from '../../../shared/dnd/artificer2014InfusionInventory'
import { syncHomunculusCompanion } from '../homunculusCompanion'
import { proficiencyBonusForLevel } from '../spells'
import { syncArtifactSetBonuses } from '../artifactGear'
import { listShieldItems } from '../heldEquip'
import { attunementsToSheet } from '../attunement'
import { classLevelsToSheet } from '../classLevels'
import { naturalArmorFromFeatGrants, sumFeatHpPerLevel } from '../../../shared/dnd/featGrants'
import {
  applyMediumArmorMasterCap,
  dualWielderAcBonus,
  revenantBladeAcBonus,
} from '../../../shared/dnd/b07FeatCombat'
import {
  proficiencyBonusForTotalLevel,
  resolveClassFeatureSlug,
} from '../../../shared/dnd/classFeatures'
import { classWalkSpeedBonusFt } from '../../../shared/dnd/classMovement'
import {
  featurePicksToSheet,
  mergeFeaturePicksPreservingNonEmpty,
  readFeaturePicks,
  rebindStaleMetamagicPicks,
} from '../../../shared/dnd/featurePicks'
import { listSorcererClassEntryIds } from '../../../shared/dnd/sorcererMetamagicIds'
import { weaponMasteryToSheet } from '../../../shared/dnd/weaponMastery'
import { classOptions2024ToSheet } from '../../../shared/dnd/edition2024ClassOptions'
import {
  DIVINE_ORDER_THAUMATURGE,
  readDivineOrder2024,
  thaumaturgeSkillBonus2024,
} from '../../../shared/dnd/cleric2024Features'
import {
  landChoiceByEntryId2024,
  magicianSkillBonus2024,
  PRIMAL_ORDER_MAGICIAN,
  readPrimalOrder2024,
} from '../../../shared/dnd/druid2024Features'
import { mergeVestigeDomainIntoLandChoiceMap2024 } from '../../../shared/dnd/warlockBook2024Features'
import {
  computeProgression2024,
  snapshotToSheetFragment2024,
} from '../../../shared/dnd/edition2024Classes'
import { fightingStyleAcBonusFromIds } from '../../../shared/dnd/fightingStyles'
import { forgeDomainAcBonus } from '../forgeDomainEffects'
import { simicCarapaceAcBonus } from '../../../shared/dnd/simicEnhancement'
import {
  dragonAncestorChaCheckBonus,
  elegantCourtierPersuasionBonus,
  hasDraconicResilienceFeature,
  remarkableAthleteCheckBonus,
} from '../featureCombatBonuses'
import { aggregateInfusionBonuses } from '../../../shared/dnd/infusionEffects'
import { infusionAcFromSharedEffects } from '../../../shared/dnd/infusionItems'
import {
  coverBonusBeyondEffects,
  hasFortifiedHalfCover,
} from '../../../shared/dnd/o08ActionsCoverConditions'
import { activeBeastWildShape, beastPhysicalOverlay } from '../wildShape'
import {
  moonConSaveBonusInForm2024,
  wildShapeHeaderVitals2024,
} from '../../../shared/dnd/druid2024Features'
import { syncPactBladeAttack } from '../pactBladeAttack'
import { syncRangerConclaveSpells } from '../rangerConclaveSpells'
import { syncPrimalAwarenessSpells } from '../primalAwarenessSpells'
import { isReplacementTaken } from '../../../shared/dnd/featureReplacement'
import { syncSorcererOriginSpells } from '../sorcererOriginSpells'
import { syncDruidicWarriorCantrips } from '../druidicWarrior'
import { syncBlessedWarriorCantrips } from '../blessedWarrior'
import {
  resolveForgeBlessingPinState,
  healForgeBlessingPoolDesync,
  stripForgeBlessing,
  withForgeBlessingPoolSpentIfPinned,
} from '../forgeBlessing'
import { syncDruidCircleSpells } from '../druidCircleSpells'
import { reconcileDruidStartWeapons } from '../classEffects'
import { withDruidicLanguage } from '../languagesTools'
import { syncPactChainFamiliar } from '../pactChainEffects'
import { syncCastWithoutSlotGrants } from '../castWithoutSlots'
import { syncPactTomeCantrips } from '../pactTomeEffects'
import { syncMagicalSecrets } from '../bardSecretsSync'
import { ensureBardSpells2024 } from '../bardSpellCatalog2024'
import {
  bardicInspirationDieLabelRu2024,
  danceAcFormula2024,
  danceFootworkActive2024,
  hasDazzlingFootwork2024,
  jackOfAllTradesBonus2024,
} from '../../../shared/dnd/bard2024Features'
import { jackOfAllTradesBonus2014 } from '../../../shared/dnd/bard2014JackOfAllTrades'
import {
  geniesSplendorAcFormula2024,
  hasGeniesSplendor2024,
} from '../../../shared/dnd/paladinBook2024Features'
import {
  isMantleCommandSpell,
  MANTLE_CONCENTRATION_ID,
  stripMantleCommand,
  stripSpiritSessionSpells,
} from '../../../shared/dnd/bardCollege'
import { ensurePactTomeSpellCatalog, resolvePactTomeCantripFromOptions } from '../PactTomeCantripsPicker'
import { spellOptionsForPactTomeCantrips } from '../../../shared/dnd/featSpellListOptions'
import { sheetUiToPatch } from '../playDeskUi'
import { identityExtrasToSheet } from '../identity'
import {
  type InventoryItem,
  equippedArmorPieces,
  inventoryToSheet,
  shieldAcContribution,
} from '../inventory'
import { playToSheet } from '../play'
import { spellsToSheet } from '../spells'
import { textBlocksToSheet } from '../textBlocks'
import {
  ABILITY_KEYS,
  SKILL_DEFS,
  abilityModifier,
  asRecord,
  type AbilityKey,
} from '../sheetTypes'

export function useSheetEditorPart3(model: SheetModel) {
  const classSpeedHint = useMemo(() => {
    const wearingHeavy = model.armorPiecesForSpeed.armor?.kind === 'heavy'
    const wearingArmorOrShield = Boolean(
      model.armorPiecesForSpeed.armor || model.armorPiecesForSpeed.shield,
    )
    const classBonus = classWalkSpeedBonusFt({
      classes: model.draft.classes,
      wearingHeavyArmor: wearingHeavy,
      wearingArmorOrShield,
      rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014',
    })
    const bits: string[] = []
    if (model.featSpeedBonusFt) bits.push(`черта +${model.featSpeedBonusFt}`)
    if (classBonus) bits.push(`класс +${classBonus}`)
    if (model.gearEffects.speedBonusFt) {
      bits.push(
        `предметы ${model.gearEffects.speedBonusFt >= 0 ? '+' : ''}${model.gearEffects.speedBonusFt}`,
      )
    }
    const effectSpeed = speedModsFromActiveEffects(model.draft.play.effects)
    if (effectSpeed.notes.length) bits.push(...effectSpeed.notes)
    return bits.length ? bits.join(', ') : null
  }, [
    model.armorPiecesForSpeed,
    model.draft.classes,
    model.featSpeedBonusFt,
    model.gearEffects.speedBonusFt,
    model.draft.play.effects,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])
  model.classSpeedHint = classSpeedHint
  model.effectSpeedMods = speedModsFromActiveEffects(model.draft.play.effects)

  const speedWalkFeatAutoLines = useMemo(
    () =>
      model.draft.featGrants
        .filter((row) => (row.applied.speedBonus ?? 0) > 0)
        .map((row) => ({
          id: `feat-speed-${row.id}`,
          label: row.nameRu,
          ft: row.applied.speedBonus,
        })),
    [model.draft.featGrants],
  )
  model.speedWalkFeatAutoLines = speedWalkFeatAutoLines

  const attunedItemIds = useMemo(
    () =>
      new Set(
        model.draft.attunements
          .map((slot) => slot.item_id)
          .filter((id): id is string => Boolean(id)),
      ),
    [model.draft.attunements],
  )
  model.attunedItemIds = attunedItemIds

  // Live sources only (class/archetype + active inventory). Baked sheet.max_score
  // is written on save from this resolve — so unequipping an artifact drops the cap.
  const abilityCeilings = useMemo(() => {
    const resolved = resolveAbilityMaxes({
      classes: model.draft.classes,
      rulesEdition: model.rulesEdition,
      inventoryItems: model.draft.inventory.items.map((item) => {
        const extra = item as InventoryItem & {
          item_kind?: string
          magic_mods?: Record<string, unknown> | null
          artifact_snapshot?: Record<string, unknown> | null
        }
        return {
          id: item.id,
          name: item.name,
          qty: item.qty,
          equipped: item.equipped,
          item_kind: extra.item_kind ?? 'other',
          requires_attunement: item.requires_attunement,
          magic_mods: extra.magic_mods ?? null,
          artifact_snapshot: extra.artifact_snapshot ?? null,
          effects: item.effects,
        }
      }),
      attunedItemIds,
    })
    const pietyMaxes = pietyAbilityMaxes(model.draft.piety)
    for (const key of ABILITY_KEYS) {
      const pietyMax = pietyMaxes[key]
      if (pietyMax != null && pietyMax > resolved[key].max) {
        resolved[key] = {
          max: pietyMax,
          sources: ['Благочестие: поборник'],
          raised: pietyMax > DEFAULT_ABILITY_SCORE_MAX,
        }
      }
    }
    // Monk 2024 Body and Mind: DEX/WIS cap 25.
    const bodyMind = model.progression2024?.scales?.['monk:body_and_mind'] as
      | { dex?: number; wis?: number; cap?: number }
      | undefined
    if (
      (model.rulesEdition ?? model.baseCharacter?.rules_edition) === '2024' &&
      bodyMind &&
      typeof bodyMind.cap === 'number' &&
      bodyMind.cap > 0
    ) {
      for (const key of ['dex', 'wis'] as const) {
        if ((bodyMind[key] ?? 0) <= 0) continue
        if (bodyMind.cap > resolved[key].max) {
          resolved[key] = {
            max: bodyMind.cap,
            sources: ['Тело и разум'],
            raised: bodyMind.cap > DEFAULT_ABILITY_SCORE_MAX,
          }
        }
      }
    }
    return resolved
  }, [
    model.draft.classes,
    model.draft.inventory.items,
    attunedItemIds,
    model.draft.piety,
    model.progression2024?.scales,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])
  model.abilityCeilings = abilityCeilings

  // W-04: пересчёт бонусов сета при смене экипировки / аттюна
  useEffect(() => {
    model.setDraft((prev) => {
      if (!prev.artifactSets?.length) return prev
      const sheetLike: Record<string, unknown> = {
        inventory: { items: prev.inventory.items },
        attunements: prev.attunements,
        artifact_sets: prev.artifactSets,
      }
      const synced = syncArtifactSetBonuses(sheetLike)
      const inv = synced.inventory as { items?: unknown[] } | undefined
      const nextItems = Array.isArray(inv?.items) ? inv!.items! : prev.inventory.items
      const bonusKey = (items: unknown[]) =>
        items
          .filter((row) => row && typeof row === 'object' && (row as { artifact_set_bonus?: boolean }).artifact_set_bonus)
          .map((row) => String((row as { id?: string }).id || ''))
          .sort()
          .join('|')
      if (bonusKey(prev.inventory.items) === bonusKey(nextItems)) return prev
      return {
        ...prev,
        inventory: { ...prev.inventory, items: nextItems as typeof prev.inventory.items },
      }
    })
  }, [model.draft.inventory.items, model.draft.attunements, model.draft.artifactSets])

  useEffect(() => {
    model.setDraft((prev) => {
      const grantTools = (prev.classGrants ?? []).flatMap((row) => row.tools ?? [])
      const subTools = (prev.subclassGrants ?? []).flatMap((row) => row.tools ?? [])
      const merged = [...prev.identity.tools]
      let changed = false
      for (const tool of [...grantTools, ...subTools]) {
        const name = String(tool).trim()
        if (!name) continue
        if (
          merged.some(
            (row) => row.trim().toLowerCase() === name.toLowerCase(),
          )
        ) {
          continue
        }
        merged.push(name)
        changed = true
      }
      if (!changed) return prev
      return {
        ...prev,
        identity: { ...prev.identity, tools: merged },
      }
    })
  }, [model.draft.classGrants, model.draft.subclassGrants])

  // Keep gear-granted companions / charge pools / spells / slot deltas in sync.
  // C-03: also mount inventory cards + Homunculus Servant infusion.
  useEffect(() => {
    model.setDraft((prev) => {
      const resources = syncGearResources(prev.play.resources, model.gearEffects)
      let companions = syncGearCompanions(prev.companions, model.gearEffects)
      companions = syncMountCompanions(companions, prev.inventory.items)
      const art = prev.classes.find((row) =>
        /изобретател|артефактор|artificer/i.test(row.name),
      )
      const intScore = model.effectiveAbilities?.int ?? prev.abilities?.int ?? 10
      const spellMod = abilityModifier(intScore)
      const pb = proficiencyBonusForLevel(model.characterLevel || 1)
      companions = syncHomunculusCompanion({
        companions,
        featurePicks: prev.featurePicks,
        artificerClassEntryId: art?.id ?? null,
        artificerLevel: art?.level ?? 1,
        intelligenceMod: spellMod,
        characterLevel: model.characterLevel || 1,
        spellAttackBonus: spellMod + pb,
      })
      companions = syncArtificerSubclassCompanions({
        companions,
        featurePicks: prev.featurePicks,
        artificerClassEntryId: art?.id ?? null,
        rulesEdition: model.rulesEdition,
        templateCtx: {
          hostClassLevel: art?.level ?? 1,
          characterLevel: model.characterLevel || 1,
          hostIntMod: spellMod,
          spellMod,
          rulesEdition: model.rulesEdition,
        },
      })
      const spells = syncGearGrantSpells(prev.spells, model.gearEffects)
      let items = prev.inventory.items
      if ((model.rulesEdition ?? '2014') === '2014' && art) {
        const nextItems = syncArtificer2014InfusionInventory({
          classes: prev.classes,
          featurePicks: prev.featurePicks,
          items: prev.inventory.items.map((row) => ({
            id: row.id,
            name: row.name,
            qty: row.qty,
            equipped: row.equipped,
            notes: row.notes ?? '',
            requires_attunement: row.requires_attunement,
            catalog_slug: row.catalog_slug ?? null,
          })),
        })
        if (JSON.stringify(nextItems) !== JSON.stringify(items.map((row) => ({
          id: row.id,
          name: row.name,
          qty: row.qty,
          equipped: row.equipped,
          notes: row.notes ?? '',
          requires_attunement: row.requires_attunement,
          catalog_slug: row.catalog_slug ?? null,
        })))) {
          items = nextItems.map((row) => {
            const cur = prev.inventory.items.find((i) => i.id === row.id)
            if (cur) {
              return {
                ...cur,
                name: row.name,
                notes: row.notes,
                requires_attunement: row.requires_attunement ?? cur.requires_attunement,
                catalog_slug: row.catalog_slug ?? cur.catalog_slug,
              }
            }
            return {
              id: row.id,
              name: row.name,
              catalog_id: null,
              catalog_slug: row.catalog_slug ?? null,
              qty: row.qty,
              weight_lb: null,
              equipped: false,
              armor_kind: 'none' as const,
              base_ac: null,
              notes: row.notes,
              requires_attunement: row.requires_attunement ?? false,
            }
          })
        }
      }
      const sameRes =
        resources.length === prev.play.resources.length &&
        resources.every((row, index) => {
          const cur = prev.play.resources[index]
          return (
            cur &&
            cur.id === row.id &&
            cur.max === row.max &&
            cur.name === row.name &&
            cur.reset === row.reset
          )
        })
      const sameComp =
        companions.length === prev.companions.length &&
        companions.every((row, index) => {
          const cur = prev.companions[index]
          return (
            cur &&
            cur.id === row.id &&
            cur.active === row.active &&
            cur.stats.hp === row.stats.hp &&
            cur.stats.hp_max === row.stats.hp_max
          )
        })
      const sameSpells =
        spells.known.length === prev.spells.known.length &&
        spells.known.every((row, index) => prev.spells.known[index]?.id === row.id) &&
        JSON.stringify(spells.gear_slot_deltas ?? {}) ===
          JSON.stringify(prev.spells.gear_slot_deltas ?? {}) &&
        [1, 2, 3, 4, 5, 6, 7, 8, 9].every((level) => {
          const a = spells.slots[String(level)]
          const b = prev.spells.slots[String(level)]
          return (a?.max ?? 0) === (b?.max ?? 0)
        })
      const sameItems =
        items.length === prev.inventory.items.length &&
        items.every((row, index) => {
          const cur = prev.inventory.items[index]
          return cur && cur.id === row.id && cur.notes === row.notes && cur.name === row.name
        })
      if (sameRes && sameComp && sameSpells && sameItems) return prev
      return {
        ...prev,
        companions,
        spells,
        inventory: { ...prev.inventory, items },
        play: { ...prev.play, resources },
      }
    })
  }, [
    model.gearEffects,
    model.draft.inventory.items,
    model.draft.featurePicks,
    model.draft.classes,
    model.characterLevel,
    model.effectiveAbilities?.int,
  ])

  // Sorcerer origin spells (Aberrant, Clockwork, Divine, Shadow, Lunar).
  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncSorcererOriginSpells({
        spells: prev.spells,
        classes: prev.classes,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
        featurePicks: prev.featurePicks,
        subclassGrants: prev.subclassGrants,
      })
      if (!synced.changed) return prev
      return {
        ...prev,
        spells: synced.spells,
        featurePicks: synced.featurePicks,
        subclassGrants: synced.subclassGrants,
      }
    })
  }, [
    model.draft.classes,
    model.draft.featurePicks,
    model.draft.subclassGrants,
    model.subclassSlugByEntryId,
  ])

  // Pact of the Blade weapon card.
  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncPactBladeAttack({
        weapons: prev.weapons,
        featurePicks: prev.featurePicks,
        classes: prev.classes,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
        inventoryItems: prev.inventory?.items ?? [],
      })
      if (!synced.changed) return prev
      return { ...prev, weapons: synced.weapons }
    })
  }, [
    model.draft.classes,
    model.draft.featurePicks,
    model.draft.weapons,
    model.draft.inventory?.items,
    model.subclassSlugByEntryId,
  ])

  // Gloom Stalker (etc.) bonus spells: keep always-prepared list in sync with level.
  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncRangerConclaveSpells({
        spells: prev.spells,
        classes: prev.classes,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells }
    })
  }, [model.draft.classes, model.subclassSlugByEntryId])

  // O-02: TCE Primal Awareness always-prepared + 1 free cast / long rest.
  useEffect(() => {
    model.setDraft((prev) => {
      const hasFeature = (model.unlockedFeatures ?? []).some(
        (f: { id?: string; classEntryId?: string }) =>
          f.id === 'primal_awareness_tasha' &&
          isReplacementTaken(prev.featurePicks, f.classEntryId ?? '', f.id ?? ''),
      )
      const synced = syncPrimalAwarenessSpells({
        spells: prev.spells,
        classes: prev.classes,
        hasFeature,
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells }
    })
  }, [model.draft.classes, model.draft.featurePicks, model.unlockedFeatures])

  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncDruidicWarriorCantrips({
        spells: prev.spells,
        featurePicks: prev.featurePicks,
        classes: prev.classes,
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells }
    })
  }, [model.draft.classes, model.draft.featurePicks])

  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncBlessedWarriorCantrips({
        spells: prev.spells,
        featurePicks: prev.featurePicks,
        classes: prev.classes,
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells }
    })
  }, [model.draft.classes, model.draft.featurePicks])

  const [bardSpells2024Tick, setBardSpells2024Tick] = useState(0)
  const hasBardClass = model.draft.classes.some(
    (row) => resolveClassFeatureSlug(row.name) === 'bard' && row.level > 0,
  )
  useEffect(() => {
    if (model.rulesEdition !== '2024' || !hasBardClass) return undefined
    let alive = true
    void ensureBardSpells2024().then(() => {
      if (alive) setBardSpells2024Tick((tick) => tick + 1)
    })
    return () => {
      alive = false
    }
  }, [model.rulesEdition, hasBardClass])

  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncMagicalSecrets({
        spells: prev.spells,
        featurePicks: prev.featurePicks,
        classes: prev.classes,
        edition: model.rulesEdition,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
      })
      const hasSpirits = Object.values(model.subclassSlugByEntryId).includes('college_of_spirits')
      const known = hasSpirits
        ? synced.spells.known
        : stripSpiritSessionSpells(synced.spells.known)
      const same =
        known.length === prev.spells.known.length &&
        known.every(
          (spell, index) =>
            spell.id === prev.spells.known[index]?.id &&
            spell.name === prev.spells.known[index]?.name &&
            spell.prepared_locked === prev.spells.known[index]?.prepared_locked,
        )
      if (same) return prev
      return { ...prev, spells: { ...prev.spells, known } }
    })
  }, [
    model.draft.classes,
    model.draft.featurePicks,
    model.subclassSlugByEntryId,
    model.rulesEdition,
    bardSpells2024Tick,
  ])

  useEffect(() => {
    model.setDraft((prev) => {
      const active = prev.play.concentration?.spell_id === MANTLE_CONCENTRATION_ID
      if (active || !prev.spells.known.some(isMantleCommandSpell)) return prev
      return {
        ...prev,
        spells: { ...prev.spells, known: stripMantleCommand(prev.spells.known) },
      }
    })
  }, [model.draft.play.concentration])

  useEffect(() => {
    model.setDraft((prev) => {
      const pinState = resolveForgeBlessingPinState(
        prev.inventory.items,
        prev.sheetUi.forgeBlessingPinnedItemId,
      )
      if (pinState.status === 'active') {
        const label = `Благословение кузницы: «${pinState.name}» закреплено`
        const spent = withForgeBlessingPoolSpentIfPinned(
          prev.play.resources,
          pinState,
          label,
        )
        if (!spent.changed) return prev
        return {
          ...prev,
          play: { ...prev.play, resources: spent.resources },
        }
      }
      const healed = healForgeBlessingPoolDesync(prev.play.resources, prev.inventory.items)
      if (healed.changed) {
        return {
          ...prev,
          play: { ...prev.play, resources: healed.resources },
        }
      }
      const pool = prev.play.resources.find((row) =>
        row.id.includes(':blessing_of_the_forge:'),
      )
      if (!pool || pool.used > 0) return prev
      const stripped = stripForgeBlessing(prev.inventory.items)
      if (!stripped.changed) return prev
      return { ...prev, inventory: { ...prev.inventory, items: stripped.items } }
    })
  }, [model.draft.play.resources, model.draft.sheetUi.forgeBlessingPinnedItemId, model.draft.inventory.items])

  // Wildfire (etc.) circle spells: always-prepared as druid for MC cast profiles.
  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncDruidCircleSpells({
        spells: prev.spells,
        classes: prev.classes,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
        featurePicks: prev.featurePicks,
        subclassGrants: prev.subclassGrants,
        rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition,
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells }
    })
  }, [
    model.draft.classes,
    model.draft.featurePicks,
    model.draft.subclassGrants,
    model.subclassSlugByEntryId,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])

  useEffect(() => {
    model.setDraft((prev) => {
      const hasDruid = prev.classes.some(
        (row) => row.level > 0 && /друид|druid/i.test(row.name),
      )
      const languages = withDruidicLanguage(prev.identity.languages, hasDruid)
      const weapons = reconcileDruidStartWeapons({
        classGrants: prev.classGrants,
        subclassWeaponKeys: prev.subclassGrants.flatMap((grant) => grant.weaponKeys),
        weapons: prev.identity.weapons,
      })
      if (!languages.changed && !weapons.changed) return prev
      return {
        ...prev,
        classGrants: weapons.changed ? weapons.classGrants : prev.classGrants,
        identity: {
          ...prev.identity,
          languages: languages.languages,
          weapons: weapons.changed ? weapons.weapons : prev.identity.weapons,
        },
      }
    })
  }, [model.draft.classes, model.draft.classGrants, model.draft.subclassGrants])

  // Pact of the Tome: materialize / revoke +3 any-list cantrips from feature picks.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      let rows: Awaited<ReturnType<typeof ensurePactTomeSpellCatalog>> = []
      try {
        rows = await ensurePactTomeSpellCatalog(model.rulesEdition)
      } catch {
        rows = []
      }
      if (cancelled) return
      const options = spellOptionsForPactTomeCantrips({ spells: rows })
      model.setDraft((prev) => {
        const synced = syncPactTomeCantrips({
          spells: prev.spells,
          featurePicks: prev.featurePicks,
          classes: prev.classes,
          edition: model.rulesEdition,
          invocations2024: prev.classOptions2024?.eldritch_invocations,
          resolveSpell: (slug) => resolvePactTomeCantripFromOptions(slug, options),
        })
        if (!synced.changed) return prev
        return { ...prev, spells: synced.spells }
      })
    })()
    return () => {
      cancelled = true
    }
  }, [
    model.draft.featurePicks,
    model.draft.classes,
    model.draft.classOptions2024?.eldritch_invocations,
    model.rulesEdition,
  ])

  // Pact of the Chain: Find Familiar as warlock ritual (card appears after cast).
  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncPactChainFamiliar({
        spells: prev.spells,
        featurePicks: prev.featurePicks,
        classes: prev.classes,
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells }
    })
  }, [model.draft.featurePicks, model.draft.classes])

  // Ritual books, at-will invocations, elemental discipline cards.
  useEffect(() => {
    model.setDraft((prev) => {
      const synced = syncCastWithoutSlotGrants({
        spells: prev.spells,
        inventory: prev.inventory,
        featurePicks: prev.featurePicks,
        featGrants: prev.featGrants,
        classes: prev.classes,
        subclassSlugByEntryId: model.subclassSlugByEntryId,
        characterLevel: totalCharacterLevel(prev.classes),
      })
      if (!synced.changed) return prev
      return { ...prev, spells: synced.spells, inventory: synced.inventory }
    })
  }, [
    model.draft.featurePicks,
    model.draft.classes,
    model.draft.featGrants,
    model.draft.spells,
    model.draft.inventory,
    model.subclassSlugByEntryId,
  ])

  const infusionBonuses = useMemo(
    () =>
      aggregateInfusionBonuses({
        featurePicks: model.draft.featurePicks,
        classes: model.draft.classes,
        wearingArmor: Boolean(model.armorPiecesForSpeed.armor),
        wearingShield: Boolean(model.armorPiecesForSpeed.shield),
        items: model.draft.inventory.items,
        attunedItemIds: attunedItemIdSet(model.draft.attunements),
      }),
    [
      model.draft.featurePicks,
      model.draft.classes,
      model.armorPiecesForSpeed.armor,
      model.armorPiecesForSpeed.shield,
      model.draft.inventory.items,
      model.draft.attunements,
    ],
  )
  model.infusionBonuses = infusionBonuses

  /** One list: sheet lines + class-scoped gear + held attuned focus infusion. */
  const spellCastModifiers = useMemo(() => {
    const fromEffects = spellAttackBonusFromActiveEffects(model.draft.play.effects)
    return appendSpellCastModifiers({
      modifiers: model.draft.modifiers,
      gear: model.gearEffects,
      infusionSpellAttack: infusionBonuses.spellAttackBonus + fromEffects,
    })
  }, [
    model.draft.modifiers,
    model.gearEffects,
    infusionBonuses.spellAttackBonus,
    model.draft.play.effects,
  ])
  model.spellCastModifiers = spellCastModifiers

  const effectiveDarkvisionFt = useMemo(() => {
    const fromBuffs = darkvisionFromActiveEffects(model.draft.play.effects)
    return Math.max(
      model.featureDarkvisionFt,
      gearDarkvisionFt(model.gearEffects),
      infusionBonuses.darkvisionFt,
      // Stone / spell buffs: never replace a higher race floor (dwarf 120 > stone 60).
      fromBuffs ?? 0,
    )
  }, [
    model.featureDarkvisionFt,
    model.gearEffects,
    infusionBonuses.darkvisionFt,
    model.draft.play.effects,
  ])
  model.effectiveDarkvisionFt = effectiveDarkvisionFt

  const ownFormulaVars = useMemo(() => {
    const mods = {
      str: abilityModifier(model.draft.abilities.str),
      dex: abilityModifier(model.draft.abilities.dex),
      con: abilityModifier(model.draft.abilities.con),
      int: abilityModifier(model.draft.abilities.int),
      wis: abilityModifier(model.draft.abilities.wis),
      cha: abilityModifier(model.draft.abilities.cha),
    }
    return buildSheetFormulaVars({
      mods,
      proficiencyBonus: model.proficiencyBonus,
      level: model.characterLevel,
    })
  }, [model.draft.abilities, model.proficiencyBonus, model.characterLevel])

  const gearAbilities = useMemo(() => {
    const boosted = applyAbilityScoreBonuses(
      model.draft.abilities,
      model.draft.modifiers,
      ownFormulaVars,
    )
    const effectFloors = abilityFloorsFromActiveEffects(model.draft.play.effects)
    const mergedFloors = { ...infusionBonuses.abilityFloor }
    for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const) {
      const a = mergedFloors[key] ?? 0
      const b = effectFloors[key] ?? 0
      const best = Math.max(a, b)
      if (best > 0) mergedFloors[key] = best
    }
    const withGear = applyGearAbilityScores(boosted, model.gearEffects, mergedFloors)
    // Monk 2024 Body and Mind: +4 DEX/WIS (cap 25) on effective scores.
    const bodyMind = model.progression2024?.scales?.['monk:body_and_mind'] as
      | { dex?: number; wis?: number; cap?: number }
      | undefined
    if (
      (model.rulesEdition ?? model.baseCharacter?.rules_edition) !== '2024' ||
      !bodyMind
    ) {
      return withGear
    }
    const cap = typeof bodyMind.cap === 'number' && bodyMind.cap > 0 ? bodyMind.cap : 25
    const next = { ...withGear }
    if ((bodyMind.dex ?? 0) > 0) {
      next.dex = Math.min(cap, withGear.dex + Math.floor(bodyMind.dex!))
    }
    if ((bodyMind.wis ?? 0) > 0) {
      next.wis = Math.min(cap, withGear.wis + Math.floor(bodyMind.wis!))
    }
    return next
  }, [
    model.draft.abilities,
    model.draft.modifiers,
    ownFormulaVars,
    model.gearEffects,
    infusionBonuses.abilityFloor,
    model.draft.play.effects,
    model.progression2024?.scales,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])
  model.gearAbilities = gearAbilities

  const formulaVarsBase = useMemo(() => {
    const mods = {
      str: abilityModifier(gearAbilities.str),
      dex: abilityModifier(gearAbilities.dex),
      con: abilityModifier(gearAbilities.con),
      int: abilityModifier(gearAbilities.int),
      wis: abilityModifier(gearAbilities.wis),
      cha: abilityModifier(gearAbilities.cha),
    }
    return buildSheetFormulaVars({
      mods,
      proficiencyBonus: model.proficiencyBonus,
      level: model.characterLevel,
    })
  }, [gearAbilities, model.proficiencyBonus, model.characterLevel])
  model.formulaVarsBase = formulaVarsBase

  const effectiveAbilities = useMemo(() => {
    const form = beastPhysicalOverlay(model.draft.companions)
    if (!form) return gearAbilities
    return {
      ...gearAbilities,
      ...(form.str != null ? { str: form.str } : {}),
      ...(form.dex != null ? { dex: form.dex } : {}),
      ...(form.con != null ? { con: form.con } : {}),
    }
  }, [gearAbilities, model.draft.companions])
  model.effectiveAbilities = effectiveAbilities

  const passivesFromGear = useMemo(() => {
    const gearChecks = model.gearEffects.abilityCheckBonuses
    const gearAll = gearChecks.all ?? 0
    const modFor = (skillKey: string) => {
      const def = SKILL_DEFS.find((skill) => skill.key === skillKey)
      if (!def) return 0
      const state = model.draft.skills[skillKey]
      const gearCheck = gearAll + (gearChecks[def.base] ?? 0)
      return (
        skillModifierFromState({
          abilityMod: abilityModifier(gearAbilities[def.base]),
          proficiencyBonus: model.proficiencyBonus,
          isProficient: Boolean(state?.is_proficient),
          isExpertise: Boolean(state?.is_expertise),
        }) +
        (model.gearEffects.skillBonuses[skillKey] ?? 0) +
        gearCheck
      )
    }
    const featPassive = model.featPassiveBonus ?? 0
    const bardLevelForPassives = model.draft.classes
      .filter((row) => resolveClassFeatureSlug(row.name) === 'bard')
      .reduce((sum, row) => sum + Math.max(0, Math.floor(row.level) || 0), 0)
    const insightState = model.draft.skills.insight
    const jackInsight =
      model.rulesEdition !== '2024'
        ? jackOfAllTradesBonus2014({
            bardLevel: bardLevelForPassives,
            proficiencyBonus: model.proficiencyBonus,
            includesProficiency: Boolean(
              insightState?.is_proficient || insightState?.is_expertise,
            ),
          })
        : 0
    return {
      perception: passiveScore(modFor('perception')) + featPassive,
      investigation: passiveScore(modFor('investigation')) + featPassive,
      insight: passiveScore(modFor('insight') + jackInsight),
    }
  }, [
    gearAbilities,
    model.draft.skills,
    model.draft.classes,
    model.proficiencyBonus,
    model.featPassiveBonus,
    model.rulesEdition,
    model.gearEffects.abilityCheckBonuses,
    model.gearEffects.skillBonuses,
  ])
  model.passives = passivesFromGear

  const bardLevelTotal = useMemo(
    () =>
      model.draft.classes
        .filter((row) => resolveClassFeatureSlug(row.name) === 'bard')
        .reduce((sum, row) => sum + Math.max(0, Math.floor(row.level) || 0), 0),
    [model.draft.classes],
  )

  const abilityCheckExtras = useMemo(() => {
    const out: Partial<Record<AbilityKey, number>> = {}
    const gearChecks = model.gearEffects.abilityCheckBonuses
    const gearAll = gearChecks.all ?? 0
    const jack2014 =
      model.rulesEdition !== '2024'
        ? jackOfAllTradesBonus2014({
            bardLevel: bardLevelTotal,
            proficiencyBonus: model.proficiencyBonus,
            includesProficiency: false,
          })
        : 0
    for (const key of ABILITY_KEYS) {
      const n = abilityCheckBonus(key, model.draft.modifiers, formulaVarsBase)
      const athlete = remarkableAthleteCheckBonus({
        features: model.unlockedFeatures,
        proficiencyBonus: model.proficiencyBonus,
        ability: key,
        includesProficiency: false,
      })
      const gear = gearAll + (gearChecks[key] ?? 0)
      const total = n + athlete + gear + jack2014
      if (total) out[key] = total
    }
    return out
  }, [
    model.draft.modifiers,
    formulaVarsBase,
    model.unlockedFeatures,
    model.proficiencyBonus,
    model.gearEffects.abilityCheckBonuses,
    model.rulesEdition,
    bardLevelTotal,
  ])
  model.abilityCheckExtras = abilityCheckExtras

  const featureSkillBonuses = useMemo(() => {
    const out: Record<string, number> = {}
    const thaumaturgeBonus =
      model.rulesEdition === '2024'
        ? (() => {
            const order =
              readDivineOrder2024(model.draft.classOptions2024) ??
              readDivineOrder2024(model.draft.featurePicks)
            if (order !== DIVINE_ORDER_THAUMATURGE) return null
            const wisMod = Math.floor(((effectiveAbilities.wis ?? 10) - 10) / 2)
            return thaumaturgeSkillBonus2024(wisMod)
          })()
        : null
    const magicianBonus =
      model.rulesEdition === '2024'
        ? (() => {
            const order =
              readPrimalOrder2024(model.draft.classOptions2024) ??
              readPrimalOrder2024(model.draft.featurePicks)
            if (order !== PRIMAL_ORDER_MAGICIAN) return null
            const wisMod = Math.floor(((effectiveAbilities.wis ?? 10) - 10) / 2)
            return magicianSkillBonus2024(wisMod)
          })()
        : null
    const bardLevel2024 = model.rulesEdition === '2024' ? bardLevelTotal : 0
    for (const skill of SKILL_DEFS) {
      const state = model.draft.skills[skill.key]
      const proficient = Boolean(state?.is_proficient || state?.is_expertise)
      const jack =
        model.rulesEdition === '2024'
          ? jackOfAllTradesBonus2024({
              bardLevel: bardLevel2024,
              proficiencyBonus: model.proficiencyBonus,
              isSkillCheck: true,
              skillProficient: Boolean(state?.is_proficient),
              skillExpertise: Boolean(state?.is_expertise),
            })
          : jackOfAllTradesBonus2014({
              bardLevel: bardLevelTotal,
              proficiencyBonus: model.proficiencyBonus,
              includesProficiency: proficient,
            })
      const athlete = remarkableAthleteCheckBonus({
        features: model.unlockedFeatures,
        proficiencyBonus: model.proficiencyBonus,
        ability: skill.base,
        includesProficiency: proficient,
      })
      const courtier = elegantCourtierPersuasionBonus({
        features: model.unlockedFeatures,
        wisdomScore: effectiveAbilities.wis,
        skillKey: skill.key,
      })
      const dragonAncestor = dragonAncestorChaCheckBonus({
        features: model.unlockedFeatures,
        skillAbility: skill.base,
        proficient: Boolean(state?.is_proficient),
        proficiencyBonus: model.proficiencyBonus,
        rulesEdition: model.rulesEdition,
      })
      let thaum = 0
      if (thaumaturgeBonus) {
        if (skill.key === 'arcana') thaum = thaumaturgeBonus.arcana
        if (skill.key === 'religion') thaum = thaumaturgeBonus.religion
      }
      if (magicianBonus) {
        if (skill.key === 'arcana') thaum += magicianBonus.arcana
        if (skill.key === 'nature') thaum += magicianBonus.nature
      }
      let orator = 0
      if (model.rulesEdition === '2024') {
        const wizardRow = model.draft.classes.find((row) =>
          /волшебник|wizard/i.test(row.name),
        )
        if (wizardRow) {
          orator = enchantingOratorSkillBonus2024({
            subclassSlug: model.subclassSlugByEntryId?.[wizardRow.id] ?? null,
            classEntryId: wizardRow.id,
            featurePicks: model.draft.featurePicks,
            wizardLevel: wizardRow.level,
            intelligenceScore: effectiveAbilities.int ?? 10,
            skillKey: skill.key,
          })
        }
      }
      const total = athlete + courtier + dragonAncestor + thaum + jack + orator
      if (total) out[skill.key] = total
    }
    return out
  }, [
    model.draft.skills,
    effectiveAbilities.wis,
    effectiveAbilities.int,
    model.unlockedFeatures,
    model.proficiencyBonus,
    model.rulesEdition,
    model.draft.classOptions2024,
    model.draft.featurePicks,
    model.draft.classes,
    model.subclassSlugByEntryId,
    bardLevelTotal,
  ])
  model.featureSkillBonuses = featureSkillBonuses

  const danceBardicDie = useMemo(() => {
    if (model.rulesEdition !== '2024') return null
    if (!hasDazzlingFootwork2024(model.unlockedFeatures)) return null
    const pieces = equippedArmorPieces(model.draft.inventory.items)
    if (!danceFootworkActive2024({ wearingArmor: Boolean(pieces.armor), wearingShield: Boolean(pieces.shield) }).active) {
      return null
    }
    const bardLevel = model.draft.classes
      .filter((row) => resolveClassFeatureSlug(row.name) === 'bard')
      .reduce((sum, row) => sum + Math.max(0, Math.floor(row.level) || 0), 0)
    return bardLevel > 0 ? bardicInspirationDieLabelRu2024(bardLevel) : null
  }, [model.rulesEdition, model.unlockedFeatures, model.draft.inventory.items, model.draft.classes])
  model.danceBardicDie = danceBardicDie

  const abilitySaveExtras = useMemo(() => {
    const out: Partial<Record<AbilityKey, number>> = {}
    for (const key of ABILITY_KEYS) {
      const n = abilitySaveBonus(key, model.draft.modifiers, formulaVarsBase)
      if (n) out[key] = n
    }
    const moonCon = moonConSaveBonusInForm2024({
      rulesEdition: model.rulesEdition,
      druidLevel: model.druidLevel,
      subclassSlug: model.druidSubclassSlug,
      wisMod: abilityModifier(effectiveAbilities.wis),
      inBeastForm: activeBeastWildShape(model.draft.companions) != null,
    })
    if (moonCon) out.con = (out.con ?? 0) + moonCon
    return out
  }, [
    model.draft.modifiers,
    formulaVarsBase,
    model.rulesEdition,
    model.druidLevel,
    model.druidSubclassSlug,
    model.draft.companions,
    effectiveAbilities.wis,
  ])
  model.abilitySaveExtras = abilitySaveExtras

  const armorClass = useMemo(() => {
    const pieces = equippedArmorPieces(model.draft.inventory.items)
    const mods = {
      str: abilityModifier(effectiveAbilities.str),
      dex: abilityModifier(effectiveAbilities.dex),
      con: abilityModifier(effectiveAbilities.con),
      int: abilityModifier(effectiveAbilities.int),
      wis: abilityModifier(effectiveAbilities.wis),
      cha: abilityModifier(effectiveAbilities.cha),
    }
    let naturalArmor = model.draft.raceGrant?.naturalArmor ?? null
    // Backfill for sheets that applied the race before natural_armor was catalogued.
    if (!naturalArmor && model.draft.raceGrant) {
      const entry =
        model.raceCatalogRows.find((row) => row.id === model.draft.raceGrant!.raceCatalogId) ??
        model.raceCatalogRows.find((row) => row.slug === model.draft.raceGrant!.slug)
      if (entry) {
        naturalArmor =
          resolveRaceGrantDef({
            raceName: entry.name_ru,
            catalogSlug: entry.slug,
            catalogData: entry.data,
            nameRu: entry.name_ru,
          })?.naturalArmor ?? null
      }
    }
    const featNatural = naturalArmorFromFeatGrants(model.draft.featGrants)
    if (featNatural && (!naturalArmor || featNatural.base > naturalArmor.base)) {
      naturalArmor = featNatural
    }
    const unarmoredDefense = (() => {
      if (pieces.armor) return null
      const rulesEdition =
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014'
      const candidates = resolveUnarmoredDefenseCandidates2014({
        unlocked: model.unlockedFeatures,
        dexMod: mods.dex,
        abilityMods: mods,
        rulesEdition,
      })
      return pickUnarmoredDefense2014({
        candidates,
        shield: Boolean(pieces.shield),
      }).defense
    })()
    const effectsRaw = model.draft.play.effects?.length
      ? model.draft.play.effects
      : asRecord(asRecord(model.baseCharacter.sheet).combat).effects
    const mageArmorFromConc = pieces.armor
      ? null
      : mageArmorCompetingFormula(model.draft.play.concentration?.name)
    const mageFromConcFormula = mageArmorFromConc
      ? { ...mageArmorFromConc, key: 'mage_armor' }
      : null
    const effectFormulas = pieces.armor ? [] : acFormulasFromActiveEffects(effectsRaw)
    const draconic = (() => {
      if (pieces.armor) return null
      const edition = String(
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014',
      ).trim()
      if (!hasDraconicResilienceFeature(model.unlockedFeatures, edition)) return null
      const is2024 = edition === '2024'
      const chaMod = mods.cha
      return {
        key: 'draconic_resilience',
        label: 'Драконья устойчивость',
        base: is2024 ? 10 + chaMod : 13,
        dexCap: null as number | null,
        allowsShield: true,
      }
    })()
    const dance = (() => {
      if (pieces.armor || pieces.shield) return null
      const edition = String(
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014',
      ).trim()
      if (edition !== '2024') return null
      if (!hasDazzlingFootwork2024(model.unlockedFeatures)) return null
      return danceAcFormula2024(mods.cha)
    })()
    const genies = (() => {
      if (pieces.armor) return null
      const edition = String(
        model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014',
      ).trim()
      if (edition !== '2024') return null
      if (!hasGeniesSplendor2024(model.unlockedFeatures)) return null
      return geniesSplendorAcFormula2024(mods.cha)
    })()
    const extraFormulas = pieces.armor
      ? []
      : [
          ...model.gearEffects.acFormulas,
          ...(mageFromConcFormula ? [mageFromConcFormula] : []),
          ...effectFormulas,
          ...(draconic ? [draconic] : []),
          ...(dance ? [dance] : []),
          ...(genies ? [genies] : []),
        ]
    const acMinFloor = acMinFromActiveEffects(effectsRaw)
    const preferredKey = model.draft.acFormulaKey
    const armorForAc = applyMediumArmorMasterCap(
      pieces.armor,
      model.draft.featGrants,
    )
    const acInput = {
      dexMod: mods.dex,
      abilityMods: mods,
      armor: armorForAc,
      naturalArmor,
      unarmoredDefense,
      extraFormulas,
      acMinFloor,
    }
    let withoutShield = computeArmorClass({
      ...acInput,
      shield: null,
      preferredFormulaKey: preferredKey,
    })
    let base = computeArmorClass({
      ...acInput,
      shield: pieces.shield,
      preferredFormulaKey: preferredKey,
    })
    const styleBonus = fightingStyleAcBonusFromIds({
      styleIds: model.fightingStyleIds ?? [],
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
            ...acInput,
            shield: pieces.shield,
            preferredFormulaKey: chosenKey,
          })
          withoutShield = computeArmorClass({
            ...acInput,
            shield: null,
            preferredFormulaKey: chosenKey,
          })
        }
      }
    }
    let coreAc = base.ac
    let gearSummary = base.summary
    const styleApplies = styleBonus > 0 && (!pieces.armor || base.formulaKey === 'armor')
    if (styleApplies) {
      coreAc += styleBonus
      gearSummary = `${gearSummary} · стиль +${styleBonus}`
    }
    const forgeAc = forgeDomainAcBonus({
      features: model.unlockedFeatures ?? [],
      wearingHeavyArmor: pieces.armor?.kind === 'heavy',
    })
    if (forgeAc > 0) {
      coreAc += forgeAc
      gearSummary = `${gearSummary} · душа кузницы +${forgeAc}`
    }
    const carapaceAc = simicCarapaceAcBonus({
      slug: model.draft.raceGrant?.slug,
      picks: model.draft.raceGrantPicks,
      characterLevel: model.characterLevel,
      wearingHeavyArmor: pieces.armor?.kind === 'heavy',
    })
    if (carapaceAc > 0) {
      coreAc += carapaceAc
      gearSummary = `${gearSummary} · панцирь +${carapaceAc}`
    }
    const dualWieldAc = dualWielderAcBonus(
      model.draft.featGrants,
      model.draft.inventory.items,
    )
    if (dualWieldAc > 0) {
      coreAc += dualWieldAc
      gearSummary = `${gearSummary} · двуоружие +${dualWieldAc}`
    }
    const revenantAc = revenantBladeAcBonus(
      model.draft.featGrants,
      model.draft.inventory.items,
    )
    if (revenantAc > 0) {
      coreAc += revenantAc
      gearSummary = `${gearSummary} · призрачный клинок +${revenantAc}`
    }
    const edition2024 =
      (model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014') === '2024'
    const song = edition2024
      ? bladesongBonuses2024({
          rulesEdition: '2024',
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
      : bladesongBonuses({
          resources: model.draft.play.resources,
          intelligenceScore: model.draft.abilities.int ?? 10,
        })
    if (song.ac > 0) {
      coreAc += song.ac
      gearSummary = `${gearSummary} · песнь +${song.ac}`
    }
    const gearAc = resolveGearAcBonus(model.gearEffects, {
      wearingArmor: Boolean(pieces.armor),
      wearingShield: Boolean(pieces.shield),
    })
    if (gearAc.total) {
      coreAc += gearAc.total
      gearSummary = `${gearSummary} · ${gearAc.parts.join(' · ')}`
    }
    const sharedInfusionAc = infusionAcFromSharedEffects(effectsRaw)
    if (infusionBonuses.acBonus) {
      coreAc += infusionBonuses.acBonus
      gearSummary = `${gearSummary} · инфузия +${infusionBonuses.acBonus}`
    }
    if (sharedInfusionAc) {
      coreAc += sharedInfusionAc
      gearSummary = `${gearSummary} · эффекты +${sharedInfusionAc}`
    }
    // O-08: ручное укрытие — не складывать с «Укреплённой позицией» той же ступени
    const coverExtra = coverBonusBeyondEffects({
      cover: model.draft.play.cover,
      hasFortifiedHalfCover: hasFortifiedHalfCover(effectsRaw),
    })
    if (coverExtra > 0) {
      coreAc += coverExtra
      gearSummary = `${gearSummary} · укрытие +${coverExtra}`
    }
    const formulaVars = buildSheetFormulaVars({
      mods,
      proficiencyBonus: model.proficiencyBonus,
      level: model.characterLevel,
    })
    const acBonuses = bonusesForTarget(model.draft.modifiers, 'ac')
    const stacked = applyBonusStack(coreAc, acBonuses, formulaVars)
    const bonusSummary = formatBonusSummary(stacked.applied)
    const summary = bonusSummary ? `${gearSummary} · ${bonusSummary}` : gearSummary
    const baseLabel =
      pieces.armor && base.formulaKey === 'armor'
        ? `${pieces.armor.baseAc} ${
            pieces.armor.name || armorKindLabel(pieces.armor.kind)
          } · ${armorKindLabel(pieces.armor.kind).toLowerCase()} доспех`
        : withoutShield.summary
    const spareShield = listShieldItems(model.draft.inventory.items)[0]
    const shieldBonus = pieces.shield
      ? Math.max(0, Math.floor(pieces.shield.baseAc || 2))
      : spareShield
        ? shieldAcContribution(spareShield)
        : 2
    const characterAc = {
      ac: stacked.total,
      summary,
      gearSummary,
      baseLabel,
      shieldBonus,
      formulaVars,
      formulaKey: base.formulaKey,
      formulaLabel: base.formulaLabel,
      candidates: base.candidates,
      floorApplied: base.floorApplied,
    }
    // 2024 Wild Shape: header shows form AC (Moon: max(beast, 13+Wis) already on companion).
    const formVitals = wildShapeHeaderVitals2024({
      rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition,
      formStats: activeBeastWildShape(model.draft.companions)?.stats ?? null,
    })
    if (!formVitals) return characterAc
    return {
      ...characterAc,
      ac: formVitals.ac,
      summary: `${characterAc.summary} · ${formVitals.labelRu} ${formVitals.ac}`,
      gearSummary: `${formVitals.labelRu}: КД ${formVitals.ac}`,
      baseLabel: `${formVitals.labelRu} · КД ${formVitals.ac}`,
    }
  }, [
    effectiveAbilities,
    model.draft.inventory.items,
    model.draft.featGrants,
    model.draft.play.resources,
    model.draft.abilities.int,
    model.draft.raceGrant,
    model.draft.raceGrantPicks,
    model.characterLevel,
    model.fightingStyleIds,
    model.draft.modifiers,
    model.raceCatalogRows,
    model.unlockedFeatures,
    model.gearEffects.acBonus,
    model.gearEffects.conditionalAc,
    model.gearEffects.acFormulas,
    model.draft.play.concentration?.name,
    model.draft.play.effects,
    model.draft.play.cover,
    model.draft.acFormulaKey,
    infusionBonuses.acBonus,
    model.baseCharacter.sheet,
    model.proficiencyBonus,
    model.characterLevel,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
    model.draft.companions,
  ])
  model.armorClass = armorClass

  const persistDraft = useCallback(async (options?: {
    quiet?: boolean
    /** After a version conflict we already rebased once — do not loop. */
    conflictRetry?: boolean
    /** After a transient API failure we already retried once — do not loop. */
    transientRetry?: boolean
  }) => {
    if (model.character.can_edit === false) {
      model.setSaveStatus('saved')
      model.setError(null)
      return false
    }
    const quiet = options?.quiet ?? false
    const draftSnap = model.draftRef.current
    const baseSnap = model.baseCharacterRef.current
    const versionSnap = model.sheetVersionRef.current
    model.setSaveStatus('saving')
    // Always clear a stale banner when a new save starts — quiet autosave used to
    // leave «Сервер временно недоступен» next to «Сохранено» after a later success.
    model.setError(null)
    try {
      const sheet = structuredClone(asRecord(baseSnap.sheet))
      const identity = asRecord(sheet.identity)
      const abilities = asRecord(sheet.abilities)
      const saves = asRecord(sheet.saves)
      const skills = asRecord(sheet.skills)
      const combat = asRecord(sheet.combat)

      const primary = draftSnap.classes[0]
      const totalLevel = totalCharacterLevel(draftSnap.classes)
      const summary = formatClassSummary(draftSnap.classes)
      const identityForSave = {
        ...draftSnap.identity,
        subclassName: primary?.subclass_name ?? draftSnap.identity.subclassName,
      }
      const identityExtras = identityExtrasToSheet(identityForSave)
      identity.race_catalog_id = draftSnap.raceCatalogId
      identity.background_catalog_id = draftSnap.backgroundCatalogId
      identity.class_catalog_id = primary?.catalog_id ?? null
      Object.assign(identity, identityExtras.identityPatch)
      sheet.identity = identity
      Object.assign(sheet, classLevelsToSheet(draftSnap.classes))
      sheet.class_grants = draftSnap.classGrants
      sheet.subclass_grants = draftSnap.subclassGrants
      sheet.subclass_transitions = draftSnap.subclassTransitions
      sheet.race_grant = draftSnap.raceGrant
        ? {
            ...draftSnap.raceGrant,
            ...(draftSnap.raceGrantPicks
              ? { picks: draftSnap.raceGrantPicks }
              : {}),
          }
        : null
      sheet.migrations = draftSnap.migrations
      sheet.ui_notices = draftSnap.uiNotices
      sheet.background_grant = draftSnap.backgroundGrant
      sheet.companions = draftSnap.companions
      sheet.known_forms = draftSnap.knownForms
      sheet.feature_picks = featurePicksToSheet(draftSnap.featurePicks)
      // P24-M01 / M02a: persist 2024-only sheet fragments; strip on 2014.
      {
        const edition =
          model.baseCharacter?.rules_edition ?? model.rulesEdition ?? '2014'
        if (edition === '2024') {
          sheet.weapon_mastery = weaponMasteryToSheet(draftSnap.weaponMastery)
          sheet.class_options_2024 = classOptions2024ToSheet(draftSnap.classOptions2024)
          const progress = computeProgression2024({
            classes: draftSnap.classes,
            abilities: draftSnap.abilities,
            landChoiceByEntryId: mergeVestigeDomainIntoLandChoiceMap2024({
              classes: draftSnap.classes,
              classOptions2024: draftSnap.classOptions2024,
              landChoiceByEntryId: landChoiceByEntryId2024(
                draftSnap.classes,
                draftSnap.featurePicks,
                draftSnap.classOptions2024,
              ),
            }),
          })
          const fragment = snapshotToSheetFragment2024(progress) as {
            resources?: Array<Record<string, unknown>>
            [key: string]: unknown
          }
          const usedById = new Map(
            draftSnap.play.resources.map((r: { id: string; used: number }) => [
              r.id,
              r.used,
            ] as const),
          )
          for (const row of fragment.resources || []) {
            const id = String(row.id || '')
            if (id && usedById.has(id)) row.used = usedById.get(id)
          }
          sheet.class_progress_2024 = fragment
        } else {
          delete sheet.weapon_mastery
          delete sheet.class_progress_2024
          delete sheet.class_options_2024
        }
      }
      sheet.class_asi = draftSnap.classAsi
      sheet.primal_champion = draftSnap.primalChampion
      sheet.piety = draftSnap.piety
      sheet.feat_grants = draftSnap.featGrants
      if (draftSnap.passiveHpBonuses) {
        sheet.passive_hp_bonuses = draftSnap.passiveHpBonuses
      } else {
        delete sheet.passive_hp_bonuses
      }
      Object.assign(sheet, customFeaturesToSheet(draftSnap.customFeatures))

      for (const key of ABILITY_KEYS) {
        const ceiling = abilityCeilings[key]?.max ?? DEFAULT_ABILITY_SCORE_MAX
        const row: Record<string, unknown> = {
          ...asRecord(abilities[key]),
          score: clampAbilityScore(draftSnap.abilities[key], ceiling),
        }
        if (ceiling > DEFAULT_ABILITY_SCORE_MAX) {
          row.max_score = ceiling
        } else {
          delete row.max_score
        }
        abilities[key] = row
        saves[key] = {
          ...asRecord(saves[key]),
          is_proficient: draftSnap.saves[key],
        }
      }
      sheet.abilities = abilities
      sheet.saves = saves

      for (const skill of SKILL_DEFS) {
        const current = asRecord(skills[skill.key])
        skills[skill.key] = {
          ...current,
          base_stat: skill.base,
          is_proficient: draftSnap.skills[skill.key].is_proficient,
          is_expertise: draftSnap.skills[skill.key].is_expertise,
        }
      }
      sheet.skills = skills

      combat.hp_current = draftSnap.hpCurrent
      combat.hp_max = draftSnap.hpMax
      combat.ac = draftSnap.ac
      if (draftSnap.acFormulaKey) combat.ac_formula_key = draftSnap.acFormulaKey
      else delete combat.ac_formula_key
      combat.speed = draftSnap.speed
      combat.climb_speed = draftSnap.climbSpeed
      combat.swim_speed = draftSnap.swimSpeed
      combat.fly_speed = draftSnap.flySpeed
      combat.initiative = draftSnap.initiativeOverride
      combat.inspiration = draftSnap.inspiration
      combat.darkvision = identityExtras.combatPatch.darkvision
      const playSheet = playToSheet(draftSnap.play)
      combat.conditions = playSheet.combatPatch.conditions
      combat.exhaustion = playSheet.combatPatch.exhaustion
      combat.hp_temp = playSheet.combatPatch.hp_temp
      combat.hit_die = playSheet.combatPatch.hit_die
      combat.hp_dice_current = playSheet.combatPatch.hp_dice_current
      combat.hit_dice_by_class = playSheet.combatPatch.hit_dice_by_class
      combat.is_dying = playSheet.combatPatch.is_dying
      combat.death_successes = playSheet.combatPatch.death_successes
      combat.death_fails = playSheet.combatPatch.death_fails
      combat.concentration = playSheet.combatPatch.concentration
      combat.shillelagh = playSheet.combatPatch.shillelagh
      combat.effects = playSheet.combatPatch.effects
      if (playSheet.combatPatch.wizard2024_rest_swaps) {
        combat.wizard2024_rest_swaps = playSheet.combatPatch.wizard2024_rest_swaps
      } else {
        delete combat.wizard2024_rest_swaps
      }
      sheet.combat = combat
      const proficiency = asRecord(sheet.proficiency)
      proficiency.bonus = proficiencyBonusForTotalLevel(totalLevel)
      proficiency.armor = identityExtras.proficiencyPatch.armor
      proficiency.weapons = identityExtras.proficiencyPatch.weapons
      proficiency.languages = identityExtras.proficiencyPatch.languages
      proficiency.tools = identityExtras.proficiencyPatch.tools
      sheet.proficiency = proficiency
      sheet.weapons = draftSnap.weapons
      sheet.resources = playSheet.resources
      Object.assign(sheet, inventoryToSheet(draftSnap.inventory))
      Object.assign(sheet, attunementsToSheet(draftSnap.attunements))
      sheet.artifact_sets = draftSnap.artifactSets ?? []
      Object.assign(sheet, spellsToSheet(draftSnap.spells))
      Object.assign(sheet, textBlocksToSheet(draftSnap.textBlocks))
      Object.assign(sheet, modifiersToSheet(draftSnap.modifiers))
      sheet.ui = {
        ...asRecord(sheet.ui),
        ...sheetUiToPatch(draftSnap.sheetUi),
      }

      const updated = await updateCharacter(baseSnap.id, {
        sheet_version: versionSnap,
        name: draftSnap.name.trim() || 'Новый персонаж',
        level: totalLevel,
        race_name: draftSnap.raceName.trim() || null,
        class_name: summary || primary?.name.trim() || null,
        hp_current: draftSnap.hpCurrent,
        hp_max: draftSnap.hpMax,
        sheet,
      })
      // Sync refs before any pending resave — React state alone is one frame late.
      model.baseCharacterRef.current = updated
      model.sheetVersionRef.current = updated.sheet_version
      model.setBaseCharacter(updated)
      model.setSheetVersion(updated.sheet_version)
      // Keep live draft — rebuilding would stomp keystrokes during autosave.
      model.onSavedRef.current(updated)
      publishSheetSync(model.channelRef.current, {
        type: 'sheet-saved',
        characterId: updated.id,
        sheetVersion: updated.sheet_version,
      })
      model.setSaveStatus('saved')
      model.setError(null)
      model.setConflictOpen(false)
      model.conflictOpenRef.current = false
      if (!quiet) model.onToastRef.current('Лист сохранён')
      return true
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'sheet_version_conflict') {
        // Common race: two autosaves with the same version. Rebase once and retry silently.
        // Critical: merge server feature_picks into the live draft so an older tab
        // (rest / cast / HP) cannot wipe metamagic chosen on phone or another desk.
        if (!options?.conflictRetry) {
          try {
            const fresh = await getCharacter(baseSnap.id)
            model.baseCharacterRef.current = fresh
            adoptServerSheetVersion(model, fresh.sheet_version)
            model.setBaseCharacter(fresh)
            model.setSheetVersion(fresh.sheet_version)
            const liveDraft = model.draftRef.current
            const liveIds = listSorcererClassEntryIds(liveDraft.classes)
            const localPicks = rebindStaleMetamagicPicks({
              featurePicks: liveDraft.featurePicks,
              liveClassEntryIds: liveIds,
            })
            const serverPicks = rebindStaleMetamagicPicks({
              featurePicks: readFeaturePicks(
                (fresh.sheet as Record<string, unknown> | undefined)?.feature_picks,
              ),
              liveClassEntryIds: liveIds,
            })
            const mergedPicks = mergeFeaturePicksPreservingNonEmpty(localPicks, serverPicks)
            if (mergedPicks !== liveDraft.featurePicks) {
              const nextDraft = { ...liveDraft, featurePicks: mergedPicks }
              model.draftRef.current = nextDraft
              model.setDraft(nextDraft)
            }
            return await persistDraft({ quiet, conflictRetry: true })
          } catch {
            // Fall through to the dialog.
          }
        }
        model.setConflictOpen(true)
        model.conflictOpenRef.current = true
        model.setError(null)
        model.setSaveStatus('error')
      } else if (
        err instanceof ApiRequestError &&
        !options?.transientRetry &&
        (err.code === 'api_unavailable' ||
          err.code === 'request_timeout' ||
          err.code === 'network_error' ||
          err.status === 502 ||
          err.status === 503 ||
          err.status === 504)
      ) {
        // One more save-level retry after client already retried the HTTP call.
        await new Promise((resolve) => window.setTimeout(resolve, 700))
        return await persistDraft({
          quiet,
          conflictRetry: options?.conflictRetry,
          transientRetry: true,
        })
      } else {
        const message =
          err instanceof ApiRequestError
            ? err.message
            : 'Не удалось сохранить лист'
        model.setError(message)
        model.setSaveStatus('error')
      }
      return false
    }
  }, [])
  model.persistDraft = persistDraft

  const conHpRef = useRef<{ mod: number } | null>(null)
  useEffect(() => {
    const level = totalCharacterLevel(model.draft.classes)
    const mod = abilityModifier(model.gearAbilities?.con ?? model.draft.abilities.con)
    if (model.draft.hpMax == null) return
    const prev = conHpRef.current
    if (!prev) {
      conHpRef.current = { mod }
      return
    }
    if (prev.mod === mod) return
    const delta = constitutionHpDelta({
      previousMod: prev.mod,
      nextMod: mod,
      levelCount: level,
    })
    conHpRef.current = { mod }
    if (delta === 0) return
    model.setDraft((current) => {
      const next = applyHpDelta({
        hpMax: current.hpMax,
        hpCurrent: current.hpCurrent,
        delta,
      })
      if (next.hpMax === current.hpMax && next.hpCurrent === current.hpCurrent) return current
      return { ...current, hpMax: next.hpMax, hpCurrent: next.hpCurrent }
    })
    model.onToast(
      delta > 0
        ? `Телосложение: максимум хитов +${delta} за все уровни`
        : `Телосложение: максимум хитов ${delta} за все уровни`,
    )
  }, [model.gearAbilities, model.draft.abilities.con, model.draft.classes, model.draft.hpMax])

  // Draconic Resilience / Dwarven Toughness:
  // - ledger null → safe bootstrap (average-without match → add missing bonus)
  // - ledger set → apply only real deltas (subclass/race/level vs ledger)
  // Level-up/create paths bake +1 into hpMax and set ledger = expected, so this
  // is a no-op after those writes.
  const passiveHpToastRef = useRef(false)
  useEffect(() => {
    if (model.draft.hpMax == null) return
    const draconicResilience = (model.unlockedFeatures ?? []).some(
      (f: { id?: string }) => f.id === 'draconic_resilience',
    )
    const raceSlug = model.draft.raceGrant?.slug ?? null
    const expected = expectedPassiveHpBonuses({
      classes: model.draft.classes,
      draconicResilience,
      raceSlug,
    })
    if (
      model.draft.passiveHpBonuses &&
      passiveHpBonusesEqual(model.draft.passiveHpBonuses, expected)
    ) {
      return
    }

    const conMod = abilityModifier(model.gearAbilities?.con ?? model.draft.abilities.con)
    const featHpPerLevel = sumFeatHpPerLevel(model.draft.featGrants)
    let appliedDelta = 0
    model.setDraft((current) => {
      if (current.hpMax == null) return current
      const reconciled = applyPassiveHpReconcile({
        hpMax: current.hpMax,
        hpCurrent: current.hpCurrent,
        classes: current.classes,
        constitutionMod: conMod,
        draconicResilience,
        raceSlug: current.raceGrant?.slug ?? raceSlug,
        featHpPerLevel,
        ledger: current.passiveHpBonuses,
      })
      appliedDelta = reconciled.delta
      if (
        reconciled.delta === 0 &&
        passiveHpBonusesEqual(current.passiveHpBonuses, reconciled.ledger)
      ) {
        return current
      }
      return {
        ...current,
        hpMax: reconciled.hpMax,
        hpCurrent: reconciled.hpCurrent,
        passiveHpBonuses: reconciled.ledger,
      }
    })
    if (appliedDelta !== 0 && !passiveHpToastRef.current) {
      passiveHpToastRef.current = true
      const parts: string[] = []
      if (draconicResilience) parts.push('Драконья устойчивость')
      if (hasDwarvenToughness(raceSlug)) parts.push('Дварфийская стойкость')
      const label = parts.join(' + ') || 'пассивные бонусы'
      model.onToast(
        appliedDelta > 0
          ? `${label}: максимум хитов +${appliedDelta}`
          : `${label}: максимум хитов ${appliedDelta}`,
      )
      queueMicrotask(() => {
        passiveHpToastRef.current = false
      })
    }
  }, [
    model.unlockedFeatures,
    model.draft.raceGrant?.slug,
    model.draft.classes,
    model.draft.hpMax,
    model.draft.passiveHpBonuses,
    model.draft.featGrants,
    model.gearAbilities?.con,
    model.draft.abilities.con,
  ])

  useEffect(() => {
    const exhaustion = model.draft.play.exhaustion ?? 0
    if (exhaustion < 4) return
    const max = model.draft.hpMax
    const current = model.draft.hpCurrent
    if (max == null || current == null) return
    const cap = Math.floor(max / 2)
    if (current <= cap) return
    model.setDraft((prev) => {
      if (prev.hpMax == null || prev.hpCurrent == null) return prev
      if ((prev.play.exhaustion ?? 0) < 4) return prev
      const nextCap = Math.floor(prev.hpMax / 2)
      if (prev.hpCurrent <= nextCap) return prev
      return { ...prev, hpCurrent: nextCap }
    })
  }, [model.draft.play.exhaustion, model.draft.hpMax, model.draft.hpCurrent])

  useEffect(() => {
    model.setDraft((prev) => {
      const next = syncPrimalChampion(prev, {
        str: abilityCeilings.str?.max ?? DEFAULT_ABILITY_SCORE_MAX,
        con: abilityCeilings.con?.max ?? DEFAULT_ABILITY_SCORE_MAX,
      })
      if (next === prev) return prev
      const gained =
        !prev.primalChampion &&
        next.primalChampion != null &&
        (next.primalChampion.str > 0 || next.primalChampion.con > 0)
      if (gained) {
        queueMicrotask(() => {
          model.onToast(
            model.rulesEdition === '2024'
              ? 'Изначальный чемпион: Сила и Телосложение +4, потолок 25'
              : 'Изначальный чемпион: Сила и Телосложение +4, потолок 24',
          )
        })
      }
      return next
    })
  }, [
    abilityCeilings,
    model.draft.classes,
    model.draft.abilities.str,
    model.draft.abilities.con,
    model.draft.primalChampion,
  ])

  useEffect(() => {
    model.setDraft((prev) => {
      const next = syncPietyChampion(prev)
      return next === prev ? prev : next
    })
  }, [
    model.draft.piety.score,
    model.draft.piety.god,
    model.draft.piety.gift,
    model.draft.piety.champion_ability,
    model.draft.piety.champion_applied,
  ])
}
