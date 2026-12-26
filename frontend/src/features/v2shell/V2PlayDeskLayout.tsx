/** Каркас листа v2: kit + те же сцены/диалоги, без Wave A play-desk / BottomSceneNav. */
import { useEffect, useState } from 'react'
import type { SheetModel } from '../characters/minimalSheet/sheetModel'
import { PlayDeskTop } from '../characters/minimalSheet/PlayDeskTop'
import { PlayDeskScenes } from '../characters/minimalSheet/PlayDeskScenes'
import { SheetIdentityDialog } from '../characters/minimalSheet/SheetIdentityDialog'
import { SheetDialogsRolls } from '../characters/minimalSheet/SheetDialogsRolls'
import { SheetDialogsResources } from '../characters/minimalSheet/SheetDialogsResources'
import { SheetDialogsSetup } from '../characters/minimalSheet/SheetDialogsSetup'
import { TurnEconomyDeskHost } from '../characters/TurnEconomyDeskHost'
import { TurnEconomyStrip } from '../characters/TurnEconomyStrip'
import { PlayDeskHotBar } from '../characters/PlayDeskHotBar'
import { PlayDeskSkillStrip } from '../characters/PlayDeskSkillStrip'
import { OnboardingChecklist, SceneIntroCard } from '../onboarding'
import { EquipmentProficienciesPanel } from '../characters/EquipmentProficienciesPanel'
import { LanguagesToolsPanel } from '../characters/LanguagesToolsPanel'
import { OwnershipSummary } from '../characters/OwnershipSummary'
import { syncAttacksHeldFromInventory } from '../characters/AttacksPanel'
import { canWearArmor } from '../characters/equipmentProficiency'
import { acquireBodyScrollLock } from '../../ui/bodyScrollLock'
import { BottomSheet, Button, SegmentedControl, Text } from '../../ui'
import { useShellMode } from './useShellMode'
import { V2SheetSceneToolbar } from '../v2sheet/V2SheetSceneToolbar'
import type { PlayDeskPanelId } from '../characters/playDeskUi'
import { usePlayDeskRailCap } from '../characters/minimalSheet/usePlayDeskRailCap'

export function V2PlayDeskLayout({ model }: { model: SheetModel }) {
  const shell = useShellMode(undefined, { desk: true })
  const showRail = shell === 'wide' || shell === 'rail'
  const { leftRef, stageRef } = usePlayDeskRailCap(showRail)
  const [abilitiesSheetOpen, setAbilitiesSheetOpen] = useState(false)

  useEffect(() => {
    if (!model.ownershipOpen) return
    const release = acquireBodyScrollLock()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') model.setOwnershipOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      release()
    }
  }, [model.ownershipOpen, model.setOwnershipOpen])

  const mode = model.draft.sheetUi.deskMode
  const skillMode = mode === 'combat' || mode === 'explore' || mode === 'social' ? mode : null

  return (
    <div className={`v2-sheet-desk v2-sheet-desk--${shell}`} data-v2-sheet>
      <TurnEconomyDeskHost model={model}>
        <div className="v2-sheet-desk__hero">
          <PlayDeskTop model={model} />
        </div>

        <div className="v2-sheet-desk__body">
          {showRail ? (
            <aside
              className="v2-sheet-desk__rail"
              ref={(node) => {
                leftRef.current = node
              }}
            >
              {model.abilityColumn}
              <div className="v2-sheet-desk__rail-foot">
                {model.passivesCompact}
                <OwnershipSummary
                  armor={model.draft.identity.armor}
                  weapons={model.draft.identity.weapons}
                  tools={model.draft.identity.tools}
                  languages={model.draft.identity.languages}
                  onOpen={() => model.setOwnershipOpen(true)}
                />
                {model.showOnboardingChecklist ? <OnboardingChecklist compact /> : null}
              </div>
            </aside>
          ) : null}

          <V2SheetStage
            stageRef={stageRef}
            model={model}
            skillMode={skillMode}
            onOpenAbilities={() => setAbilitiesSheetOpen(true)}
          />
        </div>

        {!showRail ? (
          <BottomSheet
            open={abilitiesSheetOpen}
            title="Характеристики"
            onClose={() => setAbilitiesSheetOpen(false)}
            maxHeightRatio={0.92}
          >
            {model.abilityColumn}
            {model.passivesCompact}
            <OwnershipSummary
              armor={model.draft.identity.armor}
              weapons={model.draft.identity.weapons}
              tools={model.draft.identity.tools}
              languages={model.draft.identity.languages}
              onOpen={() => {
                setAbilitiesSheetOpen(false)
                model.setOwnershipOpen(true)
              }}
            />
          </BottomSheet>
        ) : null}

        {model.sceneIntroEnabled ? (
          <SceneIntroCard
            mode={mode}
            enabled={Boolean(model.sceneIntroEnabled)}
            blocked={Boolean(model.sceneIntroBlocked)}
            seen={model.sceneIntroSeen ?? []}
            onDismiss={(id) => model.onSceneIntroSeen?.(id)}
          />
        ) : null}

        {model.ownershipOpen ? (
          <BottomSheet
            open={model.ownershipOpen}
            title="Владения"
            onClose={() => model.setOwnershipOpen(false)}
            maxHeightRatio={0.9}
          >
            <EquipmentProficienciesPanel
              armor={model.draft.identity.armor}
              weapons={model.draft.identity.weapons}
              onChange={(patch) => {
                let dropped = 0
                model.setDraft((prev) => {
                  const nextArmor = patch.armor ?? prev.identity.armor
                  const nextWeapons = patch.weapons ?? prev.identity.weapons
                  let items = prev.inventory.items
                  if (patch.armor) {
                    items = items.map((item) => {
                      if (
                        item.equipped &&
                        item.armor_kind !== 'none' &&
                        !canWearArmor(item.armor_kind, nextArmor)
                      ) {
                        dropped += 1
                        return { ...item, equipped: false }
                      }
                      return item
                    })
                  }
                  return {
                    ...prev,
                    identity: { ...prev.identity, armor: nextArmor, weapons: nextWeapons },
                    inventory: { ...prev.inventory, items },
                    weapons: syncAttacksHeldFromInventory(prev.weapons, items),
                  }
                })
                if (dropped > 0) {
                  model.onToast(
                    dropped === 1 ? 'Доспех снят — нет владения' : `Снято без владения: ${dropped}`,
                  )
                }
              }}
            />
            <LanguagesToolsPanel
              languages={model.draft.identity.languages}
              tools={model.draft.identity.tools}
              onChange={(patch) => model.patchIdentity(patch)}
              onRollTool={model.rollModeTool}
            />
          </BottomSheet>
        ) : null}

        <SheetDialogsRolls model={model} />
        <SheetDialogsResources model={model} />
        <SheetDialogsSetup model={model} />
      </TurnEconomyDeskHost>
    </div>
  )
}

function V2SheetStage({
  stageRef,
  model,
  skillMode,
  onOpenAbilities,
}: {
  stageRef: ReturnType<typeof usePlayDeskRailCap>['stageRef']
  model: SheetModel
  skillMode: 'combat' | 'explore' | 'social' | null
  onOpenAbilities: () => void
}) {
  const shell = useShellMode(undefined, { desk: true })
  /** Phone: one column + Атаки|Заклинания. Tablet 768+: two columns via deskSplit (brief). */
  const combatMobile = shell === 'phone' && model.draft.sheetUi.deskMode === 'combat'
  return (
    <div
      className="v2-sheet-desk__stage"
      ref={(node) => {
        stageRef.current = node
      }}
    >
      <V2SheetSceneToolbar model={model} />
      {shell === 'phone' || shell === 'tablet' ? (
        <Button type="button" variant="secondary" onClick={onOpenAbilities}>
          Характеристики
        </Button>
      ) : null}
      <TurnEconomyStrip />
      <PlayDeskHotBar
        conditionNames={model.hotConditionNames}
        exhaustion={model.draft.play.exhaustion}
        concentration={model.draft.play.concentration}
        resources={model.draft.play.resources}
        mobileMoreOverflow={false}
        onOpenConditions={() => model.setHotConditionsOpen(true)}
        onClearConcentration={() => model.clearConcentrationDismissingCompanions(null)}
        onResourceUsedChange={(id, used) => {
          const row = model.draft.play.resources.find((item) => item.id === id)
          if (row && used > row.used && model.openResourceSpendDialog(id)) return
          model.setDraft((prev) => ({
            ...prev,
            play: {
              ...prev.play,
              resources: prev.play.resources.map((item) =>
                item.id === id ? { ...item, used } : item,
              ),
            },
          }))
        }}
      />
      {combatMobile && model.hasMagicSources ? (
        <SegmentedControl<PlayDeskPanelId>
          aria-label="Бой"
          value={model.activePanel}
          onChange={(id) => {
            model.setActivePanel(id)
            if (id === 'spells') model.setMobileSpellSurface('combat')
          }}
          size="sm"
          options={[
            { id: 'attacks', label: 'Атаки' },
            { id: 'spells', label: 'Заклинания' },
          ]}
        />
      ) : null}
      {skillMode ? (
        <PlayDeskSkillStrip
          ariaLabel="Навыки сцены"
          skills={
            shell === 'phone' && skillMode === 'explore'
              ? model.modeSkillChips('explore').slice(0, 3)
              : model.modeSkillChips(skillMode)
          }
          onSkillClick={model.rollModeSkill}
          mobileOverflow={false}
          inlineSkillsRow={shell === 'phone' && skillMode === 'explore'}
        />
      ) : null}
      {model.deskSplit && model.splitSecondary === 'spells' && model.activePanel !== 'spells' ? (
        <Text tone="muted" className="v2-sheet-desk__split-hint">
          Справа — заклинания
        </Text>
      ) : null}
      <SheetIdentityDialog model={model} />
      <V2InnerPlayDesk model={model} />
      {model.error ? (
        <div className="v2-sheet-desk__save-error" role="alert">
          <Text tone="danger">{model.error}</Text>
          {model.character.can_edit !== false ? (
            <Button
              type="button"
              variant="secondary"
              disabled={model.saveStatus === 'saving' || model.reloading}
              onClick={() => void model.persistDraft?.({ quiet: false })}
            >
              Повторить
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="v2-sheet-desk__autosave">
        <Text
          tone={model.error || model.saveStatus === 'error' ? 'danger' : 'muted'}
          className={
            model.saveStatus === 'saving' || model.saveStatus === 'dirty'
              ? 'sheet-autosave sheet-autosave--busy'
              : 'sheet-autosave'
          }
        >
          {model.character.can_edit === false
            ? 'Только просмотр'
            : model.reloading
              ? 'Обновляем…'
              : model.saveStatus === 'saving'
                ? 'Сохраняем…'
                : model.saveStatus === 'dirty'
                  ? 'Сохраним через мгновение…'
                  : model.error || model.saveStatus === 'error'
                    ? 'Не сохранено'
                    : 'Сохранено'}
        </Text>
        <Text tone="muted">
          Редакция {model.baseCharacter.rules_edition} · v{model.sheetVersion}
        </Text>
      </div>
    </div>
  )
}

function V2InnerPlayDesk({ model }: { model: SheetModel }) {
  const shell = useShellMode(undefined, { desk: true })
  const playDeskClass = [
    'play-desk',
    'v2-inner-play-desk',
    shell === 'phone' ? 'play-desk--mobile' : 'play-desk--wide',
    model.deskSplit && shell !== 'phone' ? 'play-desk--split' : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className="v2-sheet-desk__scenes" data-v2-scene-kit>
      <div className={playDeskClass}>
        <PlayDeskScenes model={model} />
      </div>
    </div>
  )
}