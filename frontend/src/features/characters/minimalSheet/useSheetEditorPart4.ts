/** Состояние и эффекты листа, часть 4. Порядок хуков совпадает с прежним компонентом. */
import type { SheetModel } from './sheetModel'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { formatConditionLabel } from '../../../shared/dnd/conditions'
import {
  hasFrenzyFeature,
  hotConditionLabelsForRage,
  isRagingFromEffects,
} from '../../../shared/dnd/rageEngine'
import { parseFeatureResourceId } from '../../../shared/dnd/featureResources'
import { type SpellSelfFormSlug } from '../spellForms'
import type { WizardFeatureRequest } from '../WizardFeatureUseDialog'
import type { SorcererFeatureRequest } from '../SorcererFeatureUseDialog'
import type { MonkFeatureRequest } from '../Monk2024UseDialog'
import type { WarlockFeatureRequest } from '../Warlock2024UseDialog'
import type { ClericFeatureRequest } from '../Cleric2024UseDialog'
import type { PaladinFeatureRequest } from '../Paladin2024UseDialog'
import type { BardFeatureRequest } from '../Bard2024UseDialog'
import type { DruidFeatureRequest } from '../Druid2024UseDialog'
import type { RangerFeatureRequest } from '../Ranger2024UseDialog'
import type { FighterFeatureRequest } from '../Fighter2024UseDialog'
import type { BarbarianFeatureRequest } from '../Barbarian2024UseDialog'
import type { RogueFeatureRequestUi } from '../Rogue2024UseDialog'
import type { ArtificerFeatureRequest } from '../Artificer2024UseDialog'
import { type FamiliarCastMode } from '../familiarForms'
import { withInitiativeBonus } from '../modifiers'
import { type ToastInput } from '../../../ui'
import {
  appendConsumableSpendLog,
  formatConsumableSpendToast,
  formatConsumableUndoToast,
  markConsumableSpendUndone,
  newConsumableSpendId,
  type ConsumableSpendLogEntry,
  type ConsumableUndoSession,
} from '../consumableSpend'
import { jumpDistances } from '../../../shared/dnd/jumpDistance'
import { useSpellcastingSheetSync } from '../useSpellcastingSheetSync'
import { collectSorcererMetamagicIds } from '../../../shared/dnd/sorcererMetamagicIds'
import {
  is2024Edition,
  overlayLearnBudget2024,
  overlayLearnBudgets2024,
} from '../../../shared/dnd/spellBudgets2024'
import {
  magicianExtraCantrips2024,
  PRIMAL_ORDER_MAGICIAN,
  readPrimalOrder2024,
} from '../../../shared/dnd/druid2024Features'
import { isPactChainActive } from '../pactChainEffects'
import { isWarlockClassName } from '../pactTomeEffects'
import { parseInfusionSlotsResourceId } from '../InfusionsActiveDialog'
import { useLobbyParty } from '../../lobby/useLobbyParty'
import { useLobbyRealtime } from '../../lobby/useLobbyRealtime'
import { potionSelfTiming } from '../../lobby/campaignRules2024'
import { armorGivesStealthDisadvantage, type DeskRollMode } from '../deskRolls'
import {
  appendRollHistory,
  isDeskRollToast,
  MODE_DEFAULT_PANEL,
  defaultDeskSplitForMode,
  modeUsesSpellSplit,
  splitSecondaryPanel,
  type PlayDeskPanelId,
} from '../playDeskUi'
import {
  openDiceJournal,
  registerStrokeOfLuckHandler,
  setStrokeOfLuckAvailable,
  subscribeDiceLogCleared,
} from '../../diceRoller/journalBridge'
import { applyStrokeOfLuckInJournal } from '../../diceRoller/strokeOfLuckJournal'
import { ensureUnifiedJournal } from '../../diceRoller/unifiedJournal'
import { applyStrokeOfLuck, strokeOfLuckKind } from '../../../shared/dnd/strokeOfLuck'
import {
  findFeatureResource,
  spendFeatureUse,
  spendRemaining,
} from '../../../shared/dnd/featureResources'
import {
  resolveClassFeatureSlug,
  type UnlockedFeature,
} from '../../../shared/dnd/classFeatures'
import { resolveSpellLearnBudgets } from '../../../shared/dnd/castProfiles'
import { resolveSpellLearnBudget } from '../../../shared/dnd/casterProgression'
import { equippedArmorPieces } from '../inventory'
import { type CastChoice } from '../CastSpellDialog'
import { isCastableSpellScroll } from '../spellScroll'
import { normalizeClassSlug2024 } from '../../../shared/dnd/edition2024Classes'
import { applyInstantDice, instantDice } from '../gearCharges'
import { type SheetSpell } from '../spells'
import { abilityModifier, formatModifier, type AbilityKey } from '../sheetTypes'
import {
  applyEffectStacking,
  clampHpAfterMaxLoss,
  hpMaxBonusFromSingleEffect,
  parseActiveEffects,
  tempHpGrantFromEffect,
  type ActiveEffect,
} from '../../../shared/dnd/activeEffects'
import { buildPotionBuffEffect } from '../../../shared/dnd/b06PotionBuffs'
import { emptyTurnEconomy } from '../../../shared/dnd/turnEconomy'

export function useSheetEditorPart4(model: SheetModel) {

  const flushAutosave = useCallback(async () => {
    // Master viewing another sheet: API returns can_edit=false — never PATCH.
    if (model.character.can_edit === false) return
    if (model.conflictOpenRef.current) return
    if (model.saveInFlightRef.current) {
      model.pendingResaveRef.current = true
      return
    }
    model.saveInFlightRef.current = true
    try {
      await model.persistDraft({ quiet: true })
    } finally {
      model.saveInFlightRef.current = false
      if (model.pendingResaveRef.current && !model.conflictOpenRef.current) {
        model.pendingResaveRef.current = false
        void flushAutosave()
      }
    }
  }, [model.persistDraft, model.character.can_edit])
  model.flushAutosave = flushAutosave

  useEffect(() => {
    if (model.character.can_edit === false) {
      model.setSaveStatus('saved')
      model.setError(null)
      return
    }
    if (model.skipAutosaveRef.current) {
      model.skipAutosaveRef.current = false
      return
    }
    if (model.conflictOpen) return
    model.setSaveStatus('dirty')
    if (model.autosaveTimerRef.current) window.clearTimeout(model.autosaveTimerRef.current)
    model.autosaveTimerRef.current = window.setTimeout(() => {
      void flushAutosave()
    }, 650)
    return () => {
      if (model.autosaveTimerRef.current) window.clearTimeout(model.autosaveTimerRef.current)
    }
  }, [model.draft, model.conflictOpen, flushAutosave, model.character.can_edit])

  useEffect(() => {
    const onVis = () => {
      if (model.character.can_edit === false) return
      if (document.visibilityState === 'hidden' && model.saveStatusRef.current === 'dirty') {
        void flushAutosave()
      }
    }
    window.addEventListener('visibilitychange', onVis)
    return () => window.removeEventListener('visibilitychange', onVis)
  }, [flushAutosave, model.character.can_edit])

  useEffect(() => {
    return () => {
      if (model.autosaveTimerRef.current) window.clearTimeout(model.autosaveTimerRef.current)
    }
  }, [])


  const [ownershipOpen, setOwnershipOpen] = useState(false)
  model.ownershipOpen = ownershipOpen
  model.setOwnershipOpen = setOwnershipOpen
  const [identityOpen, setIdentityOpen] = useState(false)
  model.identityOpen = identityOpen
  model.setIdentityOpen = setIdentityOpen
  /** B20: jump from «Нужно настроить» → filter in ClassFeaturesPanel. */
  const [featuresFilterRequest, setFeaturesFilterRequest] = useState<
    'needs_setup' | 'needs_choice' | null
  >(null)
  model.featuresFilterRequest = featuresFilterRequest
  model.setFeaturesFilterRequest = setFeaturesFilterRequest
  /** B20: jump to a companion card. */
  const [focusCompanionId, setFocusCompanionId] = useState<string | null>(null)
  model.focusCompanionId = focusCompanionId
  model.setFocusCompanionId = setFocusCompanionId
  const [restOpen, setRestOpen] = useState(false)
  model.restOpen = restOpen
  model.setRestOpen = setRestOpen
  const [restPreferKind, setRestPreferKind] = useState<'short' | 'long' | null>(null)
  model.restPreferKind = restPreferKind
  model.setRestPreferKind = setRestPreferKind

  // S-07: мастер запускает отдых партии → открыть тот же RestDialog на листе.
  const partyForRest = useLobbyParty(model.baseCharacter?.id)
  useLobbyRealtime(partyForRest.lobbyId, (data) => {
    if (data.type !== 'party_rest') return
    const kind = data.kind === 'long' ? 'long' : data.kind === 'short' ? 'short' : null
    if (!kind) return
    const sessionId = model.baseCharacter?.open_session_id
    if (sessionId && data.session_id && String(data.session_id) !== String(sessionId)) {
      return
    }
    setRestPreferKind(kind)
    setRestOpen(true)
    const label =
      kind === 'short'
        ? String(data.short_label || 'Короткий отдых')
        : String(data.long_label || 'Долгий отдых')
    model.onToast?.(`${label}: открой окно и заверши отдых на листе`)
  })
  const [sorcerySpendId, setSorcerySpendId] = useState<string | null>(null)
  model.sorcerySpendId = sorcerySpendId
  model.setSorcerySpendId = setSorcerySpendId
  const [channelDivinitySpendId, setChannelDivinitySpendId] = useState<string | null>(
    null,
  )
  model.channelDivinitySpendId = channelDivinitySpendId
  model.setChannelDivinitySpendId = setChannelDivinitySpendId
  const [kiSpendId, setKiSpendId] = useState<string | null>(null)
  model.kiSpendId = kiSpendId
  model.setKiSpendId = setKiSpendId
  const [magicalGuidanceOffer, setMagicalGuidanceOffer] = useState<{
    label: string
    mod: number
  } | null>(null)
  model.magicalGuidanceOffer = magicalGuidanceOffer
  model.setMagicalGuidanceOffer = setMagicalGuidanceOffer
  const [bardicInspirationSpendOffer, setBardicInspirationSpendOffer] = useState<{
    label: string
    effectId: string
    dieLabelRu: string
    mode: 'after_fail' | 'combat_ac' | 'combat_damage'
  } | null>(null)
  model.bardicInspirationSpendOffer = bardicInspirationSpendOffer
  model.setBardicInspirationSpendOffer = setBardicInspirationSpendOffer
  const [bardicInspirationSpendId, setBardicInspirationSpendId] = useState<
    string | null
  >(null)
  model.bardicInspirationSpendId = bardicInspirationSpendId
  model.setBardicInspirationSpendId = setBardicInspirationSpendId
  const [layOnHandsSpendId, setLayOnHandsSpendId] = useState<string | null>(null)
  model.layOnHandsSpendId = layOnHandsSpendId
  model.setLayOnHandsSpendId = setLayOnHandsSpendId
  const [forgeBlessingSpendId, setForgeBlessingSpendId] = useState<string | null>(null)
  model.forgeBlessingSpendId = forgeBlessingSpendId
  model.setForgeBlessingSpendId = setForgeBlessingSpendId
  const [superioritySpendId, setSuperioritySpendId] = useState<string | null>(null)
  model.superioritySpendId = superioritySpendId
  model.setSuperioritySpendId = setSuperioritySpendId
  const [arcaneRecoverySpendId, setArcaneRecoverySpendId] = useState<string | null>(
    null,
  )
  model.arcaneRecoverySpendId = arcaneRecoverySpendId
  model.setArcaneRecoverySpendId = setArcaneRecoverySpendId
  const [wizardFeatureUse, setWizardFeatureUse] = useState<WizardFeatureRequest | null>(
    null,
  )
  model.wizardFeatureUse = wizardFeatureUse
  model.setWizardFeatureUse = setWizardFeatureUse
  const [sorcererFeatureUse, setSorcererFeatureUse] =
    useState<SorcererFeatureRequest | null>(null)
  model.sorcererFeatureUse = sorcererFeatureUse
  model.setSorcererFeatureUse = setSorcererFeatureUse
  const [monkFeatureUse, setMonkFeatureUse] = useState<MonkFeatureRequest | null>(null)
  model.monkFeatureUse = monkFeatureUse
  model.setMonkFeatureUse = setMonkFeatureUse
  const [warlockFeatureUse, setWarlockFeatureUse] =
    useState<WarlockFeatureRequest | null>(null)
  model.warlockFeatureUse = warlockFeatureUse
  model.setWarlockFeatureUse = setWarlockFeatureUse
  const [clericFeatureUse, setClericFeatureUse] =
    useState<ClericFeatureRequest | null>(null)
  model.clericFeatureUse = clericFeatureUse
  model.setClericFeatureUse = setClericFeatureUse
  const [paladinFeatureUse, setPaladinFeatureUse] =
    useState<PaladinFeatureRequest | null>(null)
  model.paladinFeatureUse = paladinFeatureUse
  model.setPaladinFeatureUse = setPaladinFeatureUse
  const [bardFeatureUse, setBardFeatureUse] = useState<BardFeatureRequest | null>(null)
  model.bardFeatureUse = bardFeatureUse
  model.setBardFeatureUse = setBardFeatureUse
  const [druidFeatureUse, setDruidFeatureUse] = useState<DruidFeatureRequest | null>(null)
  model.druidFeatureUse = druidFeatureUse
  model.setDruidFeatureUse = setDruidFeatureUse
  const [rangerFeatureUse, setRangerFeatureUse] =
    useState<RangerFeatureRequest | null>(null)
  model.rangerFeatureUse = rangerFeatureUse
  model.setRangerFeatureUse = setRangerFeatureUse
  const [fighterFeatureUse, setFighterFeatureUse] =
    useState<FighterFeatureRequest | null>(null)
  model.fighterFeatureUse = fighterFeatureUse
  model.setFighterFeatureUse = setFighterFeatureUse
  const [barbarianFeatureUse, setBarbarianFeatureUse] =
    useState<BarbarianFeatureRequest | null>(null)
  model.barbarianFeatureUse = barbarianFeatureUse
  model.setBarbarianFeatureUse = setBarbarianFeatureUse
  const [rogueFeatureUse, setRogueFeatureUse] =
    useState<RogueFeatureRequestUi | null>(null)
  model.rogueFeatureUse = rogueFeatureUse
  model.setRogueFeatureUse = setRogueFeatureUse
  const [artificerFeatureUse, setArtificerFeatureUse] =
    useState<ArtificerFeatureRequest | null>(null)
  model.artificerFeatureUse = artificerFeatureUse
  model.setArtificerFeatureUse = setArtificerFeatureUse
  const [infusionsSpendId, setInfusionsSpendId] = useState<string | null>(null)
  model.infusionsSpendId = infusionsSpendId
  model.setInfusionsSpendId = setInfusionsSpendId
  const [arcanumSpendId, setArcanumSpendId] = useState<string | null>(null)
  model.arcanumSpendId = arcanumSpendId
  model.setArcanumSpendId = setArcanumSpendId
  const [invocationsOpen, setInvocationsOpen] = useState<{
    classEntryId: string
  } | null>(null)
  model.invocationsOpen = invocationsOpen
  model.setInvocationsOpen = setInvocationsOpen
  const [psionicSpendId, setPsionicSpendId] = useState<string | null>(null)
  model.psionicSpendId = psionicSpendId
  model.setPsionicSpendId = setPsionicSpendId
  const [soulTrinketsSpendId, setSoulTrinketsSpendId] = useState<string | null>(
    null,
  )
  model.soulTrinketsSpendId = soulTrinketsSpendId
  model.setSoulTrinketsSpendId = setSoulTrinketsSpendId
  const [rangerFavoredOpen, setRangerFavoredOpen] = useState<{
    classEntryId: string
  } | null>(null)
  model.rangerFavoredOpen = rangerFavoredOpen
  model.setRangerFavoredOpen = setRangerFavoredOpen
  const [concDamageAsk, setConcDamageAsk] = useState<{
    damage: number
    spellName: string
    dc: number
  } | null>(null)
  model.concDamageAsk = concDamageAsk
  model.setConcDamageAsk = setConcDamageAsk
  const [hotConditionsOpen, setHotConditionsOpen] = useState(false)
  model.hotConditionsOpen = hotConditionsOpen
  model.setHotConditionsOpen = setHotConditionsOpen
  const [acBreakdownOpen, setAcBreakdownOpen] = useState(false)
  model.acBreakdownOpen = acBreakdownOpen
  model.setAcBreakdownOpen = setAcBreakdownOpen
  const [tempHpReplaceAsk, setTempHpReplaceAsk] = useState<{
    current: number
    incoming: number
    resolve: (choice: 'keep' | 'replace') => void
  } | null>(null)
  model.tempHpReplaceAsk = tempHpReplaceAsk
  model.setTempHpReplaceAsk = setTempHpReplaceAsk
  model.askTempHpReplace = (input: { current: number; incoming: number }) =>
    new Promise<'keep' | 'replace'>((resolve) => {
      setTempHpReplaceAsk({
        current: input.current,
        incoming: input.incoming,
        resolve: (choice) => {
          setTempHpReplaceAsk(null)
          resolve(choice)
        },
      })
    })
  model.applyEffectsChange = (nextEffects: ActiveEffect[]) => {
    const hadRage = isRagingFromEffects(model.draft.play.effects)
    const hasRage = isRagingFromEffects(nextEffects)
    model.setDraft((prev) => {
      const prevRows = parseActiveEffects(prev.play.effects)
      const nextIds = new Set(nextEffects.map((row) => row.id))
      const removed = prevRows.filter((row) => !nextIds.has(row.id))
      let hpMax = prev.hpMax ?? 1
      let hpCurrent = prev.hpCurrent ?? 0
      let hpTemp = prev.play.hpTemp
      const rageRemoved = removed.some((row) => row.slug === 'rage')
      let turnEconomy = prev.play.turnEconomy ?? emptyTurnEconomy()
      if (rageRemoved) {
        turnEconomy = { ...turnEconomy, bonus: false }
      }
      for (const row of removed) {
        const lost = hpMaxBonusFromSingleEffect({ ...row, inactive: false })
        if (lost > 0) {
          const clamped = clampHpAfterMaxLoss({
            hpCurrent: hpCurrent ?? 0,
            hpMaxBefore: hpMax ?? 1,
            lostMax: lost,
          })
          hpMax = clamped.hpMax
          hpCurrent = clamped.hpCurrent
        }
        const clearsTemp = (row.mods ?? []).some(
          (mod) =>
            mod.target === 'temp_hp' &&
            (mod.condition === 'clear_on_end' || row.slug === 'tensers_transformation'),
        )
        if (clearsTemp) hpTemp = 0
      }
      let resources = prev.play.resources
      if (hadRage && !hasRage) {
        resources = resources.map((row) => {
          const parsed = parseFeatureResourceId(row.id)
          if (parsed?.poolId !== 'rage') return row
          return { ...row, activeLabel: undefined }
        })
      }
      return {
        ...prev,
        hpMax,
        hpCurrent,
        play: { ...prev.play, effects: nextEffects, hpTemp, turnEconomy, resources },
      }
    })
    if (hadRage && !hasRage) {
      const teApi = model.turnEconomyApi as
        | {
            patchTurnEconomy: (
              fn: (te: { bonus: boolean }) => { bonus: boolean },
            ) => void
          }
        | undefined
      teApi?.patchTurnEconomy((te) => ({ ...te, bonus: false }))
      if (hasFrenzyFeature(model.unlockedFeatures)) {
        model.onToast(
          'Ярость снята: если был безумие — отметь 1 уровень истощения после ярости',
        )
      } else {
        model.onToast('Ярость снята')
      }
    }
  }
  model.applyHeroismTurnStart = () => {
    const effects = model.draft.play.effects ?? []
    const heroism = effects.find(
      (row: { slug?: string | null; inactive?: boolean }) =>
        row.slug === 'heroism' && !row.inactive,
    )
    if (!heroism) {
      model.onToast('Нет эффекта «Героизм»')
      return
    }
    const mod =
      heroism.mods?.find((m: { target?: string }) => m.target === 'temp_hp')?.value ?? 0
    if (typeof mod !== 'number' || mod <= 0) return
    const current = model.draft.play.hpTemp || 0
    if (current > 0 && current !== mod) {
      void model.askTempHpReplace({ current, incoming: mod }).then((choice: 'keep' | 'replace') => {
        if (choice === 'replace') {
          model.setDraft((prev: typeof model.draft) => ({
            ...prev,
            play: { ...prev.play, hpTemp: mod },
          }))
        }
      })
    } else {
      model.setDraft((prev: typeof model.draft) => ({
        ...prev,
        play: { ...prev.play, hpTemp: Math.max(current, mod) },
      }))
    }
  }
  const [abilityBreakdownKey, setAbilityBreakdownKey] = useState<AbilityKey | null>(
    null,
  )
  model.abilityBreakdownKey = abilityBreakdownKey
  model.setAbilityBreakdownKey = setAbilityBreakdownKey
  const [initiativeBreakdownOpen, setInitiativeBreakdownOpen] = useState(false)
  model.initiativeBreakdownOpen = initiativeBreakdownOpen
  model.setInitiativeBreakdownOpen = setInitiativeBreakdownOpen
  const [speedBreakdownOpen, setSpeedBreakdownOpen] = useState(false)
  model.speedBreakdownOpen = speedBreakdownOpen
  model.setSpeedBreakdownOpen = setSpeedBreakdownOpen
  /** Compact play-desk cast (dialog), not the full spells editor. */
  const [deskCastSpell, setDeskCastSpell] = useState<SheetSpell | null>(null)
  model.deskCastSpell = deskCastSpell
  model.setDeskCastSpell = setDeskCastSpell
  /** MAG-01: metamagic pre-picked on the combat spell row. */
  const [deskCastMetamagic, setDeskCastMetamagic] = useState<string | null>(null)
  model.deskCastMetamagic = deskCastMetamagic
  model.setDeskCastMetamagic = setDeskCastMetamagic
  const [pendingSpellSelfForm, setPendingSpellSelfForm] = useState<{
    spell: SheetSpell
    slug: SpellSelfFormSlug
  } | null>(null)
  model.pendingSpellSelfForm = pendingSpellSelfForm
  model.setPendingSpellSelfForm = setPendingSpellSelfForm
  const [pendingFamiliar, setPendingFamiliar] = useState<{
    spell: SheetSpell | null
    mode: FamiliarCastMode
    slotLevel: number
  } | null>(null)
  model.pendingFamiliar = pendingFamiliar
  model.setPendingFamiliar = setPendingFamiliar
  const [pendingCreaturePick, setPendingCreaturePick] = useState<{
    spell: SheetSpell
    slotLevel: number
    kind: import('../CompanionCreaturePickDialog').CompanionCreaturePickKind
  } | null>(null)
  model.pendingCreaturePick = pendingCreaturePick
  model.setPendingCreaturePick = setPendingCreaturePick
  const [deskCastScrollId, setDeskCastScrollId] = useState<string | null>(null)
  model.deskCastScrollId = deskCastScrollId
  const [deskScrollLock, setDeskScrollLock] = useState<{
    itemId: string
    saveDc: number
    attackBonus: number
  } | null>(null)
  model.deskScrollLock = deskScrollLock
  model.setDeskScrollLock = setDeskScrollLock
  model.setDeskCastScrollId = setDeskCastScrollId
  const [consumableSpendPadId, setConsumableSpendPadId] = useState<string | null>(null)
  model.consumableSpendPadId = consumableSpendPadId
  model.setConsumableSpendPadId = setConsumableSpendPadId
  const [consumableSpendLog, setConsumableSpendLog] = useState<ConsumableSpendLogEntry[]>(
    [],
  )
  model.consumableSpendLog = consumableSpendLog
  model.setConsumableSpendLog = setConsumableSpendLog
  const consumableUndoRef = useRef<ConsumableUndoSession | null>(null)
  model.consumableUndoRef = consumableUndoRef
  const [deskCastScrollPending, setDeskCastScrollPending] = useState<{
    itemId: string
    name: string
    concentration: boolean
  } | null>(null)
  model.deskCastScrollPending = deskCastScrollPending
  model.setDeskCastScrollPending = setDeskCastScrollPending
  /** Play-desk spells setup (replaces force-full SpellsPanel). */
  const [spellsSettingsOpen, setSpellsSettingsOpen] = useState(false)
  model.spellsSettingsOpen = spellsSettingsOpen
  model.setSpellsSettingsOpen = setSpellsSettingsOpen
  /** Mobile M1.1: Бой (ready list) | Книга (settings / grimoire sheet). */
  const [mobileSpellSurface, setMobileSpellSurface] = useState<'combat' | 'book'>(
    'combat',
  )
  model.mobileSpellSurface = mobileSpellSurface
  model.setMobileSpellSurface = setMobileSpellSurface
  /** Play-desk attacks setup (replaces force-full AttacksPanel). */
  const [attacksSettingsOpen, setAttacksSettingsOpen] = useState(false)
  model.attacksSettingsOpen = attacksSettingsOpen
  model.setAttacksSettingsOpen = setAttacksSettingsOpen
  /** Explore summary → attunement pad (not stage jump). */
  const [attunementDialogOpen, setAttunementDialogOpen] = useState(false)
  model.attunementDialogOpen = attunementDialogOpen
  model.setAttunementDialogOpen = setAttunementDialogOpen
  /** Shared header CoinPad — also opened from inventory readout. */
  const [coinPadOpen, setCoinPadOpen] = useState(false)
  model.coinPadOpen = coinPadOpen
  model.setCoinPadOpen = setCoinPadOpen
  const [mobileAbilitiesOpen, setMobileAbilitiesOpen] = useState(false)
  model.mobileAbilitiesOpen = mobileAbilitiesOpen
  model.setMobileAbilitiesOpen = setMobileAbilitiesOpen
  const [deskCastPending, setDeskCastPending] = useState<{
    spell: SheetSpell
    choice: CastChoice
  } | null>(null)
  model.deskCastPending = deskCastPending
  model.setDeskCastPending = setDeskCastPending
  const [activePanel, setActivePanel] = useState<PlayDeskPanelId>(
    () => MODE_DEFAULT_PANEL[model.draft.sheetUi.deskMode],
  )
  model.activePanel = activePanel
  model.setActivePanel = setActivePanel
  /** When set, show full editor panel instead of combat compact strip. */
  const [forceFullPanel, setForceFullPanel] = useState<PlayDeskPanelId | null>(null)
  model.forceFullPanel = forceFullPanel
  model.setForceFullPanel = setForceFullPanel
  const [deskRollMode, setDeskRollMode] = useState<DeskRollMode>('normal')
  model.deskRollMode = deskRollMode
  model.setDeskRollMode = setDeskRollMode
  /** B-07 Lucky: arm extra d20 on next attack/check/save. */
  const [luckyRollArmed, setLuckyRollArmed] = useState(false)
  model.luckyRollArmed = luckyRollArmed
  model.setLuckyRollArmed = setLuckyRollArmed
  /** O-09: Inspiration (PHB) — advantage on next attack/check/save (not death save). */
  const [inspirationRollArmed, setInspirationRollArmed] = useState(false)
  model.inspirationRollArmed = inspirationRollArmed
  model.setInspirationRollArmed = setInspirationRollArmed
  model.spendInspirationForRoll = function spendInspirationForRoll() {
    if (!model.draft.inspiration) {
      model.onToast?.('Нет вдохновения')
      return false
    }
    model.setDraft((prev) => ({ ...prev, inspiration: false }))
    setInspirationRollArmed(false)
    return true
  }
  /** P24-02: Heroic Inspiration — post-roll reroll chip (any die). */
  const [heroicRerollPending, setHeroicRerollPending] = useState<{
    label: string
    sides: number
  } | null>(null)
  model.heroicRerollPending = heroicRerollPending
  model.setHeroicRerollPending = setHeroicRerollPending
  model.offerHeroicRerollAfter = function offerHeroicRerollAfter(
    label: string,
    sides = 20,
  ) {
    const edition = model.baseCharacter?.rules_edition ?? model.rulesEdition
    if (String(edition ?? '') !== '2024') return
    if (!model.draft.inspiration) return
    setHeroicRerollPending({ label, sides: Math.max(2, Math.floor(sides || 20)) })
  }
  const [heroicTransferOpen, setHeroicTransferOpen] = useState(false)
  const [heroicTransferAllyId, setHeroicTransferAllyId] = useState('')
  const [heroicTransferAllies, setHeroicTransferAllies] = useState<
    Array<{ id: string; name: string }>
  >([])
  model.heroicTransferOpen = heroicTransferOpen
  model.setHeroicTransferOpen = setHeroicTransferOpen
  model.heroicTransferAllyId = heroicTransferAllyId
  model.setHeroicTransferAllyId = setHeroicTransferAllyId
  model.heroicTransferAllies = heroicTransferAllies
  model.openHeroicTransfer = function openHeroicTransfer(
    allies: Array<{ id: string; name: string }>,
  ) {
    setHeroicTransferAllies(allies)
    setHeroicTransferAllyId(allies[0]?.id ?? '')
    setHeroicTransferOpen(true)
  }
  /** Desk seats without heroic inspiration (filled by TurnEconomyDeskHost). */
  model.deskHeroicAllies = model.deskHeroicAllies ?? []
  /**
   * P24-M04: grant heroic inspiration. Book limit 1 — second grant opens
   * transfer to a desk ally without inspiration.
   */
  model.tryGrantHeroicInspiration = function tryGrantHeroicInspiration() {
    const edition = model.baseCharacter?.rules_edition ?? model.rulesEdition
    if (String(edition ?? '') !== '2024') {
      model.setDraft((prev) => ({
        ...prev,
        inspiration: !prev.inspiration,
      }))
      return
    }
    if (!model.draft.inspiration) {
      model.setDraft((prev) => ({
        ...prev,
        inspiration: true,
      }))
      return
    }
    const allies = (
      (model.deskHeroicAllies as Array<{ id: string; name: string }> | undefined) ??
      []
    ).filter((a) => a.id && a.name)
    if (allies.length === 0) {
      model.onToast?.(
        'Уже есть героическое вдохновение — отдайте союзнику за столом или потратьте на переброс',
      )
      return
    }
    model.openHeroicTransfer?.(allies)
  }
  model.spendHeroicInspirationReroll = function spendHeroicInspirationReroll() {
    if (!model.draft.inspiration) {
      model.onToast?.('Нет героического вдохновения')
      setHeroicRerollPending(null)
      return false
    }
    model.setDraft((prev) => ({ ...prev, inspiration: false }))
    setHeroicRerollPending(null)
    return true
  }
  model.transferHeroicInspirationToAlly = function transferHeroicInspirationToAlly(
    allyId: string,
  ) {
    if (!model.draft.inspiration) {
      model.onToast?.('Нет героического вдохновения для передачи')
      return false
    }
    if (!allyId) {
      model.onToast?.('Выберите союзника без вдохновения')
      return false
    }
    model.setDraft((prev) => ({ ...prev, inspiration: false }))
    const allyName =
      (model.heroicTransferAllies || []).find((a: { id: string }) => a.id === allyId)
        ?.name || allyId
    model.onToast?.(`Героическое вдохновение передано союзнику (${allyName})`)
    return true
  }
  const [luckyPickPending, setLuckyPickPending] = useState<{
    allDice: number[]
    text: string
    hitRoll: import('../deskRolls').CheckRoll
  } | null>(null)
  model.luckyPickPending = luckyPickPending
  model.setLuckyPickPending = setLuckyPickPending
  /** B-08: Halfling Lucky — nat 1 offer to reroll. */
  const [halflingLuckyPending, setHalflingLuckyPending] = useState<{
    text: string
    hitRoll: import('../deskRolls').CheckRoll
  } | null>(null)
  model.halflingLuckyPending = halflingLuckyPending
  model.setHalflingLuckyPending = setHalflingLuckyPending
  /** B-08: Relentless Endurance when HP would hit 0. */
  const [relentlessEndurancePending, setRelentlessEndurancePending] = useState<true | null>(
    null,
  )
  model.relentlessEndurancePending = relentlessEndurancePending
  model.setRelentlessEndurancePending = setRelentlessEndurancePending
  /** P24-M02B-sorcerer: Strength of the Grave (Shadow 2024) when HP hits 0. */
  const [strengthOfTheGravePending, setStrengthOfTheGravePending] = useState<{
    damage: number
  } | null>(null)
  model.strengthOfTheGravePending = strengthOfTheGravePending
  model.setStrengthOfTheGravePending = setStrengthOfTheGravePending
  model.spendLuckyPoint = function spendLuckyPoint() {
    const resources = model.draft.play.resources ?? []
    const pool = resources.find(
      (row: { id?: string; used?: number; max?: number }) =>
        typeof row.id === 'string' &&
        row.id.includes(':lucky') &&
        row.id.startsWith('feat-grant:') &&
        Math.max(0, (row.max ?? 0) - (row.used ?? 0)) > 0,
    )
    if (!pool?.id) {
      model.onToast?.('Нет очков «Удача»')
      return false
    }
    model.setDraft((prev) => ({
      ...prev,
      play: {
        ...prev.play,
        resources: (prev.play.resources ?? []).map((row) =>
          row.id === pool.id
            ? { ...row, used: Math.min(row.max, row.used + 1) }
            : row,
        ),
      },
    }))
    return true
  }
  model.luckyPointsRemaining = function luckyPointsRemaining() {
    const resources = model.draft.play.resources ?? []
    return resources
      .filter(
        (row: { id?: string }) =>
          typeof row.id === 'string' &&
          row.id.startsWith('feat-grant:') &&
          row.id.includes(':lucky'),
      )
      .reduce(
        (sum: number, row: { used?: number; max?: number }) =>
          sum + Math.max(0, (row.max ?? 0) - (row.used ?? 0)),
        0,
      )
  }
  // Legacy dialog removed — «броски» / setRollHistoryOpen → единый журнал панели.
  model.rollHistoryOpen = false
  model.setRollHistoryOpen = (open: boolean) => {
    if (open) openDiceJournal(model.character.id)
  }
  const playDeskMq = model.isV2Sheet ? '(min-width: 768px)' : '(min-width: 960px)'
  const [isPlayDesk, setIsPlayDesk] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(playDeskMq).matches,
  )
  model.isPlayDesk = isPlayDesk
  model.setIsPlayDesk = setIsPlayDesk

  useEffect(() => {
    // One-time merge of sheet toast history into the panel journal (no draft rewrite).
    ensureUnifiedJournal(model.character.id, model.draft.sheetUi.rollHistory)
  }, [model.character.id])

  useEffect(() => {
    return subscribeDiceLogCleared((characterId) => {
      if (characterId !== model.character.id) return
      model.setDraft((prev) => ({
        ...prev,
        sheetUi: {
          ...prev.sheetUi,
          rollHistory: [],
        },
      }))
    })
  }, [model.character.id])

  useEffect(() => {
    const characterId = model.character.id
    const feature = ((model.unlockedFeatures ?? []) as UnlockedFeature[]).find(
      (item) => item.id === 'stroke_of_luck',
    )
    let available = false
    if (feature?.resource?.pool_id) {
      const classSlug =
        resolveClassFeatureSlug(feature.className ?? 'плут') ?? 'rogue'
      const pool = findFeatureResource(
        model.draft.play.resources,
        classSlug,
        feature.resource.pool_id,
        feature.classEntryId,
      )
      available = spendRemaining(pool) >= 1
    }
    setStrokeOfLuckAvailable(characterId, available)

    registerStrokeOfLuckHandler((req) => {
      if (req.characterId !== characterId) {
        return { ok: false, message: 'Удача недоступна' }
      }
      if (!feature) {
        const message = 'Удача доступна плуту 20-го уровня'
        model.onToast?.(message)
        return { ok: false, message }
      }
      const kind = strokeOfLuckKind(req.text)
      const nextText = applyStrokeOfLuck(req.text)
      if (!kind || !nextText) {
        const message = 'Этот бросок уже нельзя заменить Удачей'
        model.onToast?.(message)
        return { ok: false, message }
      }
      const classSlug =
        resolveClassFeatureSlug(feature.className ?? 'плут') ?? 'rogue'
      const spent = spendFeatureUse({
        resources: model.draft.play.resources,
        feature,
        classSlug,
      })
      if (!spent.ok) {
        model.onToast?.(spent.message)
        return { ok: false, message: spent.message }
      }
      const applied = applyStrokeOfLuckInJournal(req.characterId, req.entryId)
      if (!applied.ok) {
        model.onToast?.(applied.message)
        return { ok: false, message: applied.message }
      }
      model.setDraft((prev) => ({
        ...prev,
        play: { ...prev.play, resources: spent.resources },
        sheetUi: {
          ...prev.sheetUi,
          rollHistory: prev.sheetUi.rollHistory.map((item) =>
            item.text === req.text ? { ...item, text: nextText } : item,
          ),
        },
      }))
      // Hide «Удача» until short/long rest restores the pool.
      setStrokeOfLuckAvailable(characterId, false)
      model.onToast?.(
        kind === 'attack'
          ? 'Удача: промах становится попаданием'
          : 'Удача: d20 проверки считается как 20',
      )
      // Journal bridge accepts check|attack only (main DICE-02); tip kind may include save.
      if (kind !== 'check' && kind !== 'attack') {
        return { ok: false, message: 'Удача для этого броска недоступна в журнале' }
      }
      return { ok: true, nextText, kind }
    })
    return () => {
      registerStrokeOfLuckHandler(null)
      setStrokeOfLuckAvailable(characterId, false)
    }
  }, [model.character.id, model.unlockedFeatures, model.draft.play.resources])

  const emitToast = useCallback(
    (message: ToastInput) => {
      model.onToast(message)
      const text = typeof message === 'string' ? message : message.message
      if (!isDeskRollToast(text)) return
      model.setDraft((prev) => ({
        ...prev,
        sheetUi: {
          ...prev.sheetUi,
          rollHistory: appendRollHistory(prev.sheetUi.rollHistory, { text }),
        },
      }))
    },
    [model.onToast],
  )
  model.emitToast = emitToast

  const undoConsumableSpend = useCallback(
    (session: ConsumableUndoSession) => {
      if (consumableUndoRef.current?.token === session.token) {
        consumableUndoRef.current = null
      }
      model.setDraft((prev) => {
        let effects = prev.play.effects
        let hpMax = prev.hpMax
        let hpCurrent =
          session.hpBefore !== undefined ? session.hpBefore : prev.hpCurrent
        if (session.effectId) {
          const prevRows = parseActiveEffects(prev.play.effects)
          const removed = prevRows.find((row) => row.id === session.effectId)
          effects = prevRows.filter((row) => row.id !== session.effectId)
          if (removed) {
            const lost = hpMaxBonusFromSingleEffect({ ...removed, inactive: false })
            if (lost > 0 && hpMax != null) {
              const clamped = clampHpAfterMaxLoss({
                hpCurrent: hpCurrent ?? 0,
                hpMaxBefore: hpMax,
                lostMax: lost,
              })
              hpMax = clamped.hpMax
              hpCurrent = clamped.hpCurrent
            }
          }
        }
        return {
          ...prev,
          ...(session.hpBefore !== undefined || session.effectId
            ? { hpCurrent }
            : {}),
          ...(session.effectId ? { hpMax } : {}),
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((row) =>
              row.id === session.itemId
                ? { ...row, qty: (row.qty ?? 0) + session.amount }
                : row,
            ),
          },
          play: { ...prev.play, effects },
        }
      })
      setConsumableSpendLog((prev) => markConsumableSpendUndone(prev, session.logId))
      model.onToast(formatConsumableUndoToast(session.name, session.amount))
    },
    [model.onToast],
  )
  model.undoConsumableSpend = undoConsumableSpend

  const spendConsumableFromDesk = useCallback(
    (itemId: string, amount = 1) => {
      const item = model.draft.inventory.items.find((row) => row.id === itemId)
      if (!item || (item.qty ?? 0) <= 0) return
      if (isCastableSpellScroll(item)) {
        setDeskCastScrollId(itemId)
        return
      }
      const spendAmount = Math.max(1, Math.min(amount, item.qty ?? 0))
      const nextQty = Math.max(0, (item.qty ?? 0) - spendAmount)
      const heal = instantDice(item.effects, 'heal')
      const harm = heal ? null : instantDice(item.effects, 'harm')
      const dice = heal ?? harm
      // L-08 / O-01: gate turn economy before spending the consumable.
      let economyNote = ''
      const homebrew = (model.campaignRulesRaw as { homebrew?: { potion_bonus_self?: boolean } } | null)
        ?.homebrew
      const teApi = model.turnEconomyApi as
        | {
            canFeature: (t: 'action' | 'bonus' | 'reaction') => { ok: boolean; reason?: string }
            spendFeature: (t: 'action' | 'bonus' | 'reaction') => void
          }
        | undefined
      let potionTiming: 'action' | 'bonus' | null = null
      if (heal) {
        potionTiming = potionSelfTiming({
          edition: model.baseCharacter?.rules_edition ?? model.rulesEdition,
          potion_bonus_self: Boolean(homebrew?.potion_bonus_self),
        })
        if (teApi) {
          const gate = teApi.canFeature(potionTiming)
          if (!gate.ok) {
            model.onToast(
              potionTiming === 'bonus'
                ? 'Бонусное действие уже потрачено — зелье себе сейчас нельзя'
                : gate.reason || 'Действие уже потрачено — зелье сейчас нельзя',
            )
            return
          }
        }
        economyNote =
          potionTiming === 'bonus' ? ' · бонусное действие (себе)' : ' · действие'
      }
      let hpBefore: number | null | undefined
      let hpAfter: number | null = null
      let hpMaxAfter: number | null = null
      const diceLines: string[] = []
      if (dice) {
        if (heal && model.draft.hpMax == null) {
          model.onToast('Задай максимум хитов — зелье не выпито')
          return
        }
        hpBefore = model.draft.hpCurrent
        let hp = model.draft.hpCurrent
        for (let i = 0; i < spendAmount; i += 1) {
          const rolled = applyInstantDice({
            hp,
            max: model.draft.hpMax,
            dice: dice.dice,
            kind: heal ? 'heal' : 'harm',
          })
          if (!rolled) break
          hp = rolled.hp
          diceLines.push(rolled.line)
        }
        hpAfter = hp
      }

      // B-06: duration potions apply ActiveEffect (kind: item) after qty spend.
      const potionFx =
        spendAmount >= 1
          ? buildPotionBuffEffect({
              catalogId: item.catalog_id,
              name: item.name,
              sourceCharacterId: model.baseCharacter?.id ?? null,
              sourceName: model.draft.name,
              hpMax: model.draft.hpMax,
            })
          : null
      if (potionFx?.slug === 'potion_of_giant_size') {
        const maxBonus = hpMaxBonusFromSingleEffect(potionFx)
        if (maxBonus > 0) {
          const prevMax = model.draft.hpMax ?? 0
          const prevHp = hpAfter ?? model.draft.hpCurrent ?? 0
          hpMaxAfter = prevMax + maxBonus
          hpAfter = Math.min(hpMaxAfter, (prevHp || 0) + maxBonus)
          if (hpBefore === undefined) hpBefore = model.draft.hpCurrent
        }
      }

      const logId = newConsumableSpendId()
      const token = Date.now()
      const session: ConsumableUndoSession = {
        token,
        itemId,
        name: item.name,
        amount: spendAmount,
        logId,
        ...(hpBefore !== undefined ? { hpBefore } : {}),
        ...(potionFx ? { effectId: potionFx.id } : {}),
      }
      consumableUndoRef.current = session
      if (potionTiming && teApi) {
        teApi.spendFeature(potionTiming)
      }
      model.setDraft((prev) => {
        let effects = prev.play.effects
        if (potionFx) {
          effects = applyEffectStacking([
            ...parseActiveEffects(prev.play.effects),
            potionFx,
          ])
        }
        return {
          ...prev,
          ...(hpAfter != null ? { hpCurrent: hpAfter } : {}),
          ...(hpMaxAfter != null ? { hpMax: hpMaxAfter } : {}),
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((row) =>
              row.id === itemId
                ? { ...row, qty: Math.max(0, (row.qty ?? 0) - spendAmount) }
                : row,
            ),
          },
          play: { ...prev.play, effects },
        }
      })

      if (potionFx) {
        const tempGrant = tempHpGrantFromEffect(potionFx)
        if (tempGrant != null && tempGrant > 0 && model.askTempHpReplace) {
          const current = model.draft.play.hpTemp || 0
          void model.askTempHpReplace({ current, incoming: tempGrant }).then(
            (choice: 'keep' | 'replace') => {
              if (choice === 'replace' || current <= 0) {
                model.setDraft((prev) => ({
                  ...prev,
                  play: { ...prev.play, hpTemp: tempGrant },
                }))
              }
            },
          )
        }
      }

      setConsumableSpendLog((prev) =>
        appendConsumableSpendLog(prev, {
          id: logId,
          itemId,
          name: item.name,
          amount: spendAmount,
          atMs: token,
        }),
      )
      const drinkNote = diceLines.length
        ? ` · ${diceLines.join(' · ')}${harm?.note ? ` · ${harm.note}` : ''}`
        : potionFx
          ? ` · эффект: ${potionFx.name}`
          : ''
      model.onToast({
        message: `${formatConsumableSpendToast(item.name, spendAmount, nextQty)}${drinkNote}${economyNote}`,
        durationMs: 8000,
        actionLabel: 'Отменить',
        onAction: () => {
          if (consumableUndoRef.current?.token !== token) return
          undoConsumableSpend(session)
        },
      })
    },
    [
      model.draft.inventory.items,
      model.draft.hpMax,
      model.draft.hpCurrent,
      model.draft.name,
      model.draft.play.hpTemp,
      model.baseCharacter?.id,
      model.campaignRulesRaw,
      model.turnEconomyApi,
      model.onToast,
      model.askTempHpReplace,
      undoConsumableSpend,
    ],
  )
  model.spendConsumableFromDesk = spendConsumableFromDesk

  const undoConsumableSpendFromLog = useCallback(
    (logId: string) => {
      const entry = consumableSpendLog.find((row) => row.id === logId)
      if (!entry || entry.undone) return
      const session: ConsumableUndoSession = {
        token: entry.atMs,
        itemId: entry.itemId,
        name: entry.name,
        amount: entry.amount,
        logId: entry.id,
      }
      undoConsumableSpend(session)
    },
    [consumableSpendLog, undoConsumableSpend],
  )
  model.undoConsumableSpendFromLog = undoConsumableSpendFromLog

  useEffect(() => {
    const mq = window.matchMedia(model.isV2Sheet ? '(min-width: 768px)' : '(min-width: 960px)')
    const onChange = () => setIsPlayDesk(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [model.isV2Sheet])

  /**
   * Default desk_split is ON for every sheet. Once per character: collapse when
   * there is no magic; if race/feat grants hydrate later, reopen once.
   * Does not fight a later manual «Показать магию» on a non-caster.
   */
  const magicSplitSeededRef = useRef<string | null>(null)
  model.magicSplitSeededRef = magicSplitSeededRef
  const reopenSplitWhenMagicArrivesRef = useRef(false)
  model.reopenSplitWhenMagicArrivesRef = reopenSplitWhenMagicArrivesRef
  const featMagicSplitSeededRef = useRef<string | null>(null)
  model.featMagicSplitSeededRef = featMagicSplitSeededRef
  useEffect(() => {
    const id = model.character.id
    if (magicSplitSeededRef.current !== id) {
      magicSplitSeededRef.current = id
      if (!model.hasMagicSources) {
        reopenSplitWhenMagicArrivesRef.current = true
        if (model.draft.sheetUi.deskSplit) model.patchSheetUi({ deskSplit: false })
        // U05: phone combat tab «Заклинания» only when magic sources exist.
        if (model.activePanel === 'spells') model.setActivePanel('attacks')
      } else {
        reopenSplitWhenMagicArrivesRef.current = false
      }
      return
    }
    if (!model.hasMagicSources && model.activePanel === 'spells') {
      model.setActivePanel('attacks')
    }
    if (model.hasMagicSources && reopenSplitWhenMagicArrivesRef.current) {
      reopenSplitWhenMagicArrivesRef.current = false
      // Only auto-reopen on combat (explore/social stay full-width until «Показать магию»).
      if (
        defaultDeskSplitForMode(model.draft.sheetUi.deskMode, true) &&
        !model.draft.sheetUi.deskSplit
      ) {
        model.patchSheetUi({ deskSplit: true })
      }
    }
    // UF-23: feat-only magic on Бой — open spell column once (do not fight manual «скрыть»).
    const featSplitKey = `${id}:feat-split`
    if (
      model.prominentFeatMagic &&
      model.draft.sheetUi.deskMode === 'combat' &&
      featMagicSplitSeededRef.current !== featSplitKey &&
      !model.draft.sheetUi.deskSplit
    ) {
      featMagicSplitSeededRef.current = featSplitKey
      model.patchSheetUi({ deskSplit: true })
    }
    // Seed / late-hydrate only — not on every deskSplit toggle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.character.id, model.hasMagicSources, model.prominentFeatMagic, model.draft.sheetUi.deskMode])

  const featMagicMobileSeededRef = useRef<string | null>(null)
  model.featMagicMobileSeededRef = featMagicMobileSeededRef
  useEffect(() => {
    if (isPlayDesk) return
    const id = model.character.id
    if (featMagicMobileSeededRef.current === id) return
    if (!model.prominentFeatMagic || model.draft.sheetUi.deskMode !== 'combat') return
    featMagicMobileSeededRef.current = id
    if (model.activePanel === 'attacks') model.setActivePanel('spells')
    if (model.mobileSpellSurface !== 'combat') model.setMobileSpellSurface('combat')
  }, [
    isPlayDesk,
    model.character.id,
    model.prominentFeatMagic,
    model.draft.sheetUi.deskMode,
    model.activePanel,
    model.mobileSpellSurface,
  ])

  const pactChainFamiliarReady = model.draft.classes.some(
    (row) =>
      isWarlockClassName(row.name) &&
      row.level > 0 &&
      isPactChainActive(model.draft.featurePicks, row.id),
  )
  model.pactChainFamiliarReady = pactChainFamiliarReady

  const stealthArmorPieces = equippedArmorPieces(model.draft.inventory.items)
  model.stealthArmorPieces = stealthArmorPieces
  const wornBody = model.draft.inventory.items.find(
    (item) =>
      item.equipped &&
      (item.armor_kind === 'light' ||
        item.armor_kind === 'medium' ||
        item.armor_kind === 'heavy'),
  )
  const stealthArmorDisadvantage = (() => {
    const kind = stealthArmorPieces.armor?.kind ?? null
    // B-07 Medium Armor Master: medium armor does not impose stealth disadvantage.
    if (
      kind === 'medium' &&
      (model.draft.featGrants ?? []).some((row: { applied?: { flags?: string[] } }) =>
        (row.applied?.flags ?? []).some(
          (f) =>
            String(f).toLowerCase().replace(/-/g, '_') === 'medium_armor_master',
        ),
      )
    ) {
      return false
    }
    return armorGivesStealthDisadvantage({
      armorKind: kind,
      armorName: stealthArmorPieces.armor?.name ?? null,
      stealthDisadvantage: wornBody?.stealth_disadvantage,
    })
  })()
  model.stealthArmorDisadvantage = stealthArmorDisadvantage

  /** Split only on wide desk; phone = one scene panel (+ combat segment for spells). */
  const deskSplit = isPlayDesk && model.draft.sheetUi.deskSplit
  model.deskSplit = deskSplit
  const splitSecondary =
    deskSplit && modeUsesSpellSplit(model.draft.sheetUi.deskMode)
      ? splitSecondaryPanel(model.draft.sheetUi.deskMode, activePanel)
      : null
  model.splitSecondary = splitSecondary

  const initiativeAutoCore =
    abilityModifier(model.effectiveAbilities.dex) + model.totalInitiativeBonus
  model.initiativeAutoCore = initiativeAutoCore
  const initiativeCore = model.draft.initiativeOverride ?? initiativeAutoCore
  model.initiativeCore = initiativeCore
  const initiativeValue = withInitiativeBonus({
    core: initiativeCore,
    modifiers: model.draft.modifiers,
    vars: model.formulaVarsBase,
  }).total
  model.initiativeValue = initiativeValue
  const initiativeAutoLabel = [
    `ЛОВ ${formatModifier(abilityModifier(model.effectiveAbilities.dex))}`,
    model.raceInitiativeBonus
      ? `раса ${formatModifier(model.raceInitiativeBonus)}`
      : null,
    model.featInitiativeBonus
      ? `черта ${formatModifier(model.featInitiativeBonus)}`
      : null,
    model.featureInitiativeBonus
      ? `умение ${formatModifier(model.featureInitiativeBonus)}`
      : null,
    model.jackInitiativeBonus2014
      ? `мастер на все руки ${formatModifier(model.jackInitiativeBonus2014)}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ')
  model.initiativeAutoLabel = initiativeAutoLabel
  const remarkableAthlete = (model.unlockedFeatures ?? []).some(
    (feature: { id?: string }) => feature.id === 'remarkable_athlete',
  )
  const strengthMod = abilityModifier(model.effectiveAbilities.str)
  const jump = jumpDistances({
    strengthScore: model.effectiveAbilities.str,
    strengthMod,
    longBonusFt: remarkableAthlete ? Math.max(0, strengthMod) : 0,
  })
  model.jump = jump
  const hotConditionNames = [
    ...model.draft.play.conditions
      .filter((item) => item.slug !== 'exhaustion')
      .map((item) => formatConditionLabel(item)),
    ...hotConditionLabelsForRage(model.draft.play.effects),
  ]
  model.hotConditionNames = hotConditionNames

  const subclassCastersForSpells = useMemo(
    () =>
      model.draft.subclassGrants
        .filter((row) => row.caster?.progression === 'third')
        .map((row) => ({
          classEntryId: row.classEntryId,
          progression: 'third' as const,
          ability: row.caster?.ability ?? null,
        })),
    [model.draft.subclassGrants],
  )
  model.subclassCastersForSpells = subclassCastersForSpells

  const sheetIs2024 = is2024Edition(model.rulesEdition ?? model.baseCharacter?.rules_edition)
  const primalOrderExtraCantrips = useMemo(
    () =>
      sheetIs2024 &&
      (readPrimalOrder2024(model.draft.classOptions2024) ??
        readPrimalOrder2024(model.draft.featurePicks)) === PRIMAL_ORDER_MAGICIAN
        ? { druid: magicianExtraCantrips2024() }
        : undefined,
    [sheetIs2024, model.draft.classOptions2024, model.draft.featurePicks],
  )
  model.primalOrderExtraCantrips = primalOrderExtraCantrips
  const spellLearnBudget = useMemo(() => {
    const rows = model.draft.classes.filter((row) => row.name.trim() && row.level > 0)
    if (rows.length === 0) return null
    const budget = resolveSpellLearnBudget({
      classes: rows,
      subclassCasters: subclassCastersForSpells,
      abilityModFor: (ability) => abilityModifier(model.draft.abilities[ability]),
    })
    return sheetIs2024 ? overlayLearnBudget2024(budget, rows, primalOrderExtraCantrips) : budget
  }, [
    model.draft.classes,
    subclassCastersForSpells,
    model.draft.abilities,
    sheetIs2024,
    primalOrderExtraCantrips,
  ])
  model.spellLearnBudget = spellLearnBudget

  const spellLearnBudgets = useMemo(() => {
    const rows = model.draft.classes.filter((row) => row.name.trim() && row.level > 0)
    if (rows.length === 0) return null
    const budgets = resolveSpellLearnBudgets({
      classes: rows,
      subclassCasters: subclassCastersForSpells,
      abilityModFor: (ability) => abilityModifier(model.draft.abilities[ability]),
      proficiencyBonus: model.proficiencyBonus,
    })
    return sheetIs2024 ? overlayLearnBudgets2024(budgets, rows, primalOrderExtraCantrips) : budgets
  }, [
    model.draft.classes,
    subclassCastersForSpells,
    model.draft.abilities,
    model.proficiencyBonus,
    sheetIs2024,
    primalOrderExtraCantrips,
  ])
  model.spellLearnBudgets = spellLearnBudgets

  const spellcastingSync = useSpellcastingSheetSync({
    enabled: true,
    className: model.classSummary || model.primaryClass?.name || '',
    level: model.characterLevel,
    classes: model.draft.classes,
    subclassCasters: subclassCastersForSpells,
    spells: model.draft.spells,
    abilities: model.draft.abilities,
    proficiencyBonus: model.proficiencyBonus,
    onChange: (spells) => model.setDraft((prev) => ({ ...prev, spells })),
    onToast: model.onToast,
    rulesEdition: model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014',
  })
  model.spellcastingSync = spellcastingSync

  const sorcererMetamagicIds = useMemo(() => {
    const is2024 =
      (model.rulesEdition ?? model.baseCharacter?.rules_edition ?? '2014') === '2024'
    if (is2024) {
      return [...new Set(model.draft.classOptions2024?.metamagic ?? [])]
    }
    return collectSorcererMetamagicIds({
      classes: model.draft.classes,
      featurePicks: model.draft.featurePicks,
      unlockedFeatures: model.unlockedFeatures,
    })
  }, [
    model.draft.classes,
    model.draft.featurePicks,
    model.draft.classOptions2024,
    model.unlockedFeatures,
    model.rulesEdition,
    model.baseCharacter?.rules_edition,
  ])
  model.sorcererMetamagicIds = sorcererMetamagicIds

  const sorceryResource =
    sorcerySpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === sorcerySpendId) ?? null)
  model.sorceryResource = sorceryResource
  const channelDivinityResource =
    channelDivinitySpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === channelDivinitySpendId) ?? null)
  model.channelDivinityResource = channelDivinityResource
  const kiResource =
    kiSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === kiSpendId) ?? null)
  model.kiResource = kiResource
  const bardicInspirationResource =
    bardicInspirationSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === bardicInspirationSpendId) ??
        null)
  model.bardicInspirationResource = bardicInspirationResource
  const layOnHandsResource =
    layOnHandsSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === layOnHandsSpendId) ?? null)
  model.layOnHandsResource = layOnHandsResource
  const superiorityResource =
    superioritySpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === superioritySpendId) ?? null)
  model.superiorityResource = superiorityResource
  const arcaneRecoveryResource =
    arcaneRecoverySpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === arcaneRecoverySpendId) ??
        null)
  model.arcaneRecoveryResource = arcaneRecoveryResource

  const arcaneRecoveryWizardLevel = useMemo(() => {
    if (!arcaneRecoverySpendId) return 1
    // feat:wizard:arcane_recovery:{classEntryId}
    // 2024 progression ids end with the feature id, not the class row id: feat:wizard:arcane_recovery:arcane_recovery
    const parts = arcaneRecoverySpendId.split(':')
    const classEntryId = parts[parts.length - 1]
    const row =
      model.draft.classes.find((c) => c.id === classEntryId) ??
      model.draft.classes.find(
        (c) =>
          normalizeClassSlug2024(c.catalog_id || undefined) === parts[1] ||
          normalizeClassSlug2024(c.name) === parts[1],
      )
    return Math.max(1, Math.floor(row?.level ?? 1))
  }, [arcaneRecoverySpendId, model.draft.classes])
  model.arcaneRecoveryWizardLevel = arcaneRecoveryWizardLevel

  const infusionsResource =
    infusionsSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === infusionsSpendId) ?? null)
  model.infusionsResource = infusionsResource
  const infusionsContext = useMemo((): {
    classEntryId: string
    level: number
    armorerSubclass: boolean
  } | null => {
    if (!infusionsSpendId) return null
    const parsed = parseInfusionSlotsResourceId(infusionsSpendId)
    if (!parsed) return null
    const row = model.draft.classes.find((c) => c.id === parsed.classEntryId)
    const subSlug =
      model.subclassSlugByEntryId[parsed.classEntryId] ??
      row?.subclass_catalog_id ??
      ''
    return {
      classEntryId: parsed.classEntryId,
      level: Math.max(1, Math.floor(row?.level ?? 1)),
      armorerSubclass: String(subSlug).toLowerCase().includes('armorer'),
    }
  }, [infusionsSpendId, model.draft.classes, model.subclassSlugByEntryId])
  model.infusionsContext = infusionsContext

  const arcanumResource =
    arcanumSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === arcanumSpendId) ?? null)
  model.arcanumResource = arcanumResource

  const psionicResource =
    psionicSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === psionicSpendId) ?? null)
  model.psionicResource = psionicResource

  const soulTrinketsResource =
    soulTrinketsSpendId == null
      ? null
      : (model.draft.play.resources.find((row) => row.id === soulTrinketsSpendId) ??
        null)
  model.soulTrinketsResource = soulTrinketsResource
}
