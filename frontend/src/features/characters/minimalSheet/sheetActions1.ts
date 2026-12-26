/** Действия листа, группа 1. Тела функций перенесены без изменения порядка вызовов. */
import type { SheetModel } from './sheetModel'
import { totalCharacterLevel } from '../../../shared/dnd/classLevels'
import { canonicalLanguageName } from '../../../shared/dnd/languages'
import { type ClassGrantDraftSlice } from '../classEffects'
import { type BackgroundGrantDraftSlice } from '../backgroundEffects'
import { collectGrantTextSnippets, type SubclassChangeMode, type SubclassGrantDef, type SubclassGrantPicks } from '../../../shared/dnd/subclassGrants'
import {
  applySubclassGrantToDraft,
  emptySubclassPicks,
  resolveSubclassDefFromCatalog,
  subclassNeedsSetupDialog,
  type SubclassGrantDraftSlice,
} from '../subclassEffects'
import { applyConcentrationChangeToCompanions, concentrationEndNotice } from '../spellCompanions'
import { type CatalogEntry } from '../../../shared/api/catalog'
import { type ClassLevelEntry } from '../classLevels'
import { bridgeManeuversIntoFeaturePicks, extractManeuverIdsFromSubclassPicks } from '../../../shared/dnd/battleMasterManeuverBridge'
import {
  bridgeSwordsFightingStyle,
  swordsFightingStyleFromSubclassPicks,
} from '../../../shared/dnd/swordsFightingStyleBridge'
import { bridgeOriginPicks } from '../../../shared/dnd/pack04SorcererWarlock'
import { bridgeSubclassCatalogPicksToFeaturePicks } from '../../../shared/dnd/bridgeSubclassCatalogPicks'
import { type FeatGrantDraftSlice } from '../featEffects'
import { listSubclassFeatureIdsAboveLevel, type UnlockedFeature } from '../../../shared/dnd/classFeatures'
import { clearFeaturePicksForClass, clearFeaturePicksForFeatureIds } from '../../../shared/dnd/featurePicks'
import { type WildShapeDialogResult } from '../WildShapeDialog'
import { type IdentityExtras } from '../identity'
import { reapplyRaceOverlays, syncRaceSpellsForSheetState, type RaceGrantDraftSlice } from '../raceEffects'
import { characterHasCasterClass, highestSpellSlotLevelForClasses } from '../../../shared/dnd/casterProgression'
import { withSpellFocusFlags } from '../spellFocus'
import { abilityModifier } from '../sheetTypes'
import type { BestiaryFormPick } from '../wildShape'
import type { Draft } from './draft'
import { resolveClassEntryIdForSubclassCommit } from '../../createPipeline/resolveClassEntryIdForSubclass'
import { draconicResilienceHpTotal2024 } from '../../../shared/dnd/sorcerer2024Features'

function isSorcererClassName(name: string): boolean {
  return /чародей|sorcerer/i.test(name)
}

/** 2024 Draconic Resilience HP delta when subclass slug changes at a fixed sorcerer level. */
function draconicHpDeltaOnSubclassChange2024(input: {
  className: string
  sorcererLevel: number
  oldSubclassSlug: string | null | undefined
  newSubclassSlug: string | null | undefined
}): number {
  if (!isSorcererClassName(input.className)) return 0
  return (
    draconicResilienceHpTotal2024({
      sorcererLevel: input.sorcererLevel,
      subclassSlug: input.newSubclassSlug,
    }) -
    draconicResilienceHpTotal2024({
      sorcererLevel: input.sorcererLevel,
      subclassSlug: input.oldSubclassSlug,
    })
  )
}

function applyHpDeltaToDraft(
  prev: Draft,
  delta: number,
): Pick<Draft, 'hpMax' | 'hpCurrent'> {
  if (!delta || prev.hpMax == null) {
    return { hpMax: prev.hpMax, hpCurrent: prev.hpCurrent }
  }
  const hpMax = Math.max(1, prev.hpMax + delta)
  const hpCurrent =
    prev.hpCurrent == null ? hpMax : Math.max(0, prev.hpCurrent + delta)
  return { hpMax, hpCurrent }
}

export function installSheetActions1(model: SheetModel) {
  model.applyWildShapeResult = function applyWildShapeResult(result: WildShapeDialogResult) {
    model.setDraft((prev) => ({
      ...prev,
      companions: result.companions,
      knownForms: result.knownForms,
      play: {
        ...prev.play,
        resources: result.resources,
      },
      ...(result.featurePicks ? { featurePicks: result.featurePicks } : {}),
    }))
    if (result.toast) model.onToast(result.toast)

    // B-04: Symbiotic Entity → ActiveEffect + TempHpReplaceDialog (Р4), not Math.max.
    if (result.symbioticEffect && typeof model.applyFeatureBuff === 'function') {
      const level = Math.max(1, Math.floor(result.symbioticDruidLevel ?? 1))
      void model.applyFeatureBuff({
        slug: 'symbiotic_entity',
        name: 'Симбиотическая сущность',
        classLevel: level,
      })
    }
    if (result.starryConstellation && typeof model.applyFeatureBuff === 'function') {
      const level = Math.max(1, Math.floor(result.starryDruidLevel ?? 1))
      const slug =
        result.starryConstellation === 'archer'
          ? 'starry_form_archer'
          : result.starryConstellation === 'chalice'
            ? 'starry_form_chalice'
            : 'starry_form_dragon'
      void model.applyFeatureBuff({
        slug,
        name: 'Звёздный облик',
        classLevel: level,
        option: result.starryConstellation,
      })
    }
    if (result.symbioticEffect) return

    // Other wild-shape paths that still pass raw hpTemp (legacy).
    const incomingTemp =
      typeof result.hpTemp === 'number' ? Math.max(0, Math.floor(result.hpTemp)) : null
    if (incomingTemp != null && incomingTemp > 0) {
      const current = Math.max(0, model.draft.play.hpTemp || 0)
      if (current <= 0) {
        model.setDraft((prev) => ({
          ...prev,
          play: { ...prev.play, hpTemp: incomingTemp },
        }))
      } else if (typeof model.askTempHpReplace === 'function') {
        void model
          .askTempHpReplace({ current, incoming: incomingTemp })
          .then(async (choice: 'keep' | 'replace') => {
            const { chooseTempHpPool } = await import('../../../shared/dnd/activeEffects')
            const next = chooseTempHpPool(current, incomingTemp, choice)
            model.setDraft((prev) => ({
              ...prev,
              play: { ...prev.play, hpTemp: next },
            }))
          })
      } else {
        model.setDraft((prev) => ({
          ...prev,
          play: { ...prev.play, hpTemp: Math.max(current, incomingTemp) },
        }))
      }
    }
  }

  model.clearConcentrationDismissingCompanions = function clearConcentrationDismissingCompanions(
    next: typeof model.draft.play.concentration | null = null,
  ) {
    let notice: string | null = null
    const hadConc = Boolean(model.draft.play.concentration)
    model.setDraft((prev) => {
      const result = applyConcentrationChangeToCompanions({
        companions: prev.companions,
        previous: prev.play.concentration,
        next,
      })
      notice = concentrationEndNotice(result)
      // Drop own linked buffs locally when concentration ends without a replacement.
      const effects =
        next == null
          ? (prev.play.effects ?? []).filter(
              (row) =>
                !(
                  row.linked_concentration &&
                  String(row.source_character_id || '') === String(model.baseCharacter.id)
                ),
            )
          : prev.play.effects
      return {
        ...prev,
        companions: result.companions,
        play: { ...prev.play, concentration: next, effects },
      }
    })
    if (notice) model.onToast(notice)
    if (hadConc && next == null) {
      void import('../../../shared/api/characters').then(({ clearCharacterConcentrationEffects }) =>
        clearCharacterConcentrationEffects(String(model.baseCharacter.id)).catch(() => null),
      )
    }
  }

/** Refresh mark-list racial spells after class / subclass / level changes. */
  model.withRaceSpellsSynced = function withRaceSpellsSynced(prev: Draft, nextClasses: ClassLevelEntry[]): Draft {
    if (!prev.raceGrant) {
      return { ...prev, classes: nextClasses }
    }
    const spells = syncRaceSpellsForSheetState({
      spells: prev.spells,
      grant: prev.raceGrant,
      characterLevel: totalCharacterLevel(nextClasses),
      hasCasterClass: characterHasCasterClass(nextClasses),
      raceLabelRu: prev.raceName,
      picks: prev.raceGrantPicks,
    })
    return { ...prev, classes: nextClasses, spells }
  }

  model.patchClass = function patchClass(classId: string, patch: Partial<ClassLevelEntry>) {
    model.setDraft((prev) => {
      const nextClasses = prev.classes.map((row) =>
        row.id === classId ? { ...row, ...patch } : row,
      )
      const edition = model.baseCharacter?.rules_edition ?? model.rulesEdition ?? '2014'
      let hpPatch: Pick<Draft, 'hpMax' | 'hpCurrent'> = {
        hpMax: prev.hpMax,
        hpCurrent: prev.hpCurrent,
      }
      if (
        edition === '2024' &&
        (patch.subclass_catalog_id !== undefined || patch.subclass_name !== undefined)
      ) {
        const before = prev.classes.find((row) => row.id === classId)
        const after = nextClasses.find((row) => row.id === classId)
        if (before && after) {
          const delta = draconicHpDeltaOnSubclassChange2024({
            className: after.name,
            sorcererLevel: after.level,
            oldSubclassSlug: before.subclass_catalog_id || before.subclass_name || null,
            newSubclassSlug: after.subclass_catalog_id || after.subclass_name || null,
          })
          hpPatch = applyHpDeltaToDraft(prev, delta)
        }
      }
      const next = model.withRaceSpellsSynced(
        { ...prev, ...hpPatch },
        nextClasses,
      )
      return {
        ...next,
        ...hpPatch,
        identity:
          prev.classes[0]?.id === classId && patch.subclass_name !== undefined
            ? { ...next.identity, subclassName: patch.subclass_name }
            : next.identity,
      }
    })
  }

  model.draftSliceFrom = function draftSliceFrom(prev: Draft): ClassGrantDraftSlice {
    return {
      identity: prev.identity,
      saves: prev.saves,
      skills: prev.skills,
      classGrants: prev.classGrants,
      playHitDie: prev.play.hitDie,
      hpMax: prev.hpMax,
      hpCurrent: prev.hpCurrent,
      constitutionScore: prev.abilities.con,
      characterLevel: totalCharacterLevel(prev.classes),
      inventory: prev.inventory,
      weapons: prev.weapons,
    }
  }

  model.raceSliceFrom = function raceSliceFrom(prev: Draft): RaceGrantDraftSlice {
    const classSkills = new Set([
      ...prev.classGrants.flatMap((row) => row.skills),
      ...prev.subclassGrants.flatMap((row) => row.skills),
      ...(prev.backgroundGrant?.skills ?? []),
    ])
    const classTools = new Set([
      ...prev.classGrants.flatMap((row) =>
        row.tools.map((item) => item.trim().toLowerCase()).filter(Boolean),
      ),
      ...prev.subclassGrants.flatMap((row) =>
        row.tools.map((item) => item.trim().toLowerCase()).filter(Boolean),
      ),
      ...(prev.backgroundGrant?.tools ?? []).map((item) =>
        item.trim().toLowerCase(),
      ),
    ])
    const classArmor = new Set([
      ...prev.classGrants.flatMap((row) => row.armorKeys),
      ...prev.subclassGrants.flatMap((row) => row.armorKeys),
    ]) as Set<keyof IdentityExtras['armor']>
    const classGrantedWeaponExtras = new Set([
      ...prev.classGrants.flatMap((row) =>
        (row.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
      ),
      ...prev.subclassGrants.flatMap((row) =>
        (row.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
      ),
      ...(prev.backgroundGrant?.weaponExtras ?? []).map((item) =>
        item.trim().toLowerCase(),
      ),
    ])
    return {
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
      classGrantedSkills: classSkills,
      classGrantedTools: classTools,
      classGrantedArmor: classArmor,
      classGrantedWeaponExtras,
    }
  }

  model.backgroundSliceFrom = function backgroundSliceFrom(prev: Draft): BackgroundGrantDraftSlice {
    const featSkills = prev.featGrants.flatMap((row) => row.applied.skills)
    const featTools = prev.featGrants
      .flatMap((row) => row.applied.tools)
      .map((item) => item.trim().toLowerCase())
    const featLang = prev.featGrants
      .flatMap((row) => row.applied.languages)
      .map((item) => item.toLowerCase())
    const protectedSkills = new Set([
      ...prev.classGrants.flatMap((row) => row.skills),
      ...prev.subclassGrants.flatMap((row) => row.skills),
      ...(prev.raceGrant?.skills ?? []),
      ...featSkills,
    ])
    const protectedTools = new Set([
      ...prev.classGrants.flatMap((row) =>
        row.tools.map((item) => item.trim().toLowerCase()).filter(Boolean),
      ),
      ...prev.subclassGrants.flatMap((row) =>
        row.tools.map((item) => item.trim().toLowerCase()).filter(Boolean),
      ),
      ...(prev.raceGrant?.tools ?? []).map((item) => item.trim().toLowerCase()),
      ...featTools,
    ])
    const protectedLanguages = new Set([
      ...(prev.raceGrant?.languages ?? []).map((item) =>
        canonicalLanguageName(item).toLowerCase(),
      ),
      ...featLang,
    ])
    const protectedWeaponExtras = new Set([
      ...prev.classGrants.flatMap((row) =>
        (row.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
      ),
      ...prev.subclassGrants.flatMap((row) =>
        (row.weaponExtras ?? []).map((item) => item.trim().toLowerCase()),
      ),
      ...(prev.raceGrant?.weaponNames ?? []).map((item) => item.toLowerCase()),
      ...prev.featGrants.flatMap((row) =>
        row.applied.weaponNames.map((item) => item.trim().toLowerCase()),
      ),
    ])
    return {
      identity: prev.identity,
      skills: prev.skills,
      inventory: prev.inventory,
      textBlocks: prev.textBlocks,
      weapons: prev.weapons,
      backgroundGrant: prev.backgroundGrant,
      protectedSkills,
      protectedTools,
      protectedLanguages,
      protectedWeaponExtras,
    }
  }

  model.mergeBackgroundSlice = function mergeBackgroundSlice(prev: Draft, slice: BackgroundGrantDraftSlice): Draft {
    return {
      ...prev,
      identity: slice.identity,
      skills: slice.skills,
      inventory: slice.inventory,
      textBlocks: slice.textBlocks,
      weapons: slice.weapons,
      spells: withSpellFocusFlags(prev.spells, slice.inventory.items),
      backgroundGrant: slice.backgroundGrant,
      backgroundCatalogId: slice.backgroundGrant?.backgroundCatalogId ?? null,
    }
  }

  model.featSliceFrom = function featSliceFrom(prev: Draft): FeatGrantDraftSlice {
    return {
      abilities: prev.abilities,
      saves: prev.saves,
      skills: prev.skills,
      speed: prev.speed,
      hpMax: prev.hpMax,
      hpCurrent: prev.hpCurrent,
      featGrants: prev.featGrants,
      identity: {
        languages: prev.identity.languages,
        tools: prev.identity.tools,
        armor: prev.identity.armor,
        weapons: prev.identity.weapons,
      },
      textBlocks: prev.textBlocks,
      resources: prev.play.resources,
      spells: prev.spells,
      totalLevel: totalCharacterLevel(prev.classes),
    }
  }

  model.mergeFeatSlice = function mergeFeatSlice(prev: Draft, slice: FeatGrantDraftSlice): Draft {
    return {
      ...prev,
      abilities: slice.abilities,
      saves: slice.saves,
      skills: slice.skills,
      speed: slice.speed,
      hpMax: slice.hpMax,
      hpCurrent: slice.hpCurrent,
      featGrants: slice.featGrants,
      textBlocks: slice.textBlocks,
      spells: slice.spells,
      identity: {
        ...prev.identity,
        languages: slice.identity.languages,
        tools: slice.identity.tools,
        armor: slice.identity.armor,
        weapons: slice.identity.weapons,
      },
      play: {
        ...prev.play,
        resources: slice.resources,
      },
    }
  }

  model.subclassSliceFrom = function subclassSliceFrom(prev: Draft): SubclassGrantDraftSlice {
    return {
      identity: prev.identity,
      skills: prev.skills,
      classGrants: prev.classGrants,
      subclassGrants: prev.subclassGrants,
      subclassTransitions: prev.subclassTransitions,
      raceGrant: prev.raceGrant,
      companions: prev.companions,
      textBlocks: prev.textBlocks,
      spells: prev.spells,
    }
  }

  model.mergeSubclassSlice = function mergeSubclassSlice(prev: Draft, slice: SubclassGrantDraftSlice): Draft {
    const merged: Draft = {
      ...prev,
      identity: slice.identity,
      skills: slice.skills,
      subclassGrants: slice.subclassGrants,
      subclassTransitions: slice.subclassTransitions,
      companions: slice.companions,
      textBlocks: slice.textBlocks,
      spells: slice.spells,
    }
    const restored = reapplyRaceOverlays(model.raceSliceFrom(merged))
    return model.mergeRaceSlice(merged, restored)
  }

  model.commitSubclassGrant = function commitSubclassGrant(input: {
    classEntryId: string
    selected: CatalogEntry
    def: SubclassGrantDef
    picks: SubclassGrantPicks
    copyOldTextToNotes?: boolean
    previousDef?: SubclassGrantDef | null
    changeMode?: SubclassChangeMode | 'initial'
    changedAtClassLevel?: number
    previousNameRu?: string
    previousCatalogId?: string | null
    previousSlug?: string
    advanceWizardAfter?: boolean
    companionBestiaryPicks?: Record<string, BestiaryFormPick | null | undefined>
  }) {
    let summary: string | null = null
    let missingClass = false
    const changeMode = input.changeMode ?? 'initial'
    model.setDraft((prev) => {
      const resolvedId = resolveClassEntryIdForSubclassCommit({
        classEntryId: input.classEntryId,
        classes: prev.classes,
        preferredClassEntryId: prev.classes[0]?.id ?? null,
        subclassParentCatalogId: input.selected.parent_id,
      })
      if (!resolvedId) {
        missingClass = true
        return prev
      }
      const maxSpellLevel = highestSpellSlotLevelForClasses(
        prev.classes,
        prev.subclassGrants
          .filter((row) => row.caster?.progression === 'third')
          .map((row) => ({
            classEntryId: row.classEntryId,
            progression: 'third' as const,
            ability: row.caster?.ability ?? null,
          })),
      )
      const classLevel =
        prev.classes.find((row) => row.id === resolvedId)?.level ?? 1
      const castingAbility =
        input.def.sheetGrants.caster?.ability ??
        prev.subclassGrants.find((row) => row.classEntryId === resolvedId)
          ?.caster?.ability ??
        null
      const spellMod = castingAbility
        ? abilityModifier(
            (prev.abilities as Record<string, number>)[castingAbility] ?? 10,
          )
        : abilityModifier(prev.abilities.wis ?? 10)
      const applied = applySubclassGrantToDraft({
        draft: model.subclassSliceFrom(prev),
        classEntryId: resolvedId,
        catalogId: input.selected.id,
        def: input.def,
        picks: input.picks,
        copyOldTextToNotes: input.copyOldTextToNotes,
        previousDef: input.previousDef ?? null,
        changeMode,
        classLevel,
        characterLevel: totalCharacterLevel(prev.classes),
        hostIntMod: abilityModifier(prev.abilities.int ?? 10),
        spellMod,
        companionBestiaryPicks: input.companionBestiaryPicks,
        changedAtClassLevel: input.changedAtClassLevel ?? classLevel,
        previousNameRu: input.previousNameRu,
        previousCatalogId: input.previousCatalogId,
        previousSlug: input.previousSlug,
        maxSpellLevel,
      })
      if (!applied) return prev
      summary = applied.summary
      const withGrant = model.mergeSubclassSlice(prev, applied.draft)
      const row = withGrant.classes.find((item) => item.id === resolvedId)
      const watermark =
        input.changedAtClassLevel ??
        row?.level ??
        1
      let nextPicks = withGrant.featurePicks
      if (changeMode === 'future_only') {
        const dropIds = [
          ...listSubclassFeatureIdsAboveLevel({
            className: row?.name ?? '',
            subclassSlug: input.previousSlug ?? input.previousDef?.slug,
            minLevel: watermark,
          }),
          ...listSubclassFeatureIdsAboveLevel({
            className: row?.name ?? '',
            subclassSlug: input.def.slug,
            minLevel: watermark,
          }),
        ]
        nextPicks = clearFeaturePicksForFeatureIds(
          withGrant.featurePicks,
          resolvedId,
          dropIds,
        )
      } else if (changeMode === 'replace_all') {
        nextPicks = clearFeaturePicksForClass(withGrant.featurePicks, resolvedId)
      }
      // Battle Master: maneuvers_3 → combat_superiority (sheet archetype block / spend)
      const afterOrigin = bridgeOriginPicks({
        featurePicks: nextPicks,
        classEntryId: resolvedId,
        subclassSlug: input.def.slug,
        grantPicks: input.picks,
      })
      nextPicks = bridgeSubclassCatalogPicksToFeaturePicks({
        featurePicks: afterOrigin,
        classEntryId: resolvedId,
        grantPicks: input.picks,
        unlocked: model.unlockedFeatures?.filter(
          (feature: UnlockedFeature) => feature.classEntryId === resolvedId,
        ),
      })
      nextPicks = bridgeManeuversIntoFeaturePicks({
        featurePicks: nextPicks,
        classEntryId: resolvedId,
        maneuverIds: extractManeuverIdsFromSubclassPicks(input.picks),
        mode: 'merge_missing',
      })
      nextPicks = bridgeSwordsFightingStyle({
        featurePicks: nextPicks,
        classEntryId: resolvedId,
        styleId: swordsFightingStyleFromSubclassPicks(input.picks),
      })
      const nextSubclassId =
        input.selected.rules_edition === '2024' && input.selected.slug.includes('__')
          ? input.selected.slug
          : input.selected.id
      const edition = model.baseCharacter?.rules_edition ?? model.rulesEdition ?? '2014'
      const dragonDelta =
        edition === '2024'
          ? draconicHpDeltaOnSubclassChange2024({
              className: row?.name ?? '',
              sorcererLevel: row?.level ?? classLevel,
              oldSubclassSlug:
                row?.subclass_catalog_id ||
                row?.subclass_name ||
                input.previousSlug ||
                input.previousCatalogId ||
                null,
              newSubclassSlug: nextSubclassId || input.def.slug || null,
            })
          : 0
      const hpPatch = applyHpDeltaToDraft(withGrant, dragonDelta)
      return {
        ...withGrant,
        ...hpPatch,
        featurePicks: nextPicks,
        classes: withGrant.classes.map((item) =>
          item.id === resolvedId
            ? {
                ...item,
                subclass_name: input.selected.name_ru,
                subclass_catalog_id: nextSubclassId,
              }
            : item,
        ),
        identity:
          withGrant.classes[0]?.id === resolvedId
            ? { ...withGrant.identity, subclassName: input.selected.name_ru }
            : withGrant.identity,
      }
    })
    if (missingClass) {
      model.onToast('Архетип не записан: класс в прокачке не найден')
      return
    }
    if (summary) {
      model.onToast(`Архетип «${input.selected.name_ru}»: ${summary}`)
    }
    if (input.advanceWizardAfter) {
      model.advanceGuidedWizardAfterSubclass()
    }
  }

  model.advanceGuidedWizardAfterSubclass = function advanceGuidedWizardAfterSubclass() {
    // Read the paused session directly: calling setGuidedWizard from inside a state
    // updater runs twice under StrictMode and skipped the next guided step.
    const paused = model.pausedWizardForSubclass
    model.setPausedWizardForSubclass(null)
    if (paused) {
      const nextIndex = paused.index + 1
      model.setGuidedWizard(nextIndex >= paused.steps.length ? null : { ...paused, index: nextIndex })
      return
    }
    model.setGuidedWizard((prev) => {
      if (!prev) return null
      const nextIndex = prev.index + 1
      if (nextIndex >= prev.steps.length) return null
      return { ...prev, index: nextIndex }
    })
  }

  model.beginSubclassSelection = function beginSubclassSelection(input: {
    classEntryId: string
    selected: CatalogEntry
    copyOldTextToNotes?: boolean
    previousDef?: SubclassGrantDef | null
    changeMode?: SubclassChangeMode | 'initial'
    changedAtClassLevel?: number
    previousNameRu?: string
    previousCatalogId?: string | null
    previousSlug?: string
    advanceWizardAfter?: boolean
  }) {
    const def = resolveSubclassDefFromCatalog({
      nameRu: input.selected.name_ru,
      slug: input.selected.slug,
      catalogData: input.selected.data,
    })
    if (!def) {
      // 2024 catalog rows carry no grant package; sheet progression keys on the slug
      // (`wizard__abjurer`), the same value create-at-N writes into subclass_catalog_id.
      const slugKey =
        input.selected.rules_edition === '2024' && input.selected.slug.includes('__')
          ? input.selected.slug
          : input.selected.id
      model.patchClass(input.classEntryId, {
        subclass_name: input.selected.name_ru,
        subclass_catalog_id: slugKey,
      })
      model.onToast(`Архетип «${input.selected.name_ru}» без пакета грантов — только имя`)
      if (input.advanceWizardAfter) model.advanceGuidedWizardAfterSubclass()
      return
    }
    if (subclassNeedsSetupDialog(def)) {
      // Pause wizard so archetype forks open in SubclassSetup alone (same as
      // background setup — avoids stacking under the wizard at z-index 50).
      if (input.advanceWizardAfter && model.guidedWizard) {
        model.setPausedWizardForSubclass(model.guidedWizard)
        model.setGuidedWizard(null)
      }
      model.setSubclassSetup({
        classEntryId: input.classEntryId,
        selected: input.selected,
        def,
        copyOldTextToNotes: Boolean(input.copyOldTextToNotes),
        previousDef: input.previousDef ?? null,
        changeMode: input.changeMode,
        changedAtClassLevel: input.changedAtClassLevel,
        previousNameRu: input.previousNameRu,
        previousCatalogId: input.previousCatalogId,
        previousSlug: input.previousSlug,
        advanceWizardAfter: input.advanceWizardAfter,
      })
      return
    }
    model.commitSubclassGrant({
      classEntryId: input.classEntryId,
      selected: input.selected,
      def,
      picks: emptySubclassPicks(),
      copyOldTextToNotes: input.copyOldTextToNotes,
      previousDef: input.previousDef ?? null,
      changeMode: input.changeMode,
      changedAtClassLevel: input.changedAtClassLevel,
      previousNameRu: input.previousNameRu,
      previousCatalogId: input.previousCatalogId,
      previousSlug: input.previousSlug,
      advanceWizardAfter: input.advanceWizardAfter,
    })
  }

  model.requestSubclassChange = function requestSubclassChange(classEntryId: string, selected: CatalogEntry) {
    const existing = model.draft.subclassGrants.find((row) => row.classEntryId === classEntryId)
    const transition = model.draft.subclassTransitions.find(
      (row) => row.classEntryId === classEntryId,
    )
    const row = model.draft.classes.find((item) => item.id === classEntryId)
    const currentCatalogId =
      row?.subclass_catalog_id ||
      transition?.activeCatalogId ||
      existing?.catalogId ||
      null
    if (currentCatalogId && currentCatalogId !== selected.id && currentCatalogId !== selected.slug) {
      const previousSlug =
        transition?.mode === 'future_only'
          ? transition.previousSlug || existing?.slug || ''
          : existing?.slug || transition?.previousSlug || ''
      const previousDef = resolveSubclassDefFromCatalog({
        nameRu: row?.subclass_name || existing?.slug || '',
        slug: existing?.slug || previousSlug,
        catalogData: null,
        parentSlug: existing?.parentSlug,
      })
      model.setSubclassChange({
        classEntryId,
        selected,
        def:
          resolveSubclassDefFromCatalog({
            nameRu: selected.name_ru,
            slug: selected.slug,
            catalogData: selected.data,
          }) ??
          ({
            slug: selected.slug,
            labelRu: selected.name_ru,
            nameEn: selected.name_en ?? '',
            parentSlug: '',
            grantsLevel: 3,
            source: 'phb',
            sheetGrants: {
              armor: [],
              weapons: { simple: false, martial: false, extras: [] },
              toolsFixed: [],
              skillsFixed: [],
              languagesFixed: [],
              skillChoices: null,
              languageChoices: null,
              caster: null,
            },
            choices: [],
            alwaysPreparedSpells: [],
            featuresByLevel: {},
          } satisfies SubclassGrantDef),
        fromName: row?.subclass_name || existing?.slug || '',
        textSnippets: collectGrantTextSnippets({ def: previousDef, grant: existing ?? null }),
        previousDef,
        previousSlug: existing?.slug || previousSlug,
        previousCatalogId: existing?.catalogId ?? null,
        classLevel: row?.level ?? 1,
      })
      return
    }
    model.beginSubclassSelection({ classEntryId, selected })
  }
}
