/** Действия листа, группа 5. Тела функций перенесены без изменения порядка вызовов. */
import type { SheetModel } from './sheetModel'
import { parseFeatureResourceId } from '../../../shared/dnd/featureResources'
import { sorcerer2024UseFeatureId } from '../../../shared/dnd/sorcerer2024Features'
import { monk2024UseFeatureId } from '../../../shared/dnd/monk2024Features'
import { warlock2024UseFeatureId } from '../../../shared/dnd/warlock2024Features'
import { cleric2024UseFeatureId } from '../../../shared/dnd/cleric2024Features'
import { paladin2024UseFeatureId } from '../../../shared/dnd/paladin2024Features'
import {
  applySuperiorInspirationOnInitiative2024,
  bard2024UseFeatureId,
} from '../../../shared/dnd/bard2024Features'
import { resolveClassFeatureSlug } from '../../../shared/dnd/classFeatures'
import { wizardResolvedFeatureId } from '../../../shared/dnd/wizardTradition'
import { guardBardSpellsChange2024 } from '../bardPreparedGuard'
import {
  applyForgeBlessing,
  resolveForgeBlessingPinState,
  resolveForgeBlessingPinnedTarget,
} from '../forgeBlessing'
import type { SpellsState } from '../spells'
import { spendFeatureUse } from '../../../shared/dnd/featureResources'
import { resolveB04FeatureSpend } from '../b04FeatureSpend'
import {
  isRagingFromEffects,
  parseBarbarianRageResourceId,
  rageActiveLabelOnPool,
  resetFanaticalFocusOnRageEnter,
} from '../../../shared/dnd/rageEngine'

export function installSheetActions5(model: SheetModel) {
  /** Every sheet edit of the spell list: 2024 bard replaces one prepared spell per level. */
  model.applySpellsChange = function applySpellsChange(next: SpellsState) {
    const guarded = guardBardSpellsChange2024({
      edition: model.rulesEdition,
      classes: model.draft.classes,
      prevSpells: model.draft.spells,
      nextSpells: next,
      featurePicks: model.draft.featurePicks,
    })
    if (guarded.blockedRu) {
      model.onToast?.(guarded.blockedRu)
      return
    }
    model.setDraft((prev) => ({
      ...prev,
      spells: guarded.spells,
      featurePicks: guarded.featurePicks,
    }))
  }

  /** 2024 Superior Inspiration: rolling initiative tops Bardic Inspiration up to 2 uses. */
  model.applyBardInitiativeInspiration = function applyBardInitiativeInspiration() {
    if (model.rulesEdition !== '2024') return
    const bard = model.draft.classes.find(
      (row) => resolveClassFeatureSlug(row.name) === 'bard' && row.level >= 18,
    )
    if (!bard) return
    const top = applySuperiorInspirationOnInitiative2024({
      bardLevel: bard.level,
      resources: model.draft.play.resources,
      classEntryId: bard.id,
    })
    if (!top.ok) return
    model.setDraft((prev) => ({ ...prev, play: { ...prev.play, resources: top.resources } }))
    model.onToast?.(top.message)
  }

  model.isArcaneRecoveryResource = function isArcaneRecoveryResource(row: { id: string; name: string }): boolean {
    return (
      /:arcane_recovery:/.test(row.id) ||
      /:natural_recovery:/.test(row.id) ||
      /магическое восстановление/i.test(row.name) ||
      /природное восстановление/i.test(row.name) ||
      /arcane recovery/i.test(row.name) ||
      /natural recovery/i.test(row.name)
    )
  }

  model.isInfusionSlotsResource = function isInfusionSlotsResource(row: { id: string; name: string }): boolean {
    return (
      /:infusion_slots:/.test(row.id) ||
      /активные инфузии/i.test(row.name)
    )
  }

  model.isMysticArcanumResource = function isMysticArcanumResource(row: { id: string; name: string }): boolean {
    return (
      /:mystic_arcanum_/.test(row.id) ||
      /арканум/i.test(row.name) ||
      /mystic arcanum/i.test(row.name)
    )
  }

  model.isPsionicDiceResource = function isPsionicDiceResource(row: { id: string; name: string }): boolean {
    return (
      /:psionic_energy_dice:/.test(row.id) ||
      /пси-кост/i.test(row.name) ||
      /psionic energy/i.test(row.name)
    )
  }

  model.isSoulTrinketsResource = function isSoulTrinketsResource(row: { id: string; name: string }): boolean {
    return (
      /:soul_trinkets:/.test(row.id) ||
      /частиц/i.test(row.name) ||
      /soul trinket/i.test(row.name)
    )
  }

  model.openResourceSpendDialog = function openResourceSpendDialog(id: string): boolean {
    const row = model.draft.play.resources.find((item) => item.id === id)
    if (!row) return false
    // HDP daily is not a direct spend surface — only via Channel Divinity dialog.
    if (id.includes(':harness_divine_power:')) return false
    if (model.isSorceryPointsResource(row)) {
      model.setSorcerySpendId(id)
      return true
    }
    if (model.isChannelDivinityResource(row)) {
      model.setChannelDivinitySpendId(id)
      return true
    }
    if (model.isKiResource(row)) {
      model.setKiSpendId(id)
      return true
    }
    if (model.isBardicInspirationResource(row)) {
      const parsedBi = parseFeatureResourceId(row.id)
      if (model.rulesEdition === '2024' && parsedBi) {
        model.setBardFeatureUse({
          featureId: parsedBi.poolId,
          resourceId: row.id,
          classSlug: parsedBi.classSlug,
          classEntryId: parsedBi.classEntryId,
          name: row.name,
        })
        return true
      }
      model.setBardicInspirationSpendId(id)
      return true
    }
    if (model.isLayOnHandsResource(row)) {
      model.setLayOnHandsSpendId(id)
      return true
    }
    if (model.isSuperiorityDiceResource(row)) {
      model.setSuperioritySpendId(id)
      return true
    }
    if (model.isArcaneRecoveryResource(row)) {
      const edition = model.baseCharacter?.rules_edition ?? model.rulesEdition ?? '2014'
      if (edition !== '2024') {
        model.setRestPreferKind?.('short')
        model.setRestOpen(true)
        model.onToast?.('Магическое восстановление — в окне короткого отдыха')
        return true
      }
      model.setArcaneRecoverySpendId(id)
      return true
    }
    if (model.isInfusionSlotsResource(row)) {
      model.setInfusionsSpendId(id)
      return true
    }
    if (model.isMysticArcanumResource(row)) {
      model.setArcanumSpendId(id)
      return true
    }
    if (model.isPsionicDiceResource(row)) {
      model.setPsionicSpendId(id)
      return true
    }
    if (model.isSoulTrinketsResource(row)) {
      model.setSoulTrinketsSpendId(id)
      return true
    }
    const parsedEarly = parseFeatureResourceId(row.id)
    if (parsedEarly?.poolId === 'blessing_of_the_forge') {
      const pinState = resolveForgeBlessingPinState(
        model.draft.inventory.items,
        model.draft.sheetUi.forgeBlessingPinnedItemId,
      )
      if (pinState.status === 'active') {
        model.onToast?.(
          `Благословение кузницы закреплено на «${pinState.name}». Смена — в Способностях.`,
        )
        model.setDraft((prev) => {
          const label = `Благословение кузницы: «${pinState.name}» закреплено`
          const resources = prev.play.resources.map((item) => {
            if (item.id !== id) return item
            if (item.used >= item.max && item.activeLabel === label) return item
            return { ...item, used: item.max, activeLabel: label }
          })
          return { ...prev, play: { ...prev.play, resources } }
        })
        return true
      }
      const pinned = resolveForgeBlessingPinnedTarget(
        model.draft.inventory.items,
        model.draft.sheetUi.forgeBlessingPinnedItemId,
      )
      if (pinned) {
        const applied = applyForgeBlessing(model.draft.inventory.items, pinned)
        if (applied.ok) {
          model.setDraft((prev) => ({
            ...prev,
            inventory: { ...prev.inventory, items: applied.items },
            play: {
              ...prev.play,
              resources: prev.play.resources.map((item) => {
                if (item.id !== id) return item
                if (item.used >= item.max) return item
                return {
                  ...item,
                  used: item.used + 1,
                  activeLabel: applied.message,
                }
              }),
            },
          }))
          model.onToast?.(applied.message)
          return true
        }
      }
      model.setForgeBlessingSpendId(id)
      return true
    }
    const parsed = parseFeatureResourceId(row.id)
    if (parsed?.poolId === 'shapechanger') {
      const feature = (model.unlockedFeatures ?? []).find(
        (item: { id: string; classEntryId: string }) =>
          item.id === 'shapechanger' && item.classEntryId === parsed.classEntryId,
      )
      if (feature) {
        model.setFeatureSelfForm({
          feature,
          classSlug: parsed.classSlug,
          classEntryId: parsed.classEntryId,
        })
        return true
      }
    }
    if (parsed && wizardResolvedFeatureId(parsed.poolId)) {
      model.setWizardFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (
      model.rulesEdition === '2024' &&
      parsed &&
      sorcerer2024UseFeatureId(parsed.poolId)
    ) {
      model.setSorcererFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (
      model.rulesEdition === '2024' &&
      parsed &&
      monk2024UseFeatureId(parsed.poolId)
    ) {
      model.setMonkFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (
      model.rulesEdition === '2024' &&
      parsed &&
      warlock2024UseFeatureId(parsed.poolId)
    ) {
      model.setWarlockFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (
      model.rulesEdition === '2024' &&
      parsed &&
      bard2024UseFeatureId(parsed.poolId)
    ) {
      model.setBardFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (
      model.rulesEdition === '2024' &&
      parsed &&
      cleric2024UseFeatureId(parsed.poolId)
    ) {
      model.setClericFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (
      model.rulesEdition === '2024' &&
      parsed &&
      paladin2024UseFeatureId(parsed.poolId)
    ) {
      model.setPaladinFeatureUse({
        featureId: parsed.poolId,
        resourceId: row.id,
        classSlug: parsed.classSlug,
        classEntryId: parsed.classEntryId,
        name: row.name,
      })
      return true
    }
    if (model.rulesEdition !== '2024' && parsed?.poolId === 'rage' && parsed.classSlug === 'barbarian') {
      model.enterRageFromResource(row.id)
      return true
    }
    return false
  }

  model.enterRageFromResource = function enterRageFromResource(resourceId: string) {
    const parsed = parseBarbarianRageResourceId(resourceId)
    if (!parsed) return
    if (isRagingFromEffects(model.draft.play.effects)) {
      model.onToast?.('Ярость уже активна')
      return
    }
    const feature = (model.unlockedFeatures ?? []).find(
      (row: { id: string; classEntryId: string }) =>
        row.id === 'rage' && row.classEntryId === parsed.classEntryId,
    )
    if (!feature) {
      model.onToast?.('Ярость: умение не найдено на листе')
      return
    }
    const classSlug =
      resolveClassFeatureSlug((feature as { className?: string }).className ?? 'варвар') ??
      'barbarian'
    const teApi = model.turnEconomyApi as
      | { canFeature: (t: 'bonus') => { ok: boolean; reason?: string }; spendFeature: (t: 'bonus') => void }
      | undefined
    if (teApi) {
      const gate = teApi.canFeature('bonus')
      if (!gate.ok) {
        model.onToast?.(gate.reason ?? 'Бонусное действие уже потрачено')
        return
      }
    }
    const spent = spendFeatureUse({
      resources: model.draft.play.resources,
      feature,
      classSlug,
    })
    if (!spent.ok) {
      model.onToast?.(spent.message)
      return
    }
    const resourcesAfterFocus = resetFanaticalFocusOnRageEnter(
      spent.resources,
      parsed.classEntryId,
    )
    const resourcesWithLabel = rageActiveLabelOnPool(
      resourcesAfterFocus,
      resourceId,
      true,
    )
    model.setDraft((prev) => ({
      ...prev,
      play: { ...prev.play, resources: resourcesWithLabel },
    }))
    teApi?.spendFeature('bonus')
    model.clearConcentrationDismissingCompanions?.(null)
    const b04 = resolveB04FeatureSpend({
      featureId: 'rage',
      featureNameRu: 'Ярость',
      classEntryId: parsed.classEntryId,
      classLevel: feature.classLevel,
      featurePicks: model.draft.featurePicks,
    })
    if (b04.kind === 'buff' && typeof model.applyFeatureBuff === 'function') {
      void model.applyFeatureBuff({
        slug: b04.slug,
        name: b04.name,
        classLevel: b04.classLevel,
        option: b04.option,
      }).then(() => model.onToast?.('В ярости'))
    } else {
      model.onToast?.('В ярости')
    }
  }

  model.spendResourceOrOpenSorcery = function spendResourceOrOpenSorcery(id: string) {
    if (id.includes(':harness_divine_power:')) {
      model.onToast?.(
        'Праведное восстановление — через Божественный канал (или заряд предмета)',
      )
      return
    }
    if (model.openResourceSpendDialog(id)) return
    const current = model.draft.play.resources.find((item) => item.id === id)
    model.setDraft((prev) => ({
      ...prev,
      play: {
        ...prev.play,
        resources: prev.play.resources.map((item) => {
          if (item.id !== id) return item
          if (item.track === 'stock') {
            if (item.used <= 0) return item
            return { ...item, used: item.used - 1 }
          }
          if (item.used >= item.max) return item
          return { ...item, used: item.used + 1 }
        }),
      },
    }))
    if (
      current &&
      current.track !== 'stock' &&
      current.used + 1 >= current.max &&
      current.depleteHint
    ) {
      model.onToast(current.depleteHint)
    }
  }
}
