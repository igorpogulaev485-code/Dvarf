import { usesHeroicInspiration } from '../../shared/dnd/heroicInspiration'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { SheetChip, SheetSceneTabs } from '../../ui/v2/SheetKit'
import { RAIL_USAGE_HINT } from '../characters/AbilitySkillsColumn'
import type { SheetModel } from '../characters/minimalSheet/sheetModel'
import { MODE_DEFAULT_PANEL, MODE_HINT, modeUsesSpellSplit, type PlayDeskMode } from '../characters/playDeskUi'
import { ABILITY_KEYS } from '../characters/sheetTypes'
import { useTurnEconomy } from '../characters/TurnEconomyContext'
import { openDiceJournal } from '../diceRoller'
import { HoverTipCard, SCENE_TIPS } from '../onboarding'
import { TURN_TIPS } from '../onboarding/valueTips.ru'

const V2_SCENES: { id: PlayDeskMode; label: string; short: string }[] = [
  { id: 'combat', label: 'Бой', short: 'Бой' },
  { id: 'explore', label: 'Исследование', short: 'Исслед.' },
  { id: 'social', label: 'Общение', short: 'Общение' },
  { id: 'companions', label: 'Напарники', short: 'Напарн.' },
  { id: 'features', label: 'Умения', short: 'Умения' },
]

const ROLL_MODES = [
  { id: 'normal', label: 'норм' },
  { id: 'advantage', label: 'преим.' },
  { id: 'disadvantage', label: 'помеха' },
] as const

function Scenes({ model, device }: { model: SheetModel; device: 'desktop' | 'phone' }) {
  return (
    <SheetSceneTabs
      items={V2_SCENES}
      value={model.draft.sheetUi.deskMode}
      device={device}
      onChange={(id) => model.setDeskMode(id)}
      tip={model.showValueTips ? (id) => <HoverTipCard tip={SCENE_TIPS[id]} /> : undefined}
    />
  )
}

function RollMode({ model, phone = false }: { model: SheetModel; phone?: boolean }) {
  return (
    <SegmentedControl
      aria-label="Преимущество / помеха"
      size={phone ? 'phone' : 'toolbar'}
      options={[...ROLL_MODES]}
      value={model.deskRollMode}
      onChange={(mode) => model.setDeskRollMode(mode)}
    />
  )
}

function RollExtras({ model, phone = false }: { model: SheetModel; phone?: boolean }) {
  const size = phone ? 'roll' : 'md'
  const on = phone ? 'on' : 'accent'
  const luck = typeof model.luckyPointsRemaining === 'function' ? model.luckyPointsRemaining() : 0
  const heroic = usesHeroicInspiration(model.baseCharacter?.rules_edition ?? model.rulesEdition)
  const rolls = model.draft.sheetUi.rollHistory.length
  return (
    <>
      {luck > 0 ? (
        <SheetChip
          size={size}
          tone={model.luckyRollArmed ? on : 'default'}
          aria-pressed={Boolean(model.luckyRollArmed)}
          title="Везунчик: лишняя к20, выбрать любую"
          onClick={() => model.setLuckyRollArmed?.(!model.luckyRollArmed)}
        >
          удача {luck}
        </SheetChip>
      ) : null}
      {heroic ? (
        model.draft.inspiration ? (
          <SheetChip
            size={size}
            tone={on}
            data-testid="heroic-inspiration-status"
            aria-pressed
            title="Героическое вдохновение: после броска можно перебросить любой кубик. Не бардовское."
            onClick={() =>
              model.onToast?.(
                'Героическое вдохновение: после броска появится кнопка переброса. Передача — если уже есть и выдали второе.',
              )
            }
          >
            героич.
          </SheetChip>
        ) : null
      ) : model.draft.inspiration || model.inspirationRollArmed ? (
        <SheetChip
          size={size}
          tone={model.inspirationRollArmed ? on : 'default'}
          aria-pressed={Boolean(model.inspirationRollArmed)}
          title="Потратить вдохновение: преимущество на один бросок атаки, проверки или спаса"
          onClick={() => {
            if (model.inspirationRollArmed) {
              model.setInspirationRollArmed?.(false)
              return
            }
            if (!model.draft.inspiration) {
              model.onToast?.('Нет вдохновения')
              return
            }
            if (model.deskRollMode === 'advantage') {
              model.onToast?.('Уже есть преимущество')
              return
            }
            model.setInspirationRollArmed?.(true)
          }}
        >
          вдохн.
        </SheetChip>
      ) : null}
      <SheetChip size={size} title="История бросков на этом листе" onClick={() => openDiceJournal(model.character.id)}>
        броски{rolls > 0 ? ` ${Math.min(rolls, 99)}` : ''}
      </SheetChip>
    </>
  )
}

/** TurnControls 44:695. */
function TurnControls({ model, phone = false }: { model: SheetModel; phone?: boolean }) {
  const te = useTurnEconomy()
  if (!te) return null
  const showBegin = !te.combatActive || te.yourTurn
  const beginLabel = te.combatActive ? 'Начало хода' : 'Новый ход'
  const beginTitle = te.combatActive
    ? 'Сбросить отметки действия / бонусного / реакции'
    : 'Сбросить отметки хода (действие, бонусное, реакция…)'
  const diceTitle = te.diceLockedByMaster
    ? 'Кубики на столе: включено мастером'
    : te.diceOnTable
      ? 'Кубики на столе: вкл — клик выключить'
      : 'Кубики на столе: выкл — клик включить (Попал/Промах или своё число)'
  const tip = model.showValueTips ? <HoverTipCard tip={TURN_TIPS.newTurn} /> : null
  const tipClass = tip ? ' has-onboarding-tip' : ''
  const toggleDice = () => te.setPersonalDiceOnTable(!te.diceOnTable)

  if (phone) {
    return (
      <>
        {showBegin ? (
          <SheetChip size="roll" className={tipClass.trim()} title={beginTitle} onClick={() => te.beginMyTurn()}>
            {beginLabel}
            {tip}
          </SheetChip>
        ) : null}
        <SheetChip
          size="roll"
          tone={te.diceOnTable ? 'on' : 'default'}
          role="checkbox"
          aria-checked={te.diceOnTable}
          disabled={te.diceLockedByMaster}
          title={diceTitle}
          onClick={toggleDice}
        >
          <span className="ui-sheet-check" aria-hidden="true" />
          Кубики на столе{te.diceLockedByMaster ? ' · мастер' : ''}
        </SheetChip>
      </>
    )
  }

  return (
    <div className="ui-sheet-turn" role="group" aria-label="Ход и кубики">
      {showBegin ? (
        <button type="button" className={`ui-sheet-turn__btn${tipClass}`} title={beginTitle} onClick={() => te.beginMyTurn()}>
          {beginLabel}
          {tip}
        </button>
      ) : null}
      <button
        type="button"
        role="checkbox"
        aria-checked={te.diceOnTable}
        aria-label={te.diceOnTable ? 'Кубики на столе: включено' : 'Кубики на столе: выключено'}
        disabled={te.diceLockedByMaster}
        className={`ui-sheet-turn__btn${te.diceOnTable ? ' is-on' : ''}`}
        title={diceTitle}
        onClick={toggleDice}
      >
        <span className="ui-sheet-turn__mark" aria-hidden="true" />
        кубики{te.diceLockedByMaster ? ' · мастер' : ''}
      </button>
    </div>
  )
}

/** Ярлык к трекеру хода в сцене «Бой». */
function focusTurnTracker(model: SheetModel) {
  if (model.draft.sheetUi.deskMode !== 'combat') model.setDeskMode('combat')
  model.setActivePanel('attacks')
  model.setMobileSpellSurface('combat')
  model.setSpellsSettingsOpen(false)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const tracker = document.querySelector<HTMLElement>('.play-desk-turn-actions-wrap')
      if (!tracker) return
      tracker.scrollIntoView({ block: 'center', behavior: 'smooth' })
      tracker.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    }),
  )
}

export function V2SheetToolbar({ model, saveNote }: { model: SheetModel; saveNote?: string | null }) {
  const mode: PlayDeskMode = model.draft.sheetUi.deskMode
  const help = saveNote
    ? `${RAIL_USAGE_HINT}\n\n${saveNote}. Включите преимущество на броске, если спасбросок подходит.`
    : RAIL_USAGE_HINT
  return (
    <div className="v2-sheet-bar" role="toolbar" aria-label="Инструменты листа">
      <SheetChip
        aria-label="Свернуть все характеристики"
        onClick={() => model.patchSheetUi({ collapsedAbilities: [...ABILITY_KEYS] })}
      >
        Свернуть все
      </SheetChip>
      <SheetChip
        aria-label="Развернуть все характеристики"
        onClick={() => model.patchSheetUi({ collapsedAbilities: [] })}
      >
        Развернуть все
      </SheetChip>
      <SheetChip className="ui-sheet-chip--round" title={help} aria-label={help} onClick={() => model.onToast?.(RAIL_USAGE_HINT)}>
        ?
      </SheetChip>
      <Scenes model={model} device="desktop" />
      <RollMode model={model} />
      <RollExtras model={model} />
      <TurnControls model={model} />
      <SheetChip title="Перейти к трекеру хода в сцене «Бой»" onClick={() => focusTurnTracker(model)}>
        действ.
      </SheetChip>
      {modeUsesSpellSplit(mode) ? (
        <SheetChip
          tone={model.deskSplit ? 'accent' : model.prominentFeatMagic ? 'on' : 'default'}
          aria-pressed={Boolean(model.deskSplit)}
          title={
            model.deskSplit
              ? `${MODE_HINT[mode]} · Скрыть магию — основная панель на всю ширину`
              : model.prominentFeatMagic
                ? `${MODE_HINT[mode]} · Заклинания черты справа — нажмите «магия»`
                : model.hasMagicSources
                  ? `${MODE_HINT[mode]} · Показать магию справа рядом с панелью`
                  : `${MODE_HINT[mode]} · Показать панель магии (у персонажа нет источников магии)`
          }
          onClick={() => model.patchSheetUi({ deskSplit: !model.draft.sheetUi.deskSplit })}
        >
          магия
        </SheetChip>
      ) : null}
    </div>
  )
}

export function V2SheetPhoneNav({ model }: { model: SheetModel }) {
  const mode: PlayDeskMode = model.draft.sheetUi.deskMode
  const scene = V2_SCENES.find((item) => item.id === mode) ?? V2_SCENES[0]!
  const magicOn = model.activePanel === 'spells'
  return (
    <>
      <Scenes model={model} device="phone" />
      <div className="v2-sheet-scene" data-onboarding="actions">
        <h2 className="v2-sheet-scene__title">{scene.label}</h2>
        {modeUsesSpellSplit(mode) ? (
          <div className="v2-sheet-scene__chips">
            <SheetChip
              size="scene"
              tone={magicOn ? 'on' : 'default'}
              aria-pressed={magicOn}
              onClick={() => {
                model.setActivePanel(magicOn ? MODE_DEFAULT_PANEL[mode] : 'spells')
                model.setMobileSpellSurface('combat')
                model.setSpellsSettingsOpen(false)
              }}
            >
              магия
            </SheetChip>
            <SheetChip
              size="scene"
              tone={mode === 'combat' && !magicOn ? 'on' : 'default'}
              aria-pressed={mode === 'combat' && !magicOn}
              title="Перейти к трекеру хода в сцене «Бой»"
              onClick={() => focusTurnTracker(model)}
            >
              действ.
            </SheetChip>
          </div>
        ) : null}
      </div>
    </>
  )
}

export function V2SheetPhoneRolls({ model }: { model: SheetModel }) {
  const mode: PlayDeskMode = model.draft.sheetUi.deskMode
  if (mode !== 'combat' && mode !== 'explore' && mode !== 'social') return null
  return (
    <div className="v2-sheet-rolls">
      <RollMode model={model} phone />
      <div className="v2-sheet-rolls__row">
        <RollExtras model={model} phone />
        {mode === 'combat' ? <TurnControls model={model} phone /> : null}
      </div>
    </div>
  )
}
