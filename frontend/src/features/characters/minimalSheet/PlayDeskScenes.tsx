/** Сцены стола: бой, инвентарь, умения, заклинания, напарники, тексты. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ApiRequestError } from '../../../shared/api/client'
import { transferLobbyInventory } from '../../../shared/api/lobbies'
import { TransferDialog, type TransferPeer } from '../TransferDialog'
import { useLobbyParty } from '../../lobby/useLobbyParty'
import { ignoresClassRaceLevel } from '../attunementRules'
import { artificer2014ArmorerAttacks } from '../../../shared/dnd/artificer2014ArmorerAttacks'
import { spellReadyToCast } from '../itemSpellCast'
import { useScrollSpellClasses } from '../ScrollCastGate'
import {
  resolveScrollClasses,
  scrollCastersFromProfiles,
  scrollCastBlockReason,
} from '../spellScroll'
import type { SheetModel } from './sheetModel'
import type { DivineSmiteIntent } from '../divineSmite'
import { type RulesEdition } from '../../../shared/api/characters'
import { applyConcentrationChangeToCompanions, concentrationEndNotice } from '../spellCompanions'
import { AttacksPanel, syncAttacksHeldFromInventory } from '../AttacksPanel'
import { AttunementDialog } from '../AttunementDialog'
import { filledAttunementCount, maxAttunementsForClasses } from '../attunement'
import { InventoryPanel } from '../InventoryPanel'
import { normalizeCampaignRules } from '../../lobby/campaignRules'
import {
  ensureHeroPointsResource,
  refreshHeroPointsOnLevelUp,
} from '../../../shared/dnd/heroPoints'
import { INSTINCTIVE_POUNCE_HINT } from '../../../shared/dnd/o02TashaFeatures'
import { AttacksSettingsDialog } from '../AttacksSettingsDialog'
import { SpellsPanel } from '../SpellsPanel'
import { isEnhancedBondActive } from '../enhancedBond'
import { SpellsSettingsDialog } from '../SpellsSettingsDialog'
import { ClassFeaturesPanel } from '../ClassFeaturesPanel'
import { rollAberrantFlaw } from '../../../shared/dnd/featActionPools'
import { WeaponMasteryPanel } from '../WeaponMasteryPanel'
import { WeaponMasteryAttackPanel } from '../WeaponMasteryAttackPanel'
import { ClassOptions2024Panel } from '../ClassOptions2024Panel'
import { Bard2024CombatBlock } from '../Bard2024CombatBlock'
import { Wizard2024CombatBlock } from '../Wizard2024CombatBlock'
import { ClassOptions2024CombatPanel } from '../ClassOptions2024CombatPanel'
import {
  SRD_WEAPONS_2024_MASTERY,
  srdWeaponMasteryBySlug,
} from '../../../shared/dnd/weaponMastery'
import { PietyPanel } from '../PietyPanel'
import { syncPietyChampion, type PietyState } from '../../../shared/dnd/therosPiety'
import { CompanionsPanel } from '../CompanionsPanel'
import { resolveCompanionsEmptyHint } from '../companionsEmptyHint'
import {
  getActiveSelfForm,
  isSteedCompanion,
  type CompanionEntry,
} from '../companions'
import { isFindFamiliarSpell } from '../familiarForms'
import { isFindSteedSpellSlug } from '../steedCompanions'
import { resolveSpellNaparnikSlug } from '../spellCompanions'
import type { WildShapeForkRequest } from '../ClassFeaturesPanel'
import { activeBeastWildShape, healSelfForm, rollDice, starryFormDice } from '../wildShape'
import { TextBlocksPanel } from '../TextBlocksPanel'
import { PlayDeskAttacksCompact } from '../PlayDeskAttacksCompact'
import { rollSkillCheck } from '../deskRolls'
import {
  raceBonusDiceForCheck,
  raceRollBonusesForProficiency,
} from '../../../shared/dnd/raceRollBonuses'
import { raceCountsAsLargerForCarry } from '../../../shared/dnd/weight'
import {
  medicineStabilizes,
  stabilizePlayPatch,
} from '../../../shared/dnd/o09DeathInspirationAmmo'
import { listActiveInfusionBindings } from '../../../shared/dnd/infusionsActive'
import { spendSpellSlot } from '../../../shared/dnd/spells'
import { PlayDeskSpellsCompact } from '../PlayDeskSpellsCompact'
import { equipInventoryItem, equippedArmorPieces } from '../inventory'
import { withSpellFocusFlags } from '../spellFocus'
import { markBladesingerMeleeFocusItems2024 } from '../../../shared/dnd/wizardBook2024Features'
import { syncWizardSpellbookWithInventory } from '../wizardSpellbookInventory'
import { abilityModifier } from '../sheetTypes'
import {
  mergeGearWeaponProficiency,
  sheetDamageProfile,
} from '../gearEffects'
import {
  monkExtraWeaponNames2014,
  monkWeaponProficiencyExtras2014,
} from '../../../shared/dnd/monk2014Features'
import { rememberDragonDamageType2014 } from '../../../shared/dnd/monk2014UseFeatures'
import {
  consumeRollDieChips,
  effectsEndingOnAttackCast,
  listRollDieChips,
  weaponBonusesFromActiveEffects,
} from '../../../shared/dnd/activeEffects'
import { resolveB04FeatureSpend } from '../b04FeatureSpend'
import { parseFeatureResourceId } from '../../../shared/dnd/featureResources'
import {
  rageActiveLabelOnPool,
  resetFanaticalFocusOnRageEnter,
} from '../../../shared/dnd/rageEngine'
import { resolveB05FeatureSpend } from '../b05FeatureSpend'
import { resolveB06FeatureSpend } from '../b06FeatureSpend'
import { resolveB07FeatureSpend } from '../b07FeatureSpend'
import { resolveB08FeatureSpend } from '../b08FeatureSpend'
import { type CheckRoll } from '../deskRolls'
import {
  featResistanceTypes,
  hasFeatFlag,
} from '../../../shared/dnd/b07FeatCombat'
import { elementalShieldingResistanceLines2024 } from '../../../shared/dnd/paladinBook2024Features'
import { forgeDomainDefenseLines } from '../forgeDomainEffects'
import { UseAllyAbilityDialog } from '../UseAllyAbilityDialog'

function mergeToolNames(base: string[], extra: string[]): string[] {
  const seen = new Set(base.map((name) => name.trim().toLowerCase()))
  const out = [...base]
  for (const name of extra) {
    const key = name.trim().toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(name)
  }
  return out
}

function withSpellResistance(defense: string, note: string): string {
  if (!note) return defense
  return defense ? `${defense} · ${note}` : note
}

function withConditionImmunities(
  defense: string,
  rows: Array<{ name: string }>,
): string {
  const names = [...new Set(rows.map((row) => row.name.trim()).filter(Boolean))]
  if (!names.length) return defense
  const extra = `Имм. состояний: ${names.join(', ')}`
  return defense ? `${defense} · ${extra}` : extra
}
import { formatDefenseSummary } from '../../../shared/dnd/damageTypes'
import { raceSizeLabel } from '../../../shared/dnd/raceGrants'
import { dragonbornAncestryDamage } from '../../../shared/dnd/o06StylesBreathInvocations'
import {
  spellResistanceDefenseNote2024,
  wizard2024Context,
  wizard2024Flags,
} from '../../../shared/dnd/wizard2024Features'
import { getFeaturePick } from '../../../shared/dnd/featurePicks'
import {
  DRUID_SUBCLASS_SLUGS_2024,
  formAttackRiders2024,
  moonImprovedFormsActive2024,
  potentSpellcastingForSheet2024,
  readElementalFury2024,
} from '../../../shared/dnd/druid2024Features'
import { elementalAffinityPreview } from '../../../shared/dnd/pack04SorcererWarlock'
import { blessedStrikesRider } from '../../../shared/dnd/o02TashaFeatures'
import { collectWarlockInvocationIds } from '../../../shared/dnd/o06StylesBreathInvocations'
import { totalCharacterLevel } from '../../../shared/dnd/classLevels'
import { RitualBookCopyDialog, ritualBookButtonLabel } from '../RitualBookCopyDialog'

type DeskTransferMode =
  | { kind: 'item'; itemId: string; itemName: string; maxQty: number }
  | {
      kind: 'coins'
      balances: Record<'cp' | 'sp' | 'ep' | 'gp' | 'pp', number>
    }

export function PlayDeskScenes({ model }: { model: SheetModel }) {
  const potentSheet = potentSpellcastingForSheet2024({
    rulesEdition: model.rulesEdition,
    classes: model.draft.classes,
    featurePicks: model.draft.featurePicks,
    classOptions: model.draft.classOptions2024,
    wisScore: model.effectiveAbilities?.wis ?? model.draft.abilities.wis,
  })
  const blessedStrikesCantrip =
    String(model.rulesEdition ?? '2014').trim() === '2024'
      ? null
      : blessedStrikesRider({
          features: model.playActiveFeatures ?? model.unlockedFeatures ?? [],
        })
  const discipleOfLifeActive =
    String(model.rulesEdition ?? '2014').trim() === '2014' &&
    (model.playActiveFeatures ?? model.unlockedFeatures ?? []).some(
      (row: { id: string }) => row.id === 'disciple_of_life',
    )
  const [masteryNickUsed, setMasteryNickUsed] = useState(false)
  const [masteryCleaveUsed, setMasteryCleaveUsed] = useState(false)
  const [divineSmiteIntent, setDivineSmiteIntent] = useState<DivineSmiteIntent>({
    slotLevel: null,
    vsUndeadOrFiend: false,
  })
  const [ritualBookOpen, setRitualBookOpen] = useState(false)
  const [transferBusy, setTransferBusy] = useState(false)
  const [transferMode, setTransferMode] = useState<DeskTransferMode | null>(null)
  /** U09: deep-link from attack → inventory card. */
  const [focusInventoryItemId, setFocusInventoryItemId] = useState<string | null>(null)
  const prevHeroLevelRef = useRef<number | null>(null)

  const weaponProficiencyWithGear = useMemo(() => {
    const monkRow = model.draft.classes.find((row) =>
      String(row.name ?? '')
        .toLowerCase()
        .includes('монах'),
    )
    const monkExtras = monkRow
      ? monkWeaponProficiencyExtras2014(
          monkExtraWeaponNames2014({
            featurePicks: model.draft.featurePicks,
            classEntryId: monkRow.id,
          }),
        )
      : []
    return mergeGearWeaponProficiency(
      mergeGearWeaponProficiency(model.draft.identity.weapons, model.gearEffects.weaponProficiencies),
      monkExtras,
    )
  }, [
    model.draft.identity.weapons,
    model.gearEffects.weaponProficiencies,
    model.draft.classes,
    model.draft.featurePicks,
  ])

  // O-04: очки героя — выдать при включении правила; при левелапе сжечь остаток.
  useEffect(() => {
    const hb = normalizeCampaignRules(model.campaignRulesRaw).homebrew
    if (!hb.dmg_hero_points) return
    const level = model.characterLevel || 1
    const prevLv = prevHeroLevelRef.current
    prevHeroLevelRef.current = level
    model.setDraft((prev) => {
      let resources = prev.play.resources
      if (prevLv != null && prevLv !== level) {
        resources = refreshHeroPointsOnLevelUp(resources, level, true)
      } else {
        resources = ensureHeroPointsResource(resources, level, true)
      }
      if (resources === prev.play.resources) return prev
      return { ...prev, play: { ...prev.play, resources } }
    })
  }, [model.campaignRulesRaw, model.characterLevel, model.setDraft])

  function openInventoryItem(itemId: string) {
    model.setDeskMode('explore')
    model.setActivePanel('inventory')
    setFocusInventoryItemId(itemId)
  }

  const party = useLobbyParty(model.baseCharacter.id)
  const transferPeers: TransferPeer[] = useMemo(
    () =>
      party.options
        .filter((o) => !o.isSelf)
        .map((o) => ({
          lobby_id: party.lobbyId || model.baseCharacter.lobby_id || '',
          lobby_name: party.lobbyName || 'Лобби',
          character_id: o.character_id,
          character_name: o.character_name,
        }))
        .filter((p) => Boolean(p.lobby_id)),
    [
      party.options,
      party.lobbyId,
      party.lobbyName,
      model.baseCharacter.lobby_id,
    ],
  )
  const [pendingAllyBuff, setPendingAllyBuff] = useState<{
    slug: string
    name: string
    classLevel?: number
    casterMod?: number | null
    option?: string | null
    slotLevel?: number | null
    auraAllyDefaultOff?: boolean
  } | null>(null)
  const scrollIndex = useScrollSpellClasses(
    model.draft.inventory.items,
    model.baseCharacter.rules_edition as RulesEdition,
  )
  const scrollCasters = scrollCastersFromProfiles(model.spellcastingSync?.castProfiles ?? [])
  const thiefScroll = ignoresClassRaceLevel(model.draft.classes)
  const scrollCastBlock = (item: (typeof model.draft.inventory.items)[number]) =>
    scrollCastBlockReason(
      item,
      scrollCasters,
      thiefScroll,
      resolveScrollClasses(item, scrollIndex.index, scrollIndex.ready),
    )
  const ritualInput = {
    spells: model.draft.spells,
    inventory: model.draft.inventory,
    featurePicks: model.draft.featurePicks,
    featGrants: model.draft.featGrants,
    classes: model.draft.classes,
    subclassSlugByEntryId: model.subclassSlugByEntryId,
    characterLevel: totalCharacterLevel(model.draft.classes),
  }
  const ritualLabel = ritualBookButtonLabel(ritualInput)
  const sorcerer = model.draft.classes.find((row) => /чародей|sorcerer/i.test(row.name))
  const elementalAffinity = sorcerer
    ? elementalAffinityPreview({
        subclassSlug: model.subclassSlugByEntryId?.[sorcerer.id] || sorcerer.subclass_name,
        sorcererLevel: sorcerer.level,
        ancestry: getFeaturePick(model.draft.featurePicks, sorcerer.id, 'dragon_ancestor'),
        chaMod: abilityModifier(model.effectiveAbilities.cha),
      })
    : null
  return (
    <>
      <div className="play-desk__scene-wrap">
      <div className="play-desk__stage-panel" hidden={model.stageHidden('attacks')}>
      {model.showCompact('attacks') ? (
        <>
          <PlayDeskAttacksCompact
            kitRows={model.isV2Sheet}
            weapons={
              getActiveSelfForm(model.draft.companions)?.form?.form_source_ref?.startsWith(
                'starry_form:archer',
              )
                ? [
                    ...model.draft.weapons,
                    {
                      id: 'starry-archer',
                      name: 'Лучистый лук',
                      catalog_id: null,
                      source_kind: 'class' as const,
                      ability: 'wis' as const,
                      is_proficient: true,
                      damage: starryFormDice(
                        model.draft.classes.find((row) => /друид|druid/i.test(row.name))?.level ??
                          model.characterLevel,
                      ),
                      damage_type: 'лучистый',
                    },
                  ]
                : [
                    ...model.draft.weapons,
                    ...artificer2014ArmorerAttacks({
                      classes: model.draft.classes,
                      subclassSlugByEntryId: model.subclassSlugByEntryId ?? {},
                      featurePicks: model.draft.featurePicks,
                      inventoryItems: model.draft.inventory.items,
                      intScore: model.draft.abilities.int ?? 10,
                      proficiencyBonus: model.proficiencyBonus,
                    }),
                  ]
            }
            companions={model.draft.companions}
            characterLevel={model.characterLevel}
            bardLevel={
              model.draft.classes.find((row) => /бард|bard/i.test(row.name))?.level ?? 0
            }
            spellMod={abilityModifier(
              model.effectiveAbilities[
                model.draft.spells.casting_ability === 'int' ||
                model.draft.spells.casting_ability === 'wis' ||
                model.draft.spells.casting_ability === 'cha'
                  ? model.draft.spells.casting_ability
                  : 'wis'
              ],
            )}
            openSessionId={model.character.open_session_id}
            characterId={model.character.id}
            characterName={model.draft.name?.trim() || model.baseCharacter.name || null}
            playConditions={model.draft.play.conditions}
            underwaterSelf={Boolean(model.draft.play.underwater)}
            onUnderwaterSelfChange={(next) => {
              model.setDraft((prev) => ({
                ...prev,
                play: { ...prev.play, underwater: next },
              }))
              model.onToast?.(next ? 'Под водой' : 'Не под водой')
            }}
            swimSpeed={model.draft.swimSpeed}
            onAddPlayEffect={(effect) => {
              model.setDraft((prev) => ({
                ...prev,
                play: {
                  ...prev.play,
                  effects: [...(prev.play.effects ?? []), effect],
                },
              }))
            }}
            onSpendReadySpellSlot={(level) => {
              const result = spendSpellSlot(model.draft.spells.slots, level)
              if (!result.ok) return false
              model.setDraft((prev) => ({
                ...prev,
                spells: { ...prev.spells, slots: result.slots },
              }))
              return true
            }}
            hpTemp={model.draft.play.hpTemp}
            abilities={model.effectiveAbilities}
            proficiencyBonus={model.proficiencyBonus}
            weaponProficiency={weaponProficiencyWithGear}
            gearBonusesByItem={model.gearEffects.byItem}
            scopedWeaponDamage={model.gearEffects.scopedWeaponDamage}
            effectWeaponBonus={weaponBonusesFromActiveEffects(model.draft.play.effects)}
            activeEffects={model.draft.play.effects ?? []}
            fightingStyleId={model.activeFightingStyleId}
            fightingStyleIds={model.fightingStyleIds}
            infusionByItem={model.infusionBonuses.weaponByItem}
            shillelagh={model.draft.play.shillelagh ?? null}
            martialArtsDie={model.martialArtsDie}
            danceBardicDie={model.danceBardicDie ?? null}
            resources={model.draft.play.resources}
            inventoryItems={model.draft.inventory.items}
            favoriteConsumableIds={model.draft.sheetUi.combatConsumableFavoriteIds}
            combatFeatures={model.playActiveFeatures}
            wildShapeFormAttacks={
              model.rulesEdition === '2024' &&
              model.druidClassRow &&
              activeBeastWildShape(model.draft.companions)
                ? formAttackRiders2024({
                    druidLevel: model.druidLevel,
                    elementalFury: readElementalFury2024(
                      model.draft.featurePicks,
                      model.druidClassRow.id,
                      model.draft.classOptions2024,
                    ),
                    moonImproved: moonImprovedFormsActive2024({
                      rulesEdition: model.rulesEdition,
                      druidLevel: model.druidLevel,
                      subclassSlug: model.druidSubclassSlug,
                    }),
                  })
                : null
            }
            onFeatureBuffApply={(input) => {
              const b04 = resolveB04FeatureSpend({
                featureId: input.featureId,
                featureNameRu: input.featureNameRu,
                classEntryId: input.classEntryId,
                classLevel: input.classLevel,
                featurePicks: model.draft.featurePicks,
                abilities: model.draft.abilities,
              })
              if (b04.kind === 'heal') {
                model.setDraft((prev) => ({
                  ...prev,
                  hpCurrent: Math.min(
                    prev.hpMax ?? b04.amount,
                    (prev.hpCurrent ?? 0) + b04.amount,
                  ),
                }))
                model.onToast(b04.label)
              }
            }}
            hasCunningAction={(model.unlockedFeatures ?? []).some(
              (f: { id?: string }) => f.id === 'cunning_action',
            )}
            tceAllowed={
              model.campaignRulesRaw == null
                ? null
                : normalizeCampaignRules(model.campaignRulesRaw).start.allowed_sources.includes(
                    'tce',
                  )
            }
            masterRules={normalizeCampaignRules(model.campaignRulesRaw).homebrew}
            noLongRestDays={model.draft.play.noLongRestDays ?? 0}
            onNoLongRestResolved={({ days, exhaustionDelta }) => {
              model.setDraft((prev) => ({
                ...prev,
                play: {
                  ...prev.play,
                  noLongRestDays: days,
                  exhaustion: Math.min(
                    6,
                    Math.max(0, (prev.play.exhaustion ?? 0) + exhaustionDelta),
                  ),
                },
              }))
            }}
            onFallingSelf={(damage, prone) => {
              model.setDraft((prev) => {
                const nextHp = Math.max(0, (prev.hpCurrent ?? 0) - Math.max(0, damage))
                let conditions = prev.play.conditions ?? []
                if (prone && !conditions.some((c) => c.slug === 'prone')) {
                  conditions = [
                    ...conditions,
                    {
                      slug: 'prone',
                      name: 'Опрокинутый',
                      catalog_id: null,
                      level: 1,
                    },
                  ]
                }
                return {
                  ...prev,
                  hpCurrent: nextHp,
                  play: { ...prev.play, conditions },
                }
              })
            }}
            onResourcesChange={(resources) => {
              model.setDraft((prev) => ({
                ...prev,
                play: { ...prev.play, resources },
              }))
            }}
            onApplyLingeringInjury={(row) => {
              model.setDraft((prev) => {
                const slug = `lingering_injury:${row.key}`
                const conditions = prev.play.conditions ?? []
                if (conditions.some((c) => c.slug === slug)) return prev
                const effects = prev.play.effects ?? []
                const effectId = `lingering:${row.key}:${Date.now()}`
                return {
                  ...prev,
                  play: {
                    ...prev.play,
                    conditions: [
                      ...conditions,
                      {
                        slug,
                        name: row.nameRu,
                        catalog_id: null,
                        level: 1,
                      },
                    ],
                    effects: [
                      ...effects,
                      {
                        id: effectId,
                        slug,
                        name: `${row.nameRu}: ${row.effectRu}`,
                        kind: 'feature',
                        origin: 'Незаживающая рана (DMG)',
                        duration: { unit: 'permanent' },
                        mods: [],
                      },
                    ],
                  },
                }
              })
            }}
            onApplySystemShockSelf={(row) => {
              model.setDraft((prev) => {
                let hpCurrent = prev.hpCurrent
                let play = { ...prev.play }
                if (row.apply === 'drop_0' || row.apply === 'drop_0_stable') {
                  hpCurrent = 0
                  play = {
                    ...play,
                    isDying: row.apply === 'drop_0',
                    deathSuccesses: 0,
                    deathFails: 0,
                  }
                }
                let conditions = play.conditions ?? []
                if (row.apply === 'stunned' && !conditions.some((c) => c.slug === 'stunned')) {
                  conditions = [
                    ...conditions,
                    {
                      slug: 'stunned',
                      name: 'Ошеломлённый',
                      catalog_id: null,
                      level: 1,
                    },
                  ]
                }
                if (
                  (row.apply === 'no_reactions' ||
                    row.apply === 'no_reactions_disadvantage') &&
                  !conditions.some((c) => c.slug === 'system_shock_no_reactions')
                ) {
                  conditions = [
                    ...conditions,
                    {
                      slug: 'system_shock_no_reactions',
                      name: 'Без реакций (шок)',
                      catalog_id: null,
                      level: 1,
                    },
                  ]
                }
                return {
                  ...prev,
                  hpCurrent,
                  play: { ...play, conditions },
                }
              })
            }}
            knownInvocationIds={collectWarlockInvocationIds({
              classes: model.draft.classes,
              featurePickValues: model.draft.featurePicks.values,
              classOptionsInvocations:
                model.baseCharacter.rules_edition === '2024'
                  ? model.draft.classOptions2024?.eldritch_invocations
                  : null,
            })}
            featurePicks={model.draft.featurePicks}
            onDragonDamagePick={(type) => {
              const monkRow = model.draft.classes.find((row) =>
                /монах|monk/i.test(String(row.name ?? '')),
              )
              if (!monkRow) return
              model.setDraft((prev) => ({
                ...prev,
                featurePicks: rememberDragonDamageType2014(
                  prev.featurePicks,
                  monkRow.id,
                  type,
                ),
              }))
            }}
            spells={model.draft.spells}
            onSpellsChange={(spells) => model.applySpellsChange(spells)}
            divineSmiteIntent={divineSmiteIntent}
            onDivineSmiteIntent={setDivineSmiteIntent}
            rollMode={model.attackRollMode()}
            elvenAccuracy={hasFeatFlag(model.draft.featGrants, 'elven_accuracy')}
            luckyArmed={Boolean(model.luckyRollArmed)}
            onLuckySpent={() => {
              model.spendLuckyPoint?.()
              model.setLuckyRollArmed?.(false)
            }}
            inspirationArmed={
              Boolean(model.inspirationRollArmed) &&
              model.baseCharacter.rules_edition !== '2024'
            }
            onInspirationSpent={() => {
              model.spendInspirationForRoll?.()
            }}
            onAfterDieRoll={(label, sides) => {
              model.offerHeroicRerollAfter?.(label, sides ?? 20)
            }}
            rulesEdition={model.baseCharacter.rules_edition}
            repeatingShotItemIds={(() => {
              const ids: string[] = []
              for (const entry of model.draft.classes) {
                const bindings = listActiveInfusionBindings(
                  model.draft.featurePicks,
                  entry.id,
                )
                for (const row of bindings) {
                  if (
                    row.itemId &&
                    (row.infusionId === 'repeating_shot' ||
                      row.infusionId.startsWith('repeating_shot'))
                  ) {
                    ids.push(row.itemId)
                  }
                }
              }
              return ids
            })()}
            onBindAmmo={(attackId, ammoItemId) => {
              model.setDraft((prev) => ({
                ...prev,
                weapons: prev.weapons.map((row) =>
                  row.id === attackId ? { ...row, ammo_item_id: ammoItemId } : row,
                ),
              }))
            }}
            onSpendAttackQty={(attackId, amount = 1) => {
              const n = Math.max(1, Math.floor(amount))
              model.setDraft((prev) => ({
                ...prev,
                weapons: prev.weapons.map((row) => {
                  if (row.id !== attackId || row.qty == null) return row
                  return { ...row, qty: Math.max(0, row.qty - n) }
                }),
              }))
            }}
            onMedicineStabilize={(targetId) => {
              const mod = model.skillModFor?.('medicine') ?? 0
              const mode = model.effectiveRollMode?.('medicine') ?? model.deskRollMode
              const medicine = model.draft.skills?.medicine
              const proficient = Boolean(medicine?.is_proficient || medicine?.is_expertise)
              const bonusDice = raceBonusDiceForCheck({
                rollBonuses: raceRollBonusesForProficiency({
                  rollBonuses: model.draft.raceGrant?.rollBonuses,
                  skillKey: 'medicine',
                  skillProficient: proficient,
                }),
                skillKey: 'medicine',
                rulesEdition: model.rulesEdition,
              })
              const payload = rollSkillCheck(
                'Медицина (стабилизация)',
                mod,
                mode,
                undefined,
                null,
                null,
                bonusDice,
              )
              if (model.inspirationRollArmed) model.spendInspirationForRoll?.()
              const ok = medicineStabilizes(payload.total)
              model.onToast?.(
                `${payload.text} vs 10 · ${ok ? 'успех' : 'провал'}`,
              )
              if (!ok) return
              model.setDraft((prev) => {
                const companion = prev.companions.find((c) => c.id === targetId)
                if (companion) {
                  return {
                    ...prev,
                    companions: prev.companions.map((c) =>
                      c.id === targetId
                        ? {
                            ...c,
                            death: {
                              successes: 3,
                              failures: c.death?.failures ?? 0,
                            },
                          }
                        : c,
                    ),
                  }
                }
                if (
                  targetId.includes(String(model.character?.id ?? '')) ||
                  targetId === 'self'
                ) {
                  return {
                    ...prev,
                    play: {
                      ...prev.play,
                      ...stabilizePlayPatch(),
                    },
                  }
                }
                return prev
              })
              model.onToast?.(`Стабилизирован · ${targetId}`)
            }}
            onLuckyPickNeeded={(input: {
              allDice: number[]
              text: string
              hitRoll: CheckRoll
            }) => {
              model.setLuckyPickPending?.(input)
            }}
            onHalflingLuckyNeeded={(input: {
              text: string
              hitRoll: CheckRoll
            }) => {
              model.setHalflingLuckyPending?.(input)
            }}
            raceSlug={model.draft.raceGrant?.slug ?? null}
            raceParentSlug={model.draft.raceGrant?.parentSlug ?? null}
            ancestryId={model.draft.raceGrant?.ancestryId ?? null}
            ftdAllowed={
              model.campaignRulesRaw == null
                ? null
                : normalizeCampaignRules(
                    model.campaignRulesRaw,
                  ).start.allowed_sources.some(
                    (s) =>
                      String(s).toLowerCase() === 'ftd' ||
                      /\bftd\b|fizban/i.test(String(s)),
                  )
            }
            savageAttacker={hasFeatFlag(model.draft.featGrants, 'savage_attacker')}
            flamesOfPhlegethos={hasFeatFlag(
              model.draft.featGrants,
              'flames_of_phlegethos',
            )}
            featGrants={model.draft.featGrants}
            spellAbilityMod={abilityModifier(
              model.effectiveAbilities[
                model.draft.spells.casting_ability === 'int' ||
                model.draft.spells.casting_ability === 'wis' ||
                model.draft.spells.casting_ability === 'cha'
                  ? model.draft.spells.casting_ability
                  : 'int'
              ] ?? 10,
            )}
            onDwarvenFortitude={() => {
              const pools = model.draft.play.hitDiceByClass ?? []
              const pool = pools.find((row: { current?: number }) => (row.current ?? 0) > 0)
              if (!pool) {
                model.onToast('Нет свободной Кости хитов')
                return
              }
              const sides = Number(String(pool.die || 'd8').replace(/\D/g, '')) || 8
              const face = 1 + Math.floor(Math.random() * sides)
              const con = Math.floor(((model.draft.abilities.con ?? 10) - 10) / 2)
              const heal = Math.max(0, face + con)
              model.setDraft((prev) => ({
                ...prev,
                hpCurrent: Math.min(prev.hpMax ?? prev.hpCurrent ?? heal, (prev.hpCurrent ?? 0) + heal),
                play: {
                  ...prev.play,
                  hitDiceByClass: (prev.play.hitDiceByClass ?? []).map((row) =>
                    row.classEntryId === pool.classEntryId
                      ? { ...row, current: Math.max(0, (row.current ?? 0) - 1) }
                      : row,
                  ),
                },
              }))
              model.onToast(`Дварфийская стойкость: Кость хитов ${face} + Тел ${con} = ${heal} хитов`)
            }}
            hitDiceTotal={Math.max(
              1,
              (model.draft.play.hitDiceByClass ?? []).reduce(
                (sum: number, row: { max?: number }) => sum + Math.max(0, row.max ?? 0),
                0,
              ) || model.totalLevel || 1,
            )}
            onHealerStabilize={(targetId) => {
              model.onToast?.(`Целитель: стабилизация · цель ${targetId}`)
              model.setDraft((prev) => {
                const slug = `o05_healer_used:${targetId}`
                const effects = prev.play.effects ?? []
                if (effects.some((e) => e.slug === slug)) return prev
                const mark: import('../../../shared/dnd/activeEffects').ActiveEffect = {
                  id: `healer-${targetId}-${Date.now()}`,
                  slug,
                  name: 'Целитель: цель уже лечили',
                  kind: 'feature',
                  origin: 'Целитель',
                  duration: { unit: 'until_short_rest', value: 1 },
                  mods: [],
                }
                return {
                  ...prev,
                  play: {
                    ...prev.play,
                    effects: [...effects, mark],
                    ...(targetId.includes(String(model.character?.id ?? ''))
                      ? {
                          isDying: false,
                          deathSuccesses: 0,
                          deathFails: 0,
                        }
                      : {}),
                  },
                }
              })
              return true
            }}
            onHealerHeal={(amount, label, targetId) => {
              model.onToast?.(label)
              model.setDraft((prev) => {
                const slug = `o05_healer_used:${targetId}`
                const effects = prev.play.effects ?? []
                const mark: import('../../../shared/dnd/activeEffects').ActiveEffect = {
                  id: `healer-${targetId}-${Date.now()}`,
                  slug,
                  name: 'Целитель: цель уже лечили',
                  kind: 'feature',
                  origin: 'Целитель',
                  duration: { unit: 'until_short_rest', value: 1 },
                  mods: [],
                }
                const nextEffects = effects.some((e) => e.slug === slug)
                  ? effects
                  : [...effects, mark]
                const selfId = String(model.character?.id ?? '')
                const healSelf =
                  targetId === selfId ||
                  targetId.endsWith(selfId) ||
                  targetId.includes(`pc:${selfId}`)
                return {
                  ...prev,
                  hpCurrent: healSelf
                    ? Math.min(
                        prev.hpMax ?? 999,
                        (prev.hpCurrent ?? 0) + Math.max(0, amount),
                      )
                    : prev.hpCurrent,
                  play: { ...prev.play, effects: nextEffects },
                }
              })
              return true
            }}
            onCastSpell={(spell) => {
              void spellReadyToCast(spell, model.rulesEdition).then((ready) =>
                model.setDeskCastSpell(ready),
              )
            }}
            bonusDice={listRollDieChips(model.draft.play.effects ?? [], 'attack').map((chip) => ({
              dice: chip.dice,
              label: chip.name,
            }))}
            damageRiders={listRollDieChips(model.draft.play.effects ?? [], 'damage').map((chip) => ({
              effectId: chip.effectId,
              name: chip.name,
              dice: chip.dice,
              once: chip.once,
              damageType: chip.damageType ?? null,
              optional: chip.optional,
              defaultChecked: chip.defaultChecked,
              meleeOnly: String(chip.condition || '').startsWith('next_melee_'),
              spendCharge: chip.spendCharge,
            }))}
            onConsumeOnceBuffDice={() => {
              const chips = listRollDieChips(model.draft.play.effects ?? [], 'attack').filter(
                (chip) => chip.once,
              )
              const ending = effectsEndingOnAttackCast(model.draft.play.effects ?? [])
              if (ending.length) {
                const names = ending.map((row) => row.name).join(', ')
                const ok =
                  typeof window !== 'undefined'
                    ? window.confirm(`Закончить «${names}»?`)
                    : true
                if (ok) {
                  const drop = new Set(ending.map((row) => row.id))
                  model.setDraft((prev) => ({
                    ...prev,
                    play: {
                      ...prev.play,
                      effects: (prev.play.effects ?? []).filter((row) => !drop.has(row.id)),
                    },
                  }))
                }
              }
              if (chips.length) {
                model.setDraft((prev) => ({
                  ...prev,
                  play: {
                    ...prev.play,
                    effects: consumeRollDieChips(prev.play.effects ?? [], chips),
                  },
                }))
              }
              // 2024 BI on target: offer spend after attack Test (player decides if failed).
              model.offerBardicInspirationAfterFail?.('Атака')
            }}
            onConsumeDamageRiders={(used) => {
              if (!used.length) return
              model.setDraft((prev) => ({
                ...prev,
                play: {
                  ...prev.play,
                  effects: consumeRollDieChips(
                    prev.play.effects ?? [],
                    used.map((row) => ({
                      effectId: row.effectId,
                      name: '',
                      dice: '',
                      once: row.once,
                      rollKind: 'damage' as const,
                      spendCharge: row.spendCharge,
                    })),
                  ),
                },
              }))
            }}
            preferMagicEmpty={model.hasMagicSources}
            onOpenSettings={() => model.setAttacksSettingsOpen(true)}
            onAddAttack={() => model.setAttacksSettingsOpen(true)}
            onOpenInventory={() => {
              model.setDeskMode('explore')
              model.setActivePanel('inventory')
            }}
            onOpenItem={openInventoryItem}
            formulaVars={model.formulaVarsBase}
            modifiers={model.draft.modifiers}
            onModifiersChange={(next) =>
              model.setDraft((prev) => ({ ...prev, modifiers: next }))
            }
            onCombatFeatureToggle={(featureId, active) => {
              if (featureId === 'reckless_attack') {
                model.setDeskRollMode(active ? 'advantage' : 'normal')
                if (active && typeof model.applyFeatureBuff === 'function') {
                  void model.applyFeatureBuff({
                    slug: 'reckless_attack',
                    name: 'Безрассудная атака',
                  })
                }
              }
            }}
            onToast={model.emitToast}
            onSpendResource={model.spendResourceOrOpenSorcery}
            onToggleConsumableFavorite={model.toggleCombatFavorite}
            onCastScroll={(itemId) => model.setDeskCastScrollId(itemId)}
            scrollCastBlock={scrollCastBlock}
            onSpendConsumable={model.spendConsumableFromDesk}
            onOpenConsumableSpendPad={(itemId) => model.setConsumableSpendPadId(itemId)}
            consumableSpendLog={model.consumableSpendLog}
            onUndoConsumableSpend={model.undoConsumableSpendFromLog}
            onToggleActivation={(attack) => {
              if (!attack.activation) return
              const turningOn = !attack.mode_active
              const poolId = attack.activation.resource_id
              if (turningOn && poolId) {
                const pool = model.draft.play.resources.find((row) => row.id === poolId)
                if (pool && pool.used >= pool.max) {
                  model.onToast('Нет зарядов режима')
                  return
                }
              }
              model.setDraft((prev) => {
                let resources = prev.play.resources
                if (turningOn && poolId) {
                  const pool = resources.find((row) => row.id === poolId)
                  if (pool && pool.used >= pool.max) return prev
                  if (pool) {
                    resources = resources.map((row) =>
                      row.id === pool.id ? { ...row, used: Math.min(row.max, row.used + 1) } : row,
                    )
                  }
                }
                return {
                  ...prev,
                  play: resources === prev.play.resources ? prev.play : { ...prev.play, resources },
                  weapons: prev.weapons.map((row) =>
                    row.id === attack.id ? { ...row, mode_active: turningOn } : row,
                  ),
                }
              })
            }}
            onToggleHeld={(attack) => {
              if (!attack.inventory_item_id) return
              model.setDraft((prev) => {
                const item = prev.inventory.items.find(
                  (row) => row.id === attack.inventory_item_id,
                )
                if (!item) return prev
                const items = equipInventoryItem(
                  prev.inventory.items,
                  item.id,
                  !item.equipped,
                )
                return {
                  ...prev,
                  inventory: { ...prev.inventory, items },
                  weapons: syncAttacksHeldFromInventory(prev.weapons, items),
                }
              })
            }}
          />
          <AttacksSettingsDialog
            open={model.attacksSettingsOpen}
            weapons={model.draft.weapons}
            abilities={model.effectiveAbilities}
            proficiencyBonus={model.proficiencyBonus}
            weaponProficiency={weaponProficiencyWithGear}
            gearBonusesByItem={model.gearEffects.byItem}
            scopedWeaponDamage={model.gearEffects.scopedWeaponDamage}
            inventoryItems={model.draft.inventory.items}
            martialArtsDie={model.martialArtsDie}
            rulesEdition={model.rulesEdition}
            formulaVars={model.formulaVarsBase}
            onChange={(weapons) => model.setDraft((prev) => ({ ...prev, weapons }))}
            onClose={() => model.setAttacksSettingsOpen(false)}
            onOpenItem={openInventoryItem}
            onToggleHeld={(attack) => {
              if (!attack.inventory_item_id) return
              model.setDraft((prev) => {
                const item = prev.inventory.items.find(
                  (row) => row.id === attack.inventory_item_id,
                )
                if (!item) return prev
                const items = equipInventoryItem(
                  prev.inventory.items,
                  item.id,
                  !item.equipped,
                )
                return {
                  ...prev,
                  inventory: { ...prev.inventory, items },
                  weapons: syncAttacksHeldFromInventory(prev.weapons, items),
                }
              })
            }}
          />
          {model.rulesEdition === '2024' &&
          model.draft.weaponMastery.known.length > 0
            ? (() => {
                const held = model.draft.weapons.find((w) => {
                  const slug =
                    (typeof w.catalog_id === 'string' && w.catalog_id.includes(':')
                      ? w.catalog_id.split(':').pop()
                      : w.catalog_id) ||
                    srdWeaponMasteryBySlug(
                      String(w.name || '')
                        .trim()
                        .toLowerCase(),
                    )?.slug
                  const key = String(slug || '').toLowerCase()
                  return (
                    Boolean(w.held) &&
                    key &&
                    model.draft.weaponMastery.known.includes(key)
                  )
                })
                if (!held) return null
                const slugGuess =
                  (typeof held.catalog_id === 'string' && held.catalog_id.includes(':')
                    ? held.catalog_id.split(':').pop()
                    : held.catalog_id) ||
                  model.draft.weaponMastery.known.find((k) =>
                    String(held.name || '')
                      .toLowerCase()
                      .includes(k),
                  ) ||
                  model.draft.weaponMastery.known[0]
                const abilityKey =
                  held.ability === 'dex' ||
                  held.ability === 'str' ||
                  held.ability === 'con' ||
                  held.ability === 'int' ||
                  held.ability === 'wis' ||
                  held.ability === 'cha'
                    ? held.ability
                    : 'str'
                const mod = abilityModifier(model.effectiveAbilities[abilityKey])
                return (
                  <WeaponMasteryAttackPanel
                    key={held.id}
                    rulesEdition={model.rulesEdition}
                    classes={model.draft.classes}
                    masteryState={model.draft.weaponMastery}
                    weaponSlug={String(slugGuess || '')}
                    weaponName={held.name}
                    hit
                    damageDealt
                    attackAbilityMod={mod}
                    proficiencyBonus={model.proficiencyBonus}
                    damageType={held.damage_type}
                    openSessionId={model.character.open_session_id}
                    characterId={model.character.id}
                    nickUsedThisTurn={masteryNickUsed}
                    cleaveUsedThisTurn={masteryCleaveUsed}
                    onNickUsed={() => setMasteryNickUsed(true)}
                    onCleaveUsed={() => setMasteryCleaveUsed(true)}
                    onApplyCondition={(condition) => {
                      if (condition !== 'prone') return
                      model.setDraft((prev) => {
                        const list = prev.play.conditions ?? []
                        if (list.some((c) => c.slug === 'prone')) return prev
                        return {
                          ...prev,
                          play: {
                            ...prev.play,
                            conditions: [
                              ...list,
                              {
                                slug: 'prone',
                                name: 'Опрокинутый',
                                catalog_id: null,
                                level: 1,
                              },
                            ],
                          },
                        }
                      })
                    }}
                    onToast={(message) => model.onToast?.(message)}
                    onFeedLine={(line) => {
                      model.onToast?.(line)
                      model.offerHeroicRerollAfter?.(`Мастерство · ${line}`, 20)
                    }}
                  />
                )
              })()
            : null}
        </>
      ) : (
        <AttacksPanel
          edition={model.baseCharacter.rules_edition as RulesEdition}
          weapons={model.draft.weapons}
          abilities={model.effectiveAbilities}
          proficiencyBonus={model.proficiencyBonus}
          weaponProficiency={weaponProficiencyWithGear}
          gearBonusesByItem={model.gearEffects.byItem}
          scopedWeaponDamage={model.gearEffects.scopedWeaponDamage}
          inventoryItems={model.draft.inventory.items}
          fightingStyleId={model.activeFightingStyleId}
          fightingStyleIds={model.fightingStyleIds}
          infusionByItem={model.infusionBonuses.weaponByItem}
          shillelagh={model.draft.play.shillelagh ?? null}
          martialArtsDie={model.martialArtsDie}
          formulaVars={model.formulaVarsBase}
          onOpenItem={openInventoryItem}
          onChange={(weapons) => model.setDraft((prev) => ({ ...prev, weapons }))}
          onToggleHeld={(attack) => {
            if (!attack.inventory_item_id) return
            model.setDraft((prev) => {
              const item = prev.inventory.items.find(
                (row) => row.id === attack.inventory_item_id,
              )
              if (!item) return prev
              const items = equipInventoryItem(
                prev.inventory.items,
                item.id,
                !item.equipped,
              )
              return {
                ...prev,
                inventory: { ...prev.inventory, items },
                weapons: syncAttacksHeldFromInventory(prev.weapons, items),
              }
            })
          }}
        />
      )}
      {/* Bladesinger combat hints on Бой/attacks stage (visible with Песнь активна). */}
      <Wizard2024CombatBlock
        rulesEdition={model.rulesEdition}
        classes={model.draft.classes}
        subclassSlugByEntryId={model.subclassSlugByEntryId}
        resources={model.draft.play.resources}
      />

      </div>

      <div className="play-desk__stage-panel" hidden={model.stageHidden('inventory')}>
      <InventoryPanel
        edition={model.baseCharacter.rules_edition as RulesEdition}
        inventory={model.draft.inventory}
        strengthScore={model.effectiveAbilities?.str ?? model.draft.abilities.str}
        carrySizeLarger={raceCountsAsLargerForCarry(model.draft.raceGrant?.slug)}
        encumbranceVariant={normalizeCampaignRules(model.campaignRulesRaw).homebrew.encumbrance}
        armorProficiency={model.draft.identity.armor}
        weapons={model.draft.weapons}
        autoAc={model.armorClass.ac}
        acHint={model.armorClass.summary}
        attunementFilled={filledAttunementCount(model.draft.attunements)}
        attunementLimit={maxAttunementsForClasses(model.draft.classes)}
        attunements={model.draft.attunements}
        onAttunementsChange={model.applyAttunements}
        classLevels={model.draft.classes}
        attunementCharacter={{
          classes: model.draft.classes,
          raceCatalogId: model.draft.raceCatalogId,
          raceSlug: model.draft.raceGrant?.slug ?? null,
          raceParentSlug: model.draft.raceGrant?.parentSlug ?? null,
          alignmentSlug: model.draft.identity.alignment,
          alignmentUnresolved: Boolean(model.draft.identity.alignmentText),
        }}
        favoriteConsumableIds={model.draft.sheetUi.combatConsumableFavoriteIds}
        onToggleConsumableFavorite={model.toggleCombatFavorite}
        onCastScroll={(itemId) => model.setDeskCastScrollId(itemId)}
        scrollCastBlock={scrollCastBlock}
        onOpenAttunement={() => model.setAttunementDialogOpen(true)}
        /* Header owns CoinPad only on wide desk; compact uses panel-local pad. */
        onOpenCoins={() => model.setCoinPadOpen(true)}
        focusItemId={focusInventoryItemId}
        onFocusItemConsumed={() => setFocusInventoryItemId(null)}
        onToast={model.onToast}
        onTransferItem={(item) =>
          setTransferMode({
            kind: 'item',
            itemId: item.id,
            itemName: item.name || 'Предмет',
            maxQty: Math.max(1, item.qty || 1),
          })
        }
        onTransferCoins={() =>
          setTransferMode({
            kind: 'coins',
            balances: {
              cp: model.draft.inventory.coins.cp ?? 0,
              sp: model.draft.inventory.coins.sp ?? 0,
              ep: model.draft.inventory.coins.ep ?? 0,
              gp: model.draft.inventory.coins.gp ?? 0,
              pp: model.draft.inventory.coins.pp ?? 0,
            },
          })
        }
        onChange={(inventory) =>
          model.setDraft((prev) => {
            const bladesinger2024 =
              String(model.rulesEdition || model.baseCharacter?.rules_edition || '') ===
                '2024' &&
              Object.values(model.subclassSlugByEntryId ?? {}).some(
                (slug) => String(slug || '').toLowerCase() === 'wizard__bladesinger',
              )
            const items = markBladesingerMeleeFocusItems2024(
              inventory.items,
              bladesinger2024,
            )
            const nextInventory = items === inventory.items ? inventory : { ...inventory, items }
            const focusSpells = withSpellFocusFlags(prev.spells, items)
            const isWizard =
              model.spellLearnBudgets?.some(
                (row: { mode: string }) => row.mode === 'spellbook',
              ) === true ||
              model.spellLearnBudget?.mode === 'spellbook' ||
              prev.classes.some((row) => /волшебник|wizard|маг/i.test(row.name))
            const synced = syncWizardSpellbookWithInventory({
              isWizard,
              spells: focusSpells,
              items,
            })
            if (synced.message) queueMicrotask(() => model.onToast(synced.message!))
            return {
              ...prev,
              inventory: nextInventory,
              weapons: syncAttacksHeldFromInventory(prev.weapons, items),
              spells: synced.spells,
            }
          })
        }
        onWeaponsChange={(weapons) => model.setDraft((prev) => ({ ...prev, weapons }))}
      />
      <TransferDialog
        open={transferMode != null}
        busy={transferBusy}
        peers={transferPeers}
        mode={transferMode}
        onClose={() => setTransferMode(null)}
        onSubmit={(payload) => {
          const lobbyId = payload.lobby_id || party.lobbyId || model.baseCharacter.lobby_id
          if (!lobbyId) {
            model.onToast('Нужно быть в лобби, чтобы передать')
            return
          }
          void (async () => {
            setTransferBusy(true)
            try {
              const result = await transferLobbyInventory(lobbyId, {
                from_character_id: model.baseCharacter.id,
                to_character_id: payload.to_character_id,
                item_id: payload.item_id,
                qty: payload.qty,
                coin_currency: payload.coin_currency,
                coin_amount: payload.coin_amount,
                session_id: model.baseCharacter.open_session_id ?? null,
              })
              // Локально сразу убрать у отправителя — получатель подтянет через WS.
              model.setDraft((prev) => {
                const inv = { ...prev.inventory }
                if (payload.item_id) {
                  const qty = Math.max(1, payload.qty ?? 1)
                  inv.items = prev.inventory.items
                    .map((row) => {
                      if (row.id !== payload.item_id) return row
                      const nextQty = Math.max(0, (row.qty || 0) - qty)
                      return nextQty <= 0 ? null : { ...row, qty: nextQty }
                    })
                    .filter((row): row is NonNullable<typeof row> => row != null)
                } else if (payload.coin_currency && payload.coin_amount) {
                  const key = payload.coin_currency
                  inv.coins = {
                    ...prev.inventory.coins,
                    [key]: Math.max(
                      0,
                      (prev.inventory.coins[key] ?? 0) - payload.coin_amount,
                    ),
                  }
                }
                return { ...prev, inventory: inv }
              })
              model.onToast(result.summary)
              setTransferMode(null)
            } catch (err) {
              model.onToast(
                err instanceof ApiRequestError
                  ? err.message
                  : 'Не удалось передать',
              )
            } finally {
              setTransferBusy(false)
            }
          })()
        }}
      />
      <AttunementDialog
        open={model.attunementDialogOpen}
        onClose={() => model.setAttunementDialogOpen(false)}
        attunements={model.draft.attunements}
        inventoryItems={model.draft.inventory.items}
        character={{
          classes: model.draft.classes,
          raceCatalogId: model.draft.raceCatalogId,
          raceSlug: model.draft.raceGrant?.slug ?? null,
          raceParentSlug: model.draft.raceGrant?.parentSlug ?? null,
          alignmentSlug: model.draft.identity.alignment,
          alignmentUnresolved: Boolean(model.draft.identity.alignmentText),
        }}
        onChange={model.applyAttunements}
        onPatchItem={(itemId, patch) =>
          model.setDraft((prev) => ({
            ...prev,
            inventory: {
              ...prev.inventory,
              items: prev.inventory.items.map((item) =>
                item.id === itemId ? { ...item, ...patch } : item,
              ),
            },
          }))
        }
      />

      </div>

      <div className="play-desk__stage-panel" hidden={model.stageHidden('features')}>
      {/* Features: ClassFeaturesPanel glance→expand — no compact/full flip. */}
      {/* ABL-01: Благочестие только при MOT в кампании или если у героя выбран бог. */}
      {Boolean(model.draft.piety.god) ||
      (model.campaignRulesRaw != null &&
        normalizeCampaignRules(model.campaignRulesRaw).start.allowed_sources.includes(
          'mot',
        )) ? (
        <PietyPanel
          piety={model.draft.piety}
          onChange={(nextPiety: PietyState) =>
            model.setDraft((prev) => {
              const reverted = syncPietyChampion({
                ...prev,
                piety: { ...prev.piety, score: 0 },
              })
              return {
                ...reverted,
                piety: { ...nextPiety, champion_applied: 0 },
              }
            })
          }
        />
      ) : null}
      <WeaponMasteryPanel
        rulesEdition={model.rulesEdition}
        classes={model.draft.classes}
        state={model.draft.weaponMastery}
        onChange={(weaponMastery) =>
          model.setDraft((prev) => ({ ...prev, weaponMastery }))
        }
        weaponOptions={[...SRD_WEAPONS_2024_MASTERY]}
        hasSimpleProf
        hasMartialProf
        onToast={(message) => model.onToast?.(message)}
      />
      <ClassOptions2024Panel
        rulesEdition={model.rulesEdition}
        classes={model.draft.classes}
        state={model.draft.classOptions2024}
        onChange={(classOptions2024) =>
          model.setDraft((prev) => ({ ...prev, classOptions2024 }))
        }
        onToast={(message) => model.onToast?.(message)}
      />
      <ClassOptions2024CombatPanel
        rulesEdition={model.rulesEdition}
        classes={model.draft.classes}
        options={model.draft.classOptions2024}
        onOptionsChange={(classOptions2024) =>
          model.setDraft((prev) => ({ ...prev, classOptions2024 }))
        }
        sneakAttackScale={
          typeof model.progression2024?.scales?.['rogue:sneak_attack'] === 'string'
            ? String(model.progression2024.scales['rogue:sneak_attack'])
            : null
        }
        dexMod={abilityModifier(model.effectiveAbilities?.dex ?? model.draft.abilities.dex)}
        proficiencyBonus={model.proficiencyBonus}
        channelRemaining={
          model.draft.play.resources.find((r) =>
            String(r.id).includes('channel_divinity'),
          )
            ? Math.max(
                0,
                (model.draft.play.resources.find((r) =>
                  String(r.id).includes('channel_divinity'),
                )?.max || 0) -
                  (model.draft.play.resources.find((r) =>
                    String(r.id).includes('channel_divinity'),
                  )?.used || 0),
              )
            : 0
        }
        onSpendChannel={(n) =>
          model.setDraft((prev) => ({
            ...prev,
            play: {
              ...prev.play,
              resources: prev.play.resources.map((r) =>
                String(r.id).includes('channel_divinity')
                  ? { ...r, used: Math.min(r.max, (r.used || 0) + n) }
                  : r,
              ),
            },
          }))
        }
        sorceryPointsMax={
          model.draft.play.resources.find((r) => String(r.id).includes('sorcery_points'))
            ?.max || 0
        }
        sorceryPointsUsed={
          model.draft.play.resources.find((r) => String(r.id).includes('sorcery_points'))
            ?.used || 0
        }
        onSpendSorcery={(newUsed) =>
          model.setDraft((prev) => ({
            ...prev,
            play: {
              ...prev.play,
              resources: prev.play.resources.map((r) =>
                String(r.id).includes('sorcery_points') ? { ...r, used: newUsed } : r,
              ),
            },
          }))
        }
        openSessionId={model.character?.open_session_id}
        characterId={model.baseCharacter?.id ?? model.character?.id}
        onToast={(message) => model.onToast?.(message)}
      />
      <Bard2024CombatBlock
        rulesEdition={model.rulesEdition}
        classes={model.draft.classes}
        subclassSlugByEntryId={model.subclassSlugByEntryId}
        resources={model.draft.play.resources}
        dexMod={abilityModifier(model.effectiveAbilities?.dex ?? model.draft.abilities.dex)}
        danceActive={Boolean(model.danceBardicDie)}
        onBardFeatureUse={(request) => model.setBardFeatureUse(request)}
      />
      <ClassFeaturesPanel
        classes={model.draft.classes}
        characterLevel={model.characterLevel}
        abilities={model.draft.abilities}
        alignmentSlug={model.draft.identity.alignment}
        alignmentText={model.draft.identity.alignmentText}
        subclassSlugByEntryId={model.subclassSlugByEntryId}
        subclassTransitionByEntryId={model.subclassTransitionByEntryId}
        unlockedFeatures={
          model.baseCharacter.rules_edition === '2024' ? model.unlockedFeatures : undefined
        }
        requestedFilter={model.featuresFilterRequest}
        onRequestedFilterConsumed={() => model.setFeaturesFilterRequest(null)}
        tceAllowed={
          model.campaignRulesRaw == null
            ? null
            : normalizeCampaignRules(model.campaignRulesRaw).start.allowed_sources.includes(
                'tce',
              )
        }
        allowedSources={
          model.campaignRulesRaw == null
            ? null
            : normalizeCampaignRules(model.campaignRulesRaw).start.allowed_sources
        }
        resources={model.draft.play.resources}
        onResourcesChange={(resources) =>
          model.setDraft((prev) => ({
            ...prev,
            play: { ...prev.play, resources },
          }))
        }
        featurePicks={model.draft.featurePicks}
        onFeaturePicksChange={model.applyFeaturePicksWithExpertise}
        skills={model.draft.skills}
        tools={mergeToolNames(model.draft.identity.tools, model.gearEffects.toolProficiencies)}
        classAsi={model.draft.classAsi}
        spells={model.draft.spells}
        onSpellsChange={(spells) => model.setDraft((prev) => ({ ...prev, spells }))}
        divineSmiteIntent={divineSmiteIntent}
        onDivineSmiteIntent={setDivineSmiteIntent}
        edition={model.rulesEdition}
        wearingHeavyArmor={
          equippedArmorPieces(model.draft.inventory.items).armor?.kind === 'heavy'
        }
        companions={model.draft.companions}
        onCompanionsChange={(companions) =>
          model.setDraft((prev) => ({ ...prev, companions }))
        }
        featGrants={model.draft.featGrants}
        darkvision={model.effectiveDarkvisionFt}
        defenseSummary={withConditionImmunities(
          withSpellResistance(
            formatDefenseSummary(
              sheetDamageProfile({
                raceSlug: model.draft.raceGrant?.slug,
                raceResistances: model.draft.raceGrant?.damageResistances,
                raceImmunities: model.draft.raceGrant?.damageImmunities,
                ancestryDamage: dragonbornAncestryDamage(model.draft.raceGrant?.ancestryId),
                gear: model.gearEffects,
                effects: model.draft.play.effects,
                infusionResistances: model.infusionBonuses?.resistances,
                featResistances: featResistanceTypes(model.draft.featGrants),
                featureResistances: [
                  ...elementalShieldingResistanceLines2024({
                    rulesEdition: model.rulesEdition,
                    classes: model.draft.classes,
                    featurePicks: model.draft.featurePicks,
                    subclassSlugByEntryId: model.subclassSlugByEntryId,
                  }),
                  ...forgeDomainDefenseLines({
                    features: model.unlockedFeatures ?? [],
                    wearingHeavyArmor:
                      equippedArmorPieces(model.draft.inventory.items).armor?.kind ===
                      'heavy',
                  }),
                ],
              }),
            ),
            model.rulesEdition === '2024'
              ? spellResistanceDefenseNote2024(
                  wizard2024Flags(
                    wizard2024Context({
                      rulesEdition: model.rulesEdition,
                      classes: model.draft.classes,
                      subclassSlugByEntryId: model.subclassSlugByEntryId,
                    }),
                  ),
                )
              : '',
          ),
          [
            ...model.gearEffects.conditionImmunities,
            ...(model.draft.raceGrant?.conditionImmunities ?? []).map((name) => ({
              name,
            })),
          ],
        )}
        raceName={model.draft.raceName}
        raceSizeLabel={raceSizeLabel(
          model.draft.raceGrant?.size || model.draft.identity.size,
        )}
        raceTraitCards={model.draft.raceGrant?.traitCards ?? []}
        raceTraitsText={model.draft.raceGrant?.traitsText ?? ''}
        raceSlug={model.draft.raceGrant?.slug ?? null}
        raceSaveAdvantageNote={(model.raceSaveAdvantageNotes ?? []).join(' · ')}
        raceChoicePrompt={(() => {
          const grant = model.draft.raceGrant
          if (!grant) return null
          const level = model.characterLevel
          if (
            (grant.slug === 'aasimar' || grant.parentSlug === 'aasimar') &&
            level >= 3 &&
            !grant.revelationId
          ) {
            return 'Небесное откровение ещё не выбрано'
          }
          if (grant.slug === 'eladrin_mpmm' && !grant.seasonId) {
            return 'Сезон эладрина ещё не выбран'
          }
          if (
            grant.slug === 'simic_hybrid' &&
            level >= 5 &&
            !model.draft.raceGrantPicks?.variableTraitLevel5Id
          ) {
            return 'Животное усиление 5 уровня ещё не выбрано'
          }
          return null
        })()}
        onRaceChoice={() => {
          void model.openRaceSetupFromNeedsSetup()
        }}
        backgroundName={
          model.draft.identity.background?.trim() ||
          model.draft.backgroundGrant?.slug ||
          ''
        }
        backgroundFeature={model.resolvedBackgroundFeature}
        customFeatures={model.draft.customFeatures}
        onCustomFeaturesChange={(customFeatures) =>
          model.setDraft((prev) => ({ ...prev, customFeatures }))
        }
        onToast={model.onToast}
        onAberrantMarkRoll={(kind) => {
          const grant = (model.draft.featGrants ?? []).find(
            (row: { slug?: string }) => String(row.slug || '').toLowerCase() === 'aberrant_dragonmark',
          )
          if (!grant) return
          if (kind === 'flaw') {
            const rolled = rollAberrantFlaw()
            model.setDraft((prev) => ({
              ...prev,
              featGrants: (prev.featGrants ?? []).map((row) =>
                row.id === grant.id
                  ? {
                      ...row,
                      picks: {
                        ...row.picks,
                        enumIds: { ...row.picks.enumIds, aberrant_flaw: `${rolled.die}: ${rolled.text}` },
                      },
                    }
                  : row,
              ),
            }))
            model.onToast(`Изъян искажённой метки (к8 ${rolled.die}): ${rolled.text}`)
            return
          }
          const pools = model.draft.play.hitDiceByClass ?? []
          const pool = pools.find((row: { current?: number }) => (row.current ?? 0) > 0)
          if (!pool) {
            model.onToast('Нет свободной Кости хитов')
            return
          }
          const sides = Number(String(pool.die || 'd8').replace(/\D/g, '')) || 8
          const face = 1 + Math.floor(Math.random() * sides)
          model.setDraft((prev) => {
            const nextPools = (prev.play.hitDiceByClass ?? []).map((row) =>
              row.classEntryId === pool.classEntryId
                ? { ...row, current: Math.max(0, (row.current ?? 0) - 1) }
                : row,
            )
            if (face % 2 === 0) {
              return {
                ...prev,
                play: {
                  ...prev.play,
                  hitDiceByClass: nextPools,
                  hpTemp: Math.max(prev.play.hpTemp || 0, face),
                },
              }
            }
            return { ...prev, play: { ...prev.play, hitDiceByClass: nextPools } }
          })
          model.onToast(
            face % 2 === 0
              ? `Метка: Кость хитов ${face}, чёт — ${face} временных хитов`
              : `Метка: Кость хитов ${face}, нечёт — ${face} урона силовым полем случайному существу в 30 фт (если никого нет — вам)`,
          )
        }}
        onFeatureBuffApply={(input) => {
          if (input.featureId === 'rage') {
            model.setDraft((prev) => {
              let resources = resetFanaticalFocusOnRageEnter(
                prev.play.resources,
                input.classEntryId,
              )
              const ragePool = resources.find((row) => {
                const parsed = parseFeatureResourceId(row.id)
                return (
                  parsed?.poolId === 'rage' &&
                  parsed.classEntryId === input.classEntryId
                )
              })
              if (ragePool) {
                resources = rageActiveLabelOnPool(resources, ragePool.id, true)
              }
              return { ...prev, play: { ...prev.play, resources } }
            })
          }
          if (input.featureId === 'feat:chromatic_infusion') {
            const pool = (model.draft.play.resources ?? []).find(
              (row: { id?: string; used?: number; max?: number }) =>
                String(row.id || '').startsWith('feat-grant:') &&
                String(row.id || '').endsWith(':chromatic_infusion'),
            )
            if (pool?.id && (pool.used ?? 0) < (pool.max ?? 0)) {
              model.setDraft((prev) => ({
                ...prev,
                play: {
                  ...prev.play,
                  resources: (prev.play.resources ?? []).map((row) =>
                    row.id === pool.id ? { ...row, used: row.used + 1 } : row,
                  ),
                },
              }))
            }
          }
          const b04 = resolveB04FeatureSpend({
            featureId: input.featureId,
            featureNameRu: input.featureNameRu,
            classEntryId: input.classEntryId,
            classLevel: input.classLevel,
            featurePicks: model.draft.featurePicks,
            abilities: model.draft.abilities,
            buffOption: input.option,
          })
          const b05 =
            b04.kind === 'none'
              ? resolveB05FeatureSpend({
                  featureId: input.featureId,
                  featureNameRu: input.featureNameRu,
                  classEntryId: input.classEntryId,
                  classLevel: input.classLevel,
                  abilities: model.draft.abilities,
                  proficiencyBonus: model.proficiencyBonus,
                  martialArtsDie: model.martialArtsDie,
                })
              : { kind: 'none' as const }
          const b06 =
            b04.kind === 'none' && b05.kind === 'none'
              ? resolveB06FeatureSpend({
                  featureId: input.featureId,
                  featureNameRu: input.featureNameRu,
                  classEntryId: input.classEntryId,
                  classLevel: input.classLevel,
                  featurePicks: model.draft.featurePicks,
                  abilities: model.draft.abilities,
                  rulesEdition: model.rulesEdition,
                  attunedMagicItemCount: (model.draft.attunements ?? []).filter(
                    (slot: { item_id?: string | null }) => Boolean(slot.item_id),
                  ).length,
                })
              : { kind: 'none' as const }
          const b07 =
            b04.kind === 'none' && b05.kind === 'none' && b06.kind === 'none'
              ? resolveB07FeatureSpend({
                  featureId: input.featureId,
                  featureNameRu: input.featureNameRu,
                  characterLevel: model.characterLevel,
                  proficiencyBonus: model.proficiencyBonus,
                  abilities: model.draft.abilities,
                })
              : { kind: 'none' as const }
          const b08 =
            b04.kind === 'none' &&
            b05.kind === 'none' &&
            b06.kind === 'none' &&
            b07.kind === 'none'
              ? resolveB08FeatureSpend({
                  featureId: input.featureId,
                  featureNameRu: input.featureNameRu,
                  characterLevel: model.characterLevel,
                  proficiencyBonus: model.proficiencyBonus,
                  abilities: model.draft.abilities,
                  raceSlug: model.draft.raceGrant?.slug ?? null,
                  revelationId:
                    (model.draft.raceGrant as { revelationId?: string | null } | null)
                      ?.revelationId ?? null,
                  seasonId:
                    (model.draft.raceGrant as { seasonId?: string | null } | null)
                      ?.seasonId ?? null,
                })
              : { kind: 'none' as const }
          const action =
            b04.kind !== 'none'
              ? b04
              : b05.kind !== 'none'
                ? b05
                : b06.kind !== 'none'
                  ? b06
                  : b07.kind !== 'none'
                    ? b07
                    : b08
          if (action.kind === 'heal') {
            model.setDraft((prev) => ({
              ...prev,
              hpCurrent: Math.min(
                prev.hpMax ?? action.amount,
                (prev.hpCurrent ?? 0) + action.amount,
              ),
            }))
            model.onToast(action.label)
            return
          }
          if (action.kind === 'temp_hp') {
            const amount = action.amount
            const current = model.draft.play.hpTemp || 0
            const applyTemp = () => {
              model.setDraft((prev) => ({
                ...prev,
                play: { ...prev.play, hpTemp: amount },
              }))
            }
            if (action.forceReplace || current <= 0) {
              applyTemp()
            } else if (model.askTempHpReplace) {
              void model.askTempHpReplace({ current, incoming: amount }).then(
                (choice: 'keep' | 'replace') => {
                  if (choice === 'replace') applyTemp()
                },
              )
            } else {
              applyTemp()
            }
            model.onToast(action.label)
            return
          }
          if (action.kind !== 'buff') return
          if ('clearConcentration' in action && action.clearConcentration) {
            model.clearConcentrationDismissingCompanions?.(null)
          }
          if (action.targetsSelf === false) {
            setPendingAllyBuff({
              slug: action.slug,
              name: action.name || input.featureNameRu,
              classLevel: action.classLevel,
              casterMod: action.casterMod,
              option: action.option,
              slotLevel:
                'slotLevel' in action ? action.slotLevel : undefined,
              auraAllyDefaultOff:
                'auraAllyDefaultOff' in action
                  ? Boolean(action.auraAllyDefaultOff)
                  : action.slug.startsWith('aura_of_'),
            })
            return
          }
          void model
            .applyFeatureBuff({
              slug: action.slug,
              name: action.name,
              classLevel: action.classLevel,
              casterMod: action.casterMod,
              option: action.option,
              slotLevel:
                action.kind === 'buff' && 'slotLevel' in action
                  ? action.slotLevel
                  : undefined,
              auraAllyDefaultOff:
                action.kind === 'buff' && 'auraAllyDefaultOff' in action
                  ? action.auraAllyDefaultOff
                  : undefined,
            })
            .then((res: { error?: string } | undefined) => {
              if (res?.error) model.onToast(res.error)
              else if (action.slug === 'rage') {
                const tceOn =
                  model.campaignRulesRaw != null &&
                  normalizeCampaignRules(model.campaignRulesRaw).start.allowed_sources.includes(
                    'tce',
                  )
                const pounce =
                  tceOn &&
                  (model.playActiveFeatures ?? []).some(
                    (f: { id?: string }) => f.id === 'instinctive_pounce',
                  )
                model.onToast(
                  pounce
                    ? `В ярости · ${INSTINCTIVE_POUNCE_HINT}`
                    : 'В ярости',
                )
              }
            })
        }}
        onOpenInfusions={(classEntryId) => {
          const row = model.draft.play.resources.find(
            (r) =>
              r.id.includes(':infusion_slots:') &&
              r.id.endsWith(`:${classEntryId}`),
          )
          if (row) model.setInfusionsSpendId(row.id)
          else model.onToast('Пул активных инфузий ещё не синхронизирован')
        }}
        onOpenInvocations={(classEntryId) =>
          model.setInvocationsOpen({ classEntryId })
        }
        onCastPactChainFamiliar={(classEntryId) =>
          model.openPactChainFamiliarCast(classEntryId)
        }
        onOpenRangerFavored={(classEntryId) =>
          model.setRangerFavoredOpen({ classEntryId })
        }
        onOpenSoulTrinkets={(classEntryId) => {
          const row = model.draft.play.resources.find(
            (r) =>
              r.id.includes(':soul_trinkets:') &&
              r.id.endsWith(`:${classEntryId}`),
          )
          if (row) model.setSoulTrinketsSpendId(row.id)
          else model.onToast('Пул частиц души ещё не синхронизирован')
        }}
        onWildShapeFork={(request) => model.setWildShapeFork(request)}
        onOpenRecovery={(id) => model.setArcaneRecoverySpendId(id)}
        hpCurrent={model.draft.hpCurrent}
        hpMax={model.draft.hpMax}
        onHpChange={(hp) => model.setDraft((prev) => ({ ...prev, hpCurrent: hp }))}
        onFeatureSelfForm={(request) => model.setFeatureSelfForm(request)}
        inventoryItems={model.draft.inventory.items}
        onInventoryChange={(items) =>
          model.setDraft((prev) => ({
            ...prev,
            inventory: { ...prev.inventory, items },
          }))
        }
        forgeBlessingPinnedItemId={model.draft.sheetUi.forgeBlessingPinnedItemId}
        onForgeBlessingPinnedItemIdChange={(itemId) =>
          model.patchSheetUi({ forgeBlessingPinnedItemId: itemId })
        }
        concentration={model.draft.play.concentration}
        onConcentrationChange={(concentration) => {
          let notice: string | null = null
          model.setDraft((prev) => {
            const result = applyConcentrationChangeToCompanions({
              companions: prev.companions,
              previous: prev.play.concentration,
              next: concentration,
            })
            notice = concentrationEndNotice(result)
            return {
              ...prev,
              companions: result.companions,
              play: { ...prev.play, concentration },
            }
          })
          if (notice) model.onToast(notice)
        }}
        onWizardFeatureUse={(request) => model.setWizardFeatureUse(request)}
        onSorcererFeatureUse={(request) => model.setSorcererFeatureUse(request)}
        onMonkFeatureUse={(request) => model.setMonkFeatureUse(request)}
        onWarlockFeatureUse={(request) => model.setWarlockFeatureUse(request)}
        onClericFeatureUse={(request) => model.setClericFeatureUse(request)}
        onPaladinFeatureUse={(request) => {
          const fid = String(request.featureId || '')
            .trim()
            .replace(/_/g, '-')
          if (fid === 'lay-on-hands' || fid === 'lay_on_hands') {
            if (request.resourceId) model.setLayOnHandsSpendId(request.resourceId)
            return
          }
          model.setPaladinFeatureUse(request)
        }}
        onBardFeatureUse={(request) => model.setBardFeatureUse(request)}
        onDruidFeatureUse={(request) => model.setDruidFeatureUse(request)}
        onRangerFeatureUse={(request) => model.setRangerFeatureUse(request)}
        onFighterFeatureUse={(request) => model.setFighterFeatureUse(request)}
        onBarbarianFeatureUse={(request) => model.setBarbarianFeatureUse(request)}
        onRogueFeatureUse={(request) => model.setRogueFeatureUse(request)}
        onArtificerFeatureUse={(request) => model.setArtificerFeatureUse(request)}
        onSorceryPointsSpend={(resourceId) => model.setSorcerySpendId(resourceId)}
        onOpenChannelDivinity={(resourceId) => model.setChannelDivinitySpendId(resourceId)}
        onMoonFormSlotHeal={({ slotLevel, diceCount, diceSize }) => {
          const form = model.draft.companions.find(
            (c) => c.role === 'self_form' && c.active,
          )
          if (!form || form.stats.hp == null) return null
          const rolled = rollDice(diceCount, diceSize)
          let message = ''
          model.setDraft((prev) => {
            const healed = healSelfForm({
              companions: prev.companions,
              amount: rolled.total,
              formId: form.id,
            })
            message = `Исцеление в облике: ячейка ${slotLevel} → ${diceCount}к${diceSize} = ${rolled.total} [${rolled.rolls.join('+')}] · ${healed.message}`
            return { ...prev, companions: healed.companions }
          })
          return message || null
        }}
      />

      </div>

      <div
        className={`play-desk__stage-panel${model.deskSplit && model.splitSecondary === 'spells' ? ' is-pinned' : ''}`}
        hidden={model.stageHidden('spells')}
      >
      {model.showCompact('spells') ? (
        <>
          <PlayDeskSpellsCompact
            kitRows={model.isV2Sheet}
            spells={model.draft.spells}
            abilities={model.effectiveAbilities}
            proficiencyBonus={model.proficiencyBonus}
            modifiers={model.spellCastModifiers}
            formulaVars={model.formulaVarsBase}
            learnBudget={model.spellLearnBudget}
            learnBudgets={model.spellLearnBudgets}
            classes={model.draft.classes}
            elementalAffinity={elementalAffinity}
            knownInvocationIds={collectWarlockInvocationIds({
              classes: model.draft.classes,
              featurePickValues: model.draft.featurePicks.values,
              classOptionsInvocations:
                model.rulesEdition === '2024'
                  ? model.draft.classOptions2024?.eldritch_invocations
                  : null,
            })}
            warlockLevel={
              model.draft.classes.find((row) => /колдун|warlock/i.test(row.name))?.level ??
              model.characterLevel
            }
            potentSpellcastingBonus={potentSheet.bonus}
            potentSpellcastingClass={potentSheet.classSlug}
            potentSpellcastingRangeBonusFt={potentSheet.rangeBonusFt}
            blessedStrikesCantrip={blessedStrikesCantrip}
            discipleOfLifeActive={discipleOfLifeActive}
            improvedIllusions={
              model.rulesEdition === '2024' &&
              wizard2024Flags(
                wizard2024Context({
                  rulesEdition: model.rulesEdition,
                  classes: model.draft.classes,
                  subclassSlugByEntryId: model.subclassSlugByEntryId,
                }),
              ).improvedIllusions
            }
            castProfiles={model.spellcastingSync.castProfiles}
            characterLevel={model.characterLevel}
            pinned={model.deskSplit && model.splitSecondary === 'spells'}
            concentration={model.draft.play.concentration}
            edition={model.rulesEdition}
            settingsLabel={model.isPlayDesk ? 'Магия' : 'Книга'}
            onOpenSettings={() => {
              if (!model.isPlayDesk) model.setMobileSpellSurface('book')
              model.setSpellsSettingsOpen(true)
            }}
            onSpellsChange={(spells) => model.applySpellsChange(spells)}
            onCastSpell={(spell) => {
              model.setDeskCastMetamagic?.(null)
              void spellReadyToCast(spell, model.rulesEdition).then((ready) =>
                model.setDeskCastSpell(ready),
              )
            }}
            ritualBookLabel={ritualLabel}
            onOpenRitualBook={() => setRitualBookOpen(true)}
            onConcentrateSpell={(spell) => model.setDeskCastSpell(spell)}
            onClearSplit={
              model.deskSplit && model.splitSecondary === 'spells'
                ? () => model.patchSheetUi({ deskSplit: false })
                : undefined
            }
            onSlotUsedChange={(level, used) => {
              const key = String(level)
              model.setDraft((prev) => {
                const slot = prev.spells.slots[key] ?? { max: 0, used: 0 }
                const nextUsed = Math.min(slot.max, Math.max(0, used))
                if (nextUsed === slot.used) return prev
                return {
                  ...prev,
                  spells: {
                    ...prev.spells,
                    slots: {
                      ...prev.spells.slots,
                      [key]: { ...slot, used: nextUsed },
                    },
                  },
                }
              })
            }}
            onPactUsedChange={(used) => {
              model.setDraft((prev) => {
                const pact = prev.spells.pact_slots
                if (!pact) return prev
                const nextUsed = Math.min(pact.max, Math.max(0, used))
                if (nextUsed === pact.used) return prev
                return {
                  ...prev,
                  spells: {
                    ...prev.spells,
                    pact_slots: { ...pact, used: nextUsed },
                  },
                }
              })
            }}
          />
          <SpellsSettingsDialog
            open={model.spellsSettingsOpen}
            edition={model.rulesEdition}
            extraCantripsBySlug={model.primalOrderExtraCantrips}
            className={model.classSummary || model.primaryClass?.name || ''}
            level={model.characterLevel}
            classes={model.draft.classes}
            featurePicks={model.draft.featurePicks}
            subclassCasters={model.subclassCastersForSpells}
            spells={model.draft.spells}
            abilities={model.effectiveAbilities}
            proficiencyBonus={model.proficiencyBonus}
            modifiers={model.spellCastModifiers}
            formulaVars={model.formulaVarsBase}
            onModifiersChange={(modifiers) =>
              model.setDraft((prev) => ({ ...prev, modifiers }))
            }
            suggestion={model.spellcastingSync.suggestion}
            knownCaster={model.spellcastingSync.knownCaster}
            coins={model.draft.inventory.coins}
            onCoinsChange={(coins) =>
              model.setDraft((prev) => ({
                ...prev,
                inventory: { ...prev.inventory, coins },
              }))
            }
            inventoryItems={model.draft.inventory.items}
            onInventoryItemsChange={(items) =>
              model.setDraft((prev) => ({
                ...prev,
                inventory: { ...prev.inventory, items },
              }))
            }
            onChangeInventory={({ coins, items }) =>
              model.setDraft((prev) => ({
                ...prev,
                inventory: { ...prev.inventory, coins, items },
              }))
            }
            title={model.isPlayDesk ? 'Магия' : 'Книга заклинаний'}
            onChange={(spells) => model.applySpellsChange(spells)}
            onClose={() => {
              model.setSpellsSettingsOpen(false)
              if (!model.isPlayDesk) model.setMobileSpellSurface('combat')
            }}
            onToast={model.onToast}
          />
        </>
      ) : (
        <SpellsPanel
          edition={model.baseCharacter.rules_edition as RulesEdition}
          className={model.classSummary || model.primaryClass?.name || ''}
          level={model.characterLevel}
          classes={model.draft.classes}
          subclassCasters={model.subclassCastersForSpells}
          spells={model.draft.spells}
          characterId={model.character.id}
          companions={model.draft.companions}
          onCompanionsChange={(update) =>
            model.setDraft((prev) => ({
              ...prev,
              companions:
                typeof update === 'function' ? update(prev.companions) : update,
            }))
          }
          knownForms={model.draft.knownForms}
          onKnownFormsChange={(knownForms) =>
            model.setDraft((prev) => ({ ...prev, knownForms }))
          }
          extraCantripsBySlug={model.primalOrderExtraCantrips}
          moonFormSpells={
            model.rulesEdition === '2024' &&
            model.druidSubclassSlug === DRUID_SUBCLASS_SLUGS_2024.moon &&
            model.druidLevel >= 3
          }
          onCastSpell={(spell) => {
            model.setDeskCastMetamagic?.(null)
            void spellReadyToCast(spell, model.rulesEdition).then((ready) =>
              model.setDeskCastSpell(ready),
            )
          }}
          hostHp={model.draft.hpCurrent}
          hostHpMax={model.draft.hpMax}
          abilities={model.effectiveAbilities}
          proficiencyBonus={model.proficiencyBonus}
          modifiers={model.spellCastModifiers}
          formulaVars={model.formulaVarsBase}
          inventoryItems={model.draft.inventory.items}
          identityToolNames={model.draft.identity.tools}
          inventory={model.draft.inventory}
          concentration={model.draft.play.concentration}
          onChange={(spells) => model.applySpellsChange(spells)}
          featurePicks={model.draft.featurePicks}
          allowedSources={
            model.campaignRulesRaw == null
              ? null
              : normalizeCampaignRules(model.campaignRulesRaw).start.allowed_sources
          }
          resources={model.draft.play.resources}
          playEffects={model.draft.play.effects}
          metamagicIds={model.sorcererMetamagicIds ?? []}
          voiceOfAuthority={model.unlockedFeatures.some(
            (row: { id: string }) => row.id === 'voice_of_authority',
          )}
          enhancedBondActive={isEnhancedBondActive({
            features: model.unlockedFeatures,
            companions: model.draft.companions,
          })}
          ritualBookLabel={ritualLabel}
          onOpenRitualBook={() => setRitualBookOpen(true)}
          onResourcesChange={(resources) =>
            model.setDraft((prev) => ({
              ...prev,
              play: { ...prev.play, resources },
            }))
          }
          masterySpellIds={model.draft.classes
            .filter((row) => /волшебник|wizard/i.test(row.name))
            .flatMap((row) =>
              (model.draft.featurePicks.values[`${row.id}:spell_mastery`] ?? '')
                .split(',')
                .map((id) => id.trim())
                .filter(Boolean),
            )}
          offerPowerSurge={model.draft.play.resources.some((row) =>
            row.id.includes(':power_surge:'),
          )}
          onInventoryChange={(inventory) =>
            model.setDraft((prev) => {
              const bladesinger2024 =
                String(model.rulesEdition || model.baseCharacter?.rules_edition || '') ===
                  '2024' &&
                Object.values(model.subclassSlugByEntryId ?? {}).some(
                  (slug) => String(slug || '').toLowerCase() === 'wizard__bladesinger',
                )
              const items = markBladesingerMeleeFocusItems2024(
                inventory.items,
                bladesinger2024,
              )
              const nextInventory =
                items === inventory.items ? inventory : { ...inventory, items }
              const focusSpells = withSpellFocusFlags(prev.spells, items)
              const isWizard =
                model.spellLearnBudgets?.some(
                (row: { mode: string }) => row.mode === 'spellbook',
              ) === true ||
                model.spellLearnBudget?.mode === 'spellbook' ||
                prev.classes.some((row) => /волшебник|wizard|маг/i.test(row.name))
              const synced = syncWizardSpellbookWithInventory({
                isWizard,
                spells: focusSpells,
                items,
              })
              if (synced.message) queueMicrotask(() => model.onToast(synced.message!))
              return { ...prev, inventory: nextInventory, spells: synced.spells }
            })
          }
          onConcentrationChange={(concentration) => {
            let notice: string | null = null
            model.setDraft((prev) => {
              const result = applyConcentrationChangeToCompanions({
                companions: prev.companions,
                previous: prev.play.concentration,
                next: concentration,
              })
              notice = concentrationEndNotice(result)
              return {
                ...prev,
                companions: result.companions,
                play: { ...prev.play, concentration },
              }
            })
            if (notice) model.onToast(notice)
          }}
          onToast={model.onToast}
        />
      )}

      </div>

      <div className="play-desk__stage-panel" hidden={model.stageHidden('companions')}>
      {/* Companions: CompanionsPanel glance→expand — no compact/full flip. */}
      <CompanionsPanel
        rulesEdition={model.rulesEdition}
        companions={model.draft.companions}
        onChange={(companions) => model.setDraft((prev) => ({ ...prev, companions }))}
        featurePicks={model.draft.featurePicks}
        onFeaturePicksChange={(featurePicks) =>
          model.setDraft((prev) => ({ ...prev, featurePicks }))
        }
        toolNames={mergeToolNames(
          model.draft.identity.tools,
          model.gearEffects.toolProficiencies,
        )}
        proficiencyBonus={model.proficiencyBonus}
        onSteelDefenderDeflect={(row) => {
          const entryId = row.source?.classEntryId
          if (!entryId || typeof model.applyFeatureBuff !== 'function') return
          void model.applyFeatureBuff({
            featureId: 'steel_defender',
            featureNameRu: 'Стальной защитник: отражение атаки',
            classEntryId: entryId,
            classLevel:
              model.draft.classes.find((c) => c.id === entryId)?.level ??
              model.characterLevel,
            slug: 'steel_defender_deflect',
            option: null,
            casterMod: null,
          })
        }}
        focusCompanionId={model.focusCompanionId}
        hostHp={model.draft.hpCurrent}
        onHostHpChange={(hp) =>
          model.setDraft((prev) => ({ ...prev, hpCurrent: hp }))
        }
        moonHealEnabled={model.unlockedFeatures.some(
          (f: { id: string }) => f.id === 'combat_wild_shape',
        )}
        spells={model.draft.spells}
        onSpellsChange={(spells) => model.setDraft((prev) => ({ ...prev, spells }))}
        onToast={model.onToast}
        emptyHint={resolveCompanionsEmptyHint({
          classes: model.draft.classes,
          subclassSlugByEntryId: model.subclassSlugByEntryId,
          rulesEdition: model.rulesEdition,
        })}
        onEmptyAction={() => {
          const hint = resolveCompanionsEmptyHint({
            classes: model.draft.classes,
            subclassSlugByEntryId: model.subclassSlugByEntryId,
            rulesEdition: model.rulesEdition,
          })
          if (hint.kind === 'wizard') {
            const spell =
              model.draft.spells.known.find((row) => isFindFamiliarSpell(row)) ??
              null
            if (spell) {
              model.setDeskCastSpell(spell)
              return
            }
            if (model.pactChainFamiliarReady) {
              model.openPactChainFamiliarCast()
              return
            }
            model.onToast?.('Нет «Поиска фамильяра» в книге')
            return
          }
          if (hint.kind === 'paladin') {
            const spell =
              model.draft.spells.known.find((row) => {
                const slug = resolveSpellNaparnikSlug(row)
                return isFindSteedSpellSlug(slug)
              }) ?? null
            if (spell) {
              model.setDeskCastSpell(spell)
              return
            }
            model.onToast?.('Нет «Поиска скакуна» в книге')
            return
          }
          if (hint.kind === 'druid') {
            const druid = model.draft.classes.find((row) =>
              /друид|druid/i.test(row.name),
            )
            if (model.rulesEdition === '2024' && druid) {
              const feature = model.unlockedFeatures.find(
                (f: { id: string; classEntryId?: string }) =>
                  (f.id === 'wild_companion' || f.id === 'wild-companion') &&
                  (!druid || f.classEntryId === druid.id),
              )
              if (feature) {
                model.setDruidFeatureUse({
                  featureId: feature.id,
                  resourceId: null,
                  classSlug: 'druid',
                  classEntryId: druid.id,
                  name: feature.name_ru || 'Дикий спутник',
                })
                return
              }
              model.onToast?.(
                'Открой «Способности» и нажми «Дикий спутник…»',
              )
              return
            }
            const feature = model.unlockedFeatures.find(
              (f: { id: string; classEntryId?: string }) =>
                (f.id === 'wild_shape' || f.id === 'wild_companion') &&
                (!druid || f.classEntryId === druid.id),
            )
            if (druid && feature) {
              const request: WildShapeForkRequest = {
                feature,
                classSlug: 'druid',
                classEntryId: druid.id,
              }
              model.setWildShapeFork(request)
              return
            }
            model.onToast?.(
              'Открой «Способности» и нажми «Через Дикий облик…»',
            )
            return
          }
        }}
        onResummonSpellCompanion={(row: CompanionEntry) => {
          const feature = (row.source?.feature ?? '').trim().toLowerCase()
          if (feature === 'wild_companion' || feature === 'wild-companion') {
            const druid = model.draft.classes.find((r) =>
              /друид|druid/i.test(r.name),
            )
            if (model.rulesEdition === '2024' && druid) {
              const featureRow = model.unlockedFeatures.find(
                (f: { id: string; classEntryId?: string }) =>
                  (f.id === 'wild_companion' || f.id === 'wild-companion') &&
                  (!druid || f.classEntryId === druid.id),
              )
              if (featureRow) {
                model.setDruidFeatureUse({
                  featureId: featureRow.id,
                  resourceId: null,
                  classSlug: 'druid',
                  classEntryId: druid.id,
                  name: featureRow.name_ru || 'Дикий спутник',
                })
                return
              }
              model.onToast?.(
                'Открой «Способности» → «Дикий спутник…»',
              )
              return
            }
            const featureRow = model.unlockedFeatures.find(
              (f: { id: string; classEntryId?: string }) =>
                (f.id === 'wild_shape' || f.id === 'wild_companion') &&
                (!druid || f.classEntryId === druid.id),
            )
            if (druid && featureRow) {
              model.setWildShapeFork({
                feature: featureRow,
                classSlug: 'druid',
                classEntryId: druid.id,
              })
              return
            }
            model.onToast?.(
              'Открой «Способности» → «Через Дикий облик…»',
            )
            return
          }
          if (row.kind === 'familiar' || feature.includes('familiar')) {
            const spell =
              model.draft.spells.known.find((s) => isFindFamiliarSpell(s)) ??
              null
            if (spell) {
              model.setDeskCastSpell(spell)
              return
            }
            if (model.pactChainFamiliarReady) {
              model.openPactChainFamiliarCast()
              return
            }
            model.onToast?.('Нет «Поиска фамильяра» в книге')
            return
          }
          if (isSteedCompanion(row)) {
            const spell =
              model.draft.spells.known.find((s) => {
                const slug = resolveSpellNaparnikSlug(s)
                return isFindSteedSpellSlug(slug)
              }) ?? null
            if (spell) {
              model.setDeskCastSpell(spell)
              return
            }
            model.onToast?.('Нет «Поиска скакуна» в книге')
            return
          }
          model.onToast?.('Повторный призыв недоступен')
        }}
        attackHost={{
          characterLevel: model.characterLevel,
          proficiencyBonus: model.proficiencyBonus,
          spellMod: abilityModifier(
            model.effectiveAbilities[
              model.draft.spells.casting_ability === 'int' ||
              model.draft.spells.casting_ability === 'wis' ||
              model.draft.spells.casting_ability === 'cha'
                ? model.draft.spells.casting_ability
                : 'wis'
            ],
          ),
        }}
        onFormDamaged={(damage) => {
          if (!model.draft.play.concentration || damage <= 0) return
          model.setConcDamageAsk({
            damage,
            spellName: model.draft.play.concentration.name,
            dc: Math.max(10, Math.floor(damage / 2)),
          })
        }}
        onHostProneFromMountFall={() => {
          const prone = {
            slug: 'prone',
            name: 'Опрокинутый',
            catalog_id: null as string | null,
            level: null as number | null,
          }
          model.setDraft((prev) => {
            const list = prev.play.conditions ?? []
            if (list.some((c: { slug?: string }) => c.slug === 'prone')) {
              return prev
            }
            return {
              ...prev,
              play: { ...prev.play, conditions: [...list, prone] },
            }
          })
          model.onToast?.('Скакун упал: вы опрокинуты')
        }}
        onCastPactChainFamiliar={
          model.pactChainFamiliarReady
            ? () => model.openPactChainFamiliarCast()
            : undefined
        }
      />

      </div>

      <div className="play-desk__stage-panel" hidden={model.stageHidden('texts')}>
      {/* Social: TextBlocksPanel glance→expand — no compact/full flip. */}
      <TextBlocksPanel
        blocks={model.draft.textBlocks}
        onChange={(textBlocks) => model.setDraft((prev) => ({ ...prev, textBlocks }))}
        resources={model.draft.play.resources}
        onResourcesChange={(resources) =>
          model.setDraft((prev) => ({
            ...prev,
            play: { ...prev.play, resources },
          }))
        }
        physique={model.draft.identity.physique}
        onPhysiqueChange={(physique) =>
          model.setDraft((prev) => ({
            ...prev,
            identity: { ...prev.identity, physique },
          }))
        }
        onOpenFeatures={() => {
          model.setDeskMode('features')
          model.setActivePanel('features')
        }}
      />

      </div>

      </div>{/* scene-wrap */}
      {pendingAllyBuff ? (
        <UseAllyAbilityDialog
          open
          characterId={String(model.baseCharacter.id)}
          characterName={
            model.draft.name?.trim() || model.baseCharacter.name || 'Персонаж'
          }
          abilityName={pendingAllyBuff.name}
          targetCount={1}
          onClose={() => setPendingAllyBuff(null)}
          onConfirm={(targetIds) => {
            const targets =
              targetIds.length > 0
                ? targetIds
                : [String(model.baseCharacter.id)]
            void model
              .applyFeatureBuff?.({
                slug: pendingAllyBuff.slug,
                name: pendingAllyBuff.name,
                targets,
                classLevel: pendingAllyBuff.classLevel,
                casterMod: pendingAllyBuff.casterMod,
                option: pendingAllyBuff.option,
                slotLevel: pendingAllyBuff.slotLevel,
                auraAllyDefaultOff: pendingAllyBuff.auraAllyDefaultOff,
              })
              .then((res: { error?: string } | undefined) => {
                if (res?.error) model.onToast(res.error)
                else
                  model.onToast(
                    `${pendingAllyBuff.name}: целей ${targets.length}`,
                  )
              })
            setPendingAllyBuff(null)
          }}
          onToast={model.onToast}
        />
      ) : null}

      <RitualBookCopyDialog
        open={ritualBookOpen}
        input={ritualInput}
        onClose={() => setRitualBookOpen(false)}
        onApply={(next) => {
          model.setDraft((prev) => ({
            ...prev,
            spells: next.spells,
            inventory: next.inventory,
          }))
          if (next.message) model.onToast(next.message)
        }}
      />
    </>
  )
}
