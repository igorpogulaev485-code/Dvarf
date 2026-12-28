import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import { applyEffectStacking, tickAllEffectsOneRound, type ActiveEffect } from '../../shared/dnd/activeEffects'
import { formatXp } from '../../shared/dnd/experience'
import { formatJumpTitle } from '../../shared/dnd/jumpDistance'
import { DEATH_SAVE_HINT } from '../../shared/dnd/o09DeathInspirationAmmo'
import { coinsToGp, formatCoinBreakdown, formatGpCompact, formatGpExact } from '../../shared/dnd/weight'
import {
  SheetAbilityPeek,
  SheetAvatar,
  SheetChip,
  SheetDeathSaves,
  SheetHpTile,
  SheetIcon,
  SheetMenuItem,
  SheetPopover,
  SheetRollBadge,
  SheetShieldChip,
  SheetTag,
  SheetTool,
  SheetVital,
  SheetVitalChip,
  SheetVitalContent,
  SheetVitalPill,
  SheetXpTrack,
  vitalClass,
} from '../../ui/v2/SheetKit'
import { ActiveEffectsPanel, type EffectChipView } from '../characters/ActiveEffectsPanel'
import type { SheetModel } from '../characters/minimalSheet/sheetModel'
import type { PlayDeskHeaderView } from '../characters/playDeskHeaderView'
import { ABILITY_KEYS, ABILITY_LABELS, abilityModifier, formatModifier } from '../characters/sheetTypes'
import { SpeedModesMenuBody } from '../characters/SpeedModesMenuBody'
import { HoverTipCard, VITAL_TIPS } from '../onboarding'
import type { V2SheetActions } from './v2SheetContext'

const COLLAPSE_KEY = 'dvarf.mobileVitals.collapsed.v2'

type Device = 'desktop' | 'phone'
type TipKey = keyof typeof VITAL_TIPS

function useTips(view: PlayDeskHeaderView) {
  return (key: TipKey, title?: string) => ({
    className: view.showValueTips ? 'has-onboarding-tip' : '',
    title: view.showValueTips ? undefined : title,
    children: view.showValueTips ? <HoverTipCard tip={VITAL_TIPS[key]} /> : null,
  })
}

function classText(chip: PlayDeskHeaderView['classChips'][number]) {
  return chip.subclass ? `${chip.label} · ${chip.subclass}` : chip.label
}

function hpValue(view: PlayDeskHeaderView) {
  return `${view.shownHpCurrent ?? '—'} / ${view.shownHpMax ?? '—'}`
}

function hpLabel(view: PlayDeskHeaderView) {
  return [
    view.showDeath ? 'при смерти' : 'хиты',
    view.hpExhaustNote,
    view.hpTemp > 0 ? `врем. +${view.hpTemp}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function Hp({ view, device }: { view: PlayDeskHeaderView; device: Device }) {
  const tip = useTips(view)
  return (
    <SheetHpTile
      device={device}
      value={hpValue(view)}
      label={hpLabel(view)}
      critical={view.showDeath}
      pulse={view.hpPulse}
      aria-label={`Хиты ${hpValue(view)}. ${hpLabel(view)}`}
      onClick={view.onOpenHp}
      {...tip(
        'hp',
        view.showDeath
          ? 'Хиты ≤ 0 — спасброски от смерти рядом'
          : view.hpTemp > 0
            ? `врем. +${view.hpTemp}`
            : 'Хиты — лечение, урон, кости, смерть',
      )}
    />
  )
}

function Xp({ view, device }: { view: PlayDeskHeaderView; device: Device }) {
  const tip = useTips(view)
  const { xp } = view
  const unit = device === 'phone' ? 'опыта' : 'XP'
  const label =
    xp.nextThreshold == null || xp.remaining == null
      ? `${formatXp(xp.xp)} ${unit} · макс.`
      : `${formatXp(xp.xp)} / ${formatXp(xp.nextThreshold)} ${unit} · ещё ${formatXp(xp.remaining)} до ур. ${xp.level + 1}`
  return (
    <SheetXpTrack
      device={device}
      ratio={xp.ratio}
      label={label}
      milestonesLevel={view.milestones ? view.level : undefined}
      aria-label={
        view.milestones
          ? `Уровень ${view.level}, вехи. Открыть журнал опыта`
          : `Опыт ${formatXp(xp.xp)}. ${label}. Открыть клавиатуру`
      }
      onClick={view.onOpenXp}
      {...tip(
        'xp',
        view.milestones
          ? `Уровень ${view.level} · прогресс по вехам лобби. Нажми для журнала опыта`
          : `Опыт ${formatXp(xp.xp)}. Нажми, чтобы начислить или убавить`,
      )}
    />
  )
}

function Classes({ view }: { view: PlayDeskHeaderView }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(view.classChips.length)
  const key = view.classChips.map(classText).join('|')

  useLayoutEffect(() => {
    const host = hostRef.current
    const measure = measureRef.current
    if (!host || !measure) return
    const fit = () => {
      const widths = Array.from(measure.children, (node) => (node as HTMLElement).offsetWidth)
      const room = host.clientWidth
      const gap = 8
      const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, widths.length - 1)
      if (total <= room) {
        setCount(widths.length)
        return
      }
      let used = 44
      let kept = 0
      for (const w of widths) {
        if (used + w + gap > room) break
        used += w + gap
        kept += 1
      }
      setCount(Math.max(1, kept))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(host)
    return () => ro.disconnect()
  }, [key])

  if (view.classChips.length === 0) return null
  const shown = view.classChips.slice(0, Math.max(1, count))
  const hidden = view.classChips.slice(shown.length)
  return (
    <div className="v2-sheet-head__classes" ref={hostRef} role="list" aria-label="Классы">
      <div className="v2-sheet-head__measure" ref={measureRef} aria-hidden="true">
        {view.classChips.map((chip) => (
          <SheetTag key={chip.id}>{classText(chip)}</SheetTag>
        ))}
      </div>
      {shown.map((chip) => (
        <SheetTag key={chip.id} role="listitem" title={classText(chip)}>
          <span className="v2-sheet-head__class">{classText(chip)}</span>
        </SheetTag>
      ))}
      {hidden.length > 0 ? (
        <SheetPopover
          label="Другие классы"
          triggerClassName="ui-sheet-chip ui-sheet-chip--md ui-sheet-chip--default"
          triggerProps={{ 'aria-label': `Ещё классы: ${hidden.map(classText).join(', ')}` }}
          trigger={`+${hidden.length}`}
        >
          {() => (
            <ul className="v2-sheet-list">
              {hidden.map((chip) => (
                <li key={chip.id}>
                  <b>{chip.label}</b>
                  {chip.subclass ? <span>{chip.subclass}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </SheetPopover>
      ) : null}
    </div>
  )
}

function Speed({ view, device }: { view: PlayDeskHeaderView; device: Device }) {
  const tip = useTips(view)('speed', `${view.speedTitle}. Нажми — все скорости`)
  const face = {
    icon: 'boot' as const,
    value: view.primarySpeed ? view.primarySpeed.value : '—',
    label: view.primarySpeed ? view.primarySpeed.label : 'Скор.',
    device,
  }
  const extra = view.secondarySpeeds
  const wide = device === 'desktop' && extra.length > 0
  const altered = view.editionLabel === '2024' ? view.play.exhaustion >= 1 : view.play.exhaustion >= 2
  const base = altered
    ? [
        view.speed != null ? `ход. ${view.speed}` : null,
        view.climbSpeed != null ? `лаз. ${view.climbSpeed}` : null,
        view.swimSpeed != null ? `плав. ${view.swimSpeed}` : null,
        view.flySpeed != null ? `полёт ${view.flySpeed}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''
  return (
    <SheetPopover
      label="Скорости"
      className="ui-sheet-pop--pad"
      triggerClassName={vitalClass(face, `${wide ? 'ui-sheet-vital--wide' : ''} ${tip.className}`)}
      triggerProps={{
        title: tip.title,
        'aria-label': view.primarySpeed
          ? `Скорость ${view.primarySpeed.value} фт. Открыть список скоростей`
          : 'Скорость не задана. Открыть список скоростей',
      }}
      trigger={
        <>
          <SheetVitalContent {...face} />
          {wide ? (
            <span className="ui-sheet-vital__tags">
              {extra.map((mode) => (
                <span key={mode.key}>
                  {mode.label} {mode.value}
                </span>
              ))}
            </span>
          ) : null}
          {device === 'phone' && extra.length > 0 ? (
            <span className="ui-sheet-vital__badge">+{extra.length}</span>
          ) : null}
          {tip.children}
        </>
      }
    >
      {(close) => (
        <SpeedModesMenuBody
          walkFt={view.shownSpeed}
          climbSpeed={view.climbSpeed}
          swimSpeed={view.swimSpeed}
          flySpeed={view.flySpeed}
          flyBlockedNote={view.flyBlockedNote}
          withoutExhaustionLine={base ? `без истощения: ${base}` : null}
          speedExhaustNote={view.speedExhaustNote}
          onAltSpeedChange={view.onAltSpeedChange}
          onOpenBreakdown={
            view.onOpenSpeed
              ? () => {
                  close()
                  view.onOpenSpeed?.()
                }
              : undefined
          }
          hostDetailsClass="v2-sheet-speed"
        />
      )}
    </SheetPopover>
  )
}

function Vitals({ view, device }: { view: PlayDeskHeaderView; device: Device }) {
  const tip = useTips(view)
  const phone = device === 'phone'
  const form = view.formVitalLabel ? ` (${view.formVitalLabel})` : ''
  const shield = view.onToggleShield ? (
    <SheetShieldChip
      device={device}
      on={view.shieldInHand}
      disabled={!view.shieldAvailable && !view.shieldInHand}
      aria-label={view.shieldInHand ? 'Убрать щит из руки' : 'Взять щит в руку'}
      title={
        view.shieldInHand
          ? 'Щит в руке — нажми, чтобы убрать (КД −бонус щита)'
          : view.shieldAvailable
            ? 'Взять щит в руку — КД с бонусом щита'
            : 'Нет щита в инвентаре'
      }
      onClick={view.onToggleShield}
    />
  ) : null
  const acTip = tip('ac', `Класс доспеха ${view.autoAc}${form}. ${view.acHint}. Нажми — разборка и бонусы`)
  const initTip = tip('initiative', `${formatModifier(view.initiative)} инициатива. Нажми — разборка и бонусы`)
  return (
    <>
      <SheetVital
        device={device}
        icon="shield"
        value={view.autoAc}
        label={phone || !shield ? 'КД' : undefined}
        accent={view.shieldInHand}
        onClick={view.onOpenAc}
        foot={phone ? undefined : shield}
        corner={phone ? shield : undefined}
        aria-label={`Класс доспеха ${view.autoAc}${form}. Открыть разборку`}
        {...acTip}
        className={`ui-sheet-vital--ac ${acTip.className}`}
      />
      <Speed view={view} device={device} />
      {view.jumpLongFt != null && view.jumpHighFt != null ? (
        <SheetVital
          device={device}
          icon="jump"
          value={`${view.jumpLongFt} / ${view.jumpHighFt}`}
          label="Прыжок"
          aria-label={`Прыжок: в длину ${view.jumpLongFt} фт, в высоту ${view.jumpHighFt} фт`}
          {...tip('jump', formatJumpTitle({ longFt: view.jumpLongFt, highFt: view.jumpHighFt }))}
        />
      ) : null}
      <SheetVital
        device={device}
        icon="bolt"
        value={formatModifier(view.initiative)}
        label="Иниц."
        onClick={view.onOpenInitiative ?? view.onInitiativeRoll}
        aria-label={`Инициатива ${formatModifier(view.initiative)}. Открыть разборку`}
        corner={
          view.onOpenInitiative && view.onInitiativeRoll ? (
            <SheetRollBadge
              device={device}
              aria-label="Бросок инициативы"
              title="Бросок инициативы"
              onClick={view.onInitiativeRoll}
            />
          ) : undefined
        }
        {...initTip}
      />
      <SheetVital
        device={device}
        icon="badge"
        value={formatModifier(view.proficiencyBonus)}
        label="БМ"
        aria-label={`Бонус мастерства ${formatModifier(view.proficiencyBonus)}`}
        {...tip('proficiency', 'Бонус мастерства (от уровня)')}
      />
    </>
  )
}

function StatusChips({ view, device }: { view: PlayDeskHeaderView; device: Device }) {
  const tip = useTips(view)
  const heroic = view.editionLabel === '2024'
  const exhaustion = view.play.exhaustion
  return (
    <div className="v2-sheet-head__status">
      <SheetVitalChip
        device={device}
        icon="spark"
        label={heroic ? 'Г.вдохн.' : 'Вдохн.'}
        value={device === 'phone' ? undefined : view.inspiration ? '●' : '○'}
        tone={view.inspiration ? 'on' : undefined}
        aria-pressed={view.inspiration}
        aria-label={heroic ? 'Героическое вдохновение' : 'Вдохновение'}
        onClick={view.onToggleInspiration}
        {...tip(
          'inspiration',
          heroic ? 'Героическое вдохновение — нажми, чтобы переключить' : 'Вдохновение — нажми, чтобы переключить',
        )}
      />
      <SheetVitalChip
        device={device}
        icon="exh"
        label="Истощ."
        value={exhaustion}
        tone={exhaustion > 0 ? 'warn' : undefined}
        aria-label={`Истощение ${exhaustion}`}
        onClick={view.onCycleExhaustion}
        {...tip(
          'exhaustion',
          view.exhaustionStage
            ? `Истощение ${exhaustion}: ${view.exhaustionStage}`
            : 'Истощение — нажми, чтобы изменить уровень (0–6)',
        )}
      />
    </div>
  )
}

function Resources({ view, tall = false }: { view: PlayDeskHeaderView; tall?: boolean }) {
  const tip = useTips(view)
  const gp = coinsToGp(view.coins)
  return (
    <>
      <SheetVitalPill
        icon="coin"
        tall={tall}
        label={`${formatGpCompact(gp)} зм`}
        aria-label={`${formatGpExact(gp)} зм — кошелёк`}
        onClick={view.onOpenCoins}
        {...tip('coins', `Кошелёк: ${formatGpExact(gp)} зм · ${formatCoinBreakdown(view.coins)}`)}
      />
      <SheetVitalPill icon="rest" tall={tall} label="Отдых" onClick={view.onOpenRest} {...tip('rest', 'Отдых')} />
    </>
  )
}

function Death({ view, device }: { view: PlayDeskHeaderView; device: Device }) {
  if (!view.showDeath) return null
  return (
    <SheetDeathSaves
      device={device}
      successes={view.play.deathSuccesses}
      fails={view.play.deathFails}
      hint={DEATH_SAVE_HINT}
      onToggle={view.onToggleDying}
      onSuccesses={view.onDeathSuccesses}
      onFails={view.onDeathFails}
      onRoll={view.onRollDeathSave}
    />
  )
}

function EffectChip({ chip }: { chip: EffectChipView }) {
  const face = displayDiceNotation(chip.face)
  const details = chip.details.map(displayDiceNotation)
  const hasMore = details.length > 0 || chip.actions.length > 0 || Boolean(chip.onHeroismTurnStart)
  return (
    <span className={`ui-sheet-effect${chip.inactive ? ' is-inactive' : ''}`} role="listitem">
      {hasMore ? (
        <SheetPopover
          label={face}
          className="ui-sheet-pop--pad"
          triggerClassName="ui-sheet-effect__face"
          triggerProps={{ title: details.join(' · ') || face }}
          trigger={face}
        >
          {(close) => (
            <div className="v2-sheet-effect">
              {details.map((line) => (
                <p key={line}>{line}</p>
              ))}
              {chip.actions.length > 0 ? <div className="v2-sheet-effect__actions">{chip.actions}</div> : null}
              {chip.onHeroismTurnStart ? (
                <SheetMenuItem
                  onClick={() => {
                    chip.onHeroismTurnStart?.()
                    close()
                  }}
                >
                  Выдать вр. хиты (начало хода)
                </SheetMenuItem>
              ) : null}
            </div>
          )}
        </SheetPopover>
      ) : (
        <span className="ui-sheet-effect__face">{face}</span>
      )}
      <button type="button" className="ui-sheet-effect__x" aria-label={chip.dismissLabel} onClick={chip.onDismiss}>
        ×
      </button>
    </span>
  )
}

function renderEffect(chip: EffectChipView) {
  return <EffectChip chip={chip} />
}

function Effects({ model, view, device }: { model: SheetModel; view: PlayDeskHeaderView; device: Device }) {
  const phone = device === 'phone'
  const effects: ActiveEffect[] = model.draft.play.effects ?? []
  const rows = applyEffectStacking(effects)
  const conditions: string[] = [
    ...(model.hotConditionNames ?? []),
    ...(view.play.exhaustion > 0 ? [`Истощение ${view.play.exhaustion}`] : []),
  ]
  const companions = model.dockCompanions
  const notes = [
    view.formVitalLabel ? `КД и скорость: ${view.formVitalLabel}` : null,
    view.flyBlockedNote,
    view.exhaustionStage ? `Истощение ${view.play.exhaustion}: ${view.exhaustionStage}` : null,
  ].filter(Boolean) as string[]

  return (
    <div className="v2-sheet-head__effects" data-onboarding="sheet-effects">
      {rows.length === 0 ? <span className="v2-sheet-head__none">Нет активных эффектов</span> : null}
      {rows.length > 0 ? (
        <span className="v2-sheet-head__effect-list" role="list" aria-label="Активные эффекты">
          <ActiveEffectsPanel
            effects={effects}
            onChange={(next) => model.applyEffectsChange?.(next)}
            onToast={model.onToast}
            onHeroismTurnStart={() => model.applyHeroismTurnStart?.()}
            renderChip={renderEffect}
          />
        </span>
      ) : null}
      <SheetChip
        size={phone ? 'effect' : 'sm'}
        tone={conditions.length > 0 ? 'on' : 'default'}
        icon={phone ? 'cond' : undefined}
        title={conditions.length > 0 ? conditions.join(', ') : 'Состояния и концентрация — открыть'}
        onClick={() => model.setHotConditionsOpen(true)}
      >
        Состояния{conditions.length > 0 ? ` ${conditions.length}` : ''}
      </SheetChip>
      {companions.length > 0 ? (
        <SheetChip
          size={phone ? 'effect' : 'sm'}
          tone={phone ? 'on' : 'default'}
          title={companions.map((row) => row.name || 'Без имени').join(', ')}
          onClick={() => {
            model.setDeskMode('companions')
            model.setActivePanel('companions')
          }}
        >
          Напарники {companions.length}
        </SheetChip>
      ) : null}
      {notes.map((note) => (
        <span key={note} className="v2-sheet-head__note" role="note">
          {note}
        </span>
      ))}
      {phone ? null : <Death view={view} device="desktop" />}
      {phone && rows.length === 0 ? null : (
        <SheetChip
          size={phone ? 'effect' : 'sm'}
          tone={phone ? 'default' : 'plain'}
          className={phone ? '' : 'v2-sheet-head__round'}
          disabled={rows.length === 0}
          title="Таймеры эффектов −1 раунд, истёкшие снимаются"
          aria-label="Следующий раунд — таймеры эффектов −1"
          onClick={() => {
            const next = tickAllEffectsOneRound(rows)
            model.applyEffectsChange?.(next)
            model.onToast?.(next.length < rows.length ? 'Раунд: часть эффектов истекла' : 'Раунд: таймеры эффектов −1')
          }}
        >
          Следующий раунд
        </SheetChip>
      )}
    </div>
  )
}

function DesktopHeader({ model, view }: { model: SheetModel; view: PlayDeskHeaderView }) {
  const meta = [view.raceLabel, view.alignmentLabel, view.editionLabel].filter(Boolean).join(' · ')
  return (
    <header className="v2-sheet-head" aria-label="Шапка листа" data-onboarding="combat-header">
      <div className="v2-sheet-head__top">
        <div className="v2-sheet-head__who">
          <SheetAvatar name={view.name} src={model.baseCharacter.avatar_url} onClick={view.onOpenIdentity} />
          <div className="v2-sheet-head__main">
            <h1 className="v2-sheet-head__name">
              <button type="button" title={view.name || undefined} onClick={view.onOpenIdentity}>
                {view.name || 'Без имени'}
              </button>
            </h1>
            <div className="v2-sheet-head__meta">
              <button
                type="button"
                aria-label="Основное: имя, раса, мировоззрение, предыстория"
                title={view.alignmentHint || meta}
                onClick={view.onOpenIdentity}
              >
                Основное
              </button>
              <span title={`Редакция ${view.editionLabel}`}>{meta}</span>
            </div>
            <Classes view={view} />
            <Xp view={view} device="desktop" />
          </div>
        </div>
        <div className="v2-sheet-head__vitals" data-onboarding="combat-vitals">
          <Vitals view={view} device="desktop" />
          <StatusChips view={view} device="desktop" />
        </div>
        <div className="v2-sheet-head__res" data-onboarding="combat-vitals">
          <div className="v2-sheet-head__stack">
            <Resources view={view} />
          </div>
          <Hp view={view} device="desktop" />
        </div>
      </div>
      <Effects model={model} view={view} device="desktop" />
    </header>
  )
}

function readCollapsed(): boolean {
  try {
    const raw = localStorage.getItem(COLLAPSE_KEY)
    return raw === null ? true : raw === '1'
  } catch {
    return true
  }
}

function MoreMenu({ actions, wide = false }: { actions: V2SheetActions; wide?: boolean }) {
  return (
    <SheetPopover
      label="Ещё действия"
      align="end"
      triggerClassName={`ui-sheet-tool${wide ? ' ui-sheet-tool--wide' : ''}`}
      triggerProps={{ 'aria-label': 'Ещё действия' }}
      trigger={<SheetIcon name="more" size={18} />}
    >
      {(close) => (
        <>
          <SheetMenuItem
            data-onboarding="classic"
            onClick={() => {
              close()
              actions.onClassic()
            }}
          >
            {actions.classicLabel}
          </SheetMenuItem>
          <SheetMenuItem
            onClick={() => {
              close()
              actions.onLobby()
            }}
          >
            В лобби
          </SheetMenuItem>
        </>
      )}
    </SheetPopover>
  )
}

function PhoneHeader({
  model,
  view,
  actions,
}: {
  model: SheetModel
  view: PlayDeskHeaderView
  actions: V2SheetActions
}) {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const tip = useTips(view)
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [collapsed])

  const name = view.name || 'Без имени'
  const avatar = (
    <SheetAvatar size="phone" name={view.name} src={model.baseCharacter.avatar_url} onClick={view.onOpenIdentity} />
  )
  const openAbilities = () => model.setMobileAbilitiesOpen(true)
  const help = (wide: boolean) => (
    <SheetTool icon="help" wide={wide} aria-label="Справка" data-onboarding="help" onClick={actions.onHelp} />
  )

  if (collapsed) {
    const hpTip = tip('hp')
    return (
      <header
        className={`v2-sheet-phead v2-sheet-phead--collapsed${view.showDeath ? ' is-dying' : ''}`}
        aria-label="Шапка листа"
        data-onboarding="combat-header"
      >
        {avatar}
        <div className="v2-sheet-phead__brief" data-onboarding="combat-vitals">
          <h1 className="v2-sheet-phead__name">
            <button type="button" aria-label={`Основное: ${name}`} onClick={view.onOpenIdentity}>
              {name}
            </button>
          </h1>
          <button
            type="button"
            className={`v2-sheet-phead__hp ${hpTip.className}`.trim()}
            aria-label={
              view.showDeath
                ? `Хиты ${hpValue(view)}. При смерти: успехи ${view.play.deathSuccesses}, провалы ${view.play.deathFails}`
                : `Хиты ${hpValue(view)}`
            }
            onClick={view.onOpenHp}
          >
            {view.showDeath ? <SheetIcon name="skull" /> : null}
            {hpValue(view)}
            {view.showDeath ? (
              <span className="v2-sheet-phead__marks">
                {view.play.deathSuccesses} / {view.play.deathFails}
              </span>
            ) : null}
            {hpTip.children}
          </button>
        </div>
        <div className="v2-sheet-phead__tools">
          <SheetTool icon="abilities" aria-label="Характеристики" data-onboarding="abilities" onClick={openAbilities} />
          {help(false)}
          <MoreMenu actions={actions} />
          <SheetTool icon="expand" aria-label="Развернуть шапку" aria-expanded={false} onClick={() => setCollapsed(false)} />
        </div>
      </header>
    )
  }

  const multi = view.classChips.length > 1
  const join = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ')
  const rest = [
    view.alignmentLabel,
    view.alignmentHint ? 'уточните мировоззрение' : null,
    `ур.\u00a0${view.level}`,
    view.editionLabel,
  ]
  const metaLines = multi
    ? [join([view.raceLabel, ...rest]), ...view.classChips.map(classText)]
    : [join([view.raceLabel, ...view.classChips.map(classText), ...rest])]
  const abilities = ABILITY_KEYS.map((key) => ({
    id: key,
    label: ABILITY_LABELS[key],
    value: formatModifier(abilityModifier(model.effectiveAbilities[key] ?? 10)),
  }))

  return (
    <header className="v2-sheet-phead" aria-label="Шапка листа" data-onboarding="combat-header">
      <div className="v2-sheet-phead__who">
        <div className="v2-sheet-phead__title">
          <h1 className="v2-sheet-phead__name">
            <button type="button" aria-label={`Основное: ${name}`} onClick={view.onOpenIdentity}>
              <small>Основное</small>
              {name}
            </button>
          </h1>
          <div className="v2-sheet-phead__tools">
            {help(true)}
            <MoreMenu actions={actions} wide />
          </div>
        </div>
        <div className="v2-sheet-phead__id">
          {avatar}
          <p className="v2-sheet-phead__meta" title={`Редакция ${view.editionLabel}`}>
            {metaLines.map((line, index) => (
              <span key={index} className={multi && index > 0 ? 'is-class' : undefined}>
                {line}
              </span>
            ))}
          </p>
          <StatusChips view={view} device="phone" />
        </div>
      </div>
      <Xp view={view} device="phone" />
      <div className="v2-sheet-phead__vitals" data-onboarding="combat-vitals">
        <Vitals view={view} device="phone" />
      </div>
      <div className="v2-sheet-phead__res">
        <Hp view={view} device="phone" />
        <Resources view={view} tall />
      </div>
      <Death view={view} device="phone" />
      <Effects model={model} view={view} device="phone" />
      <div className="v2-sheet-phead__tail">
        <SheetAbilityPeek items={abilities} data-onboarding="abilities" onClick={openAbilities} />
        <button type="button" className="v2-sheet-phead__collapse" aria-expanded onClick={() => setCollapsed(true)}>
          ▴ Свернуть
        </button>
      </div>
    </header>
  )
}

export function V2SheetHeader({
  model,
  view,
  actions,
}: {
  model: SheetModel
  view: PlayDeskHeaderView
  actions: V2SheetActions
}): ReactNode {
  return model.isPlayDesk ? (
    <DesktopHeader model={model} view={view} />
  ) : (
    <PhoneHeader model={model} view={view} actions={actions} />
  )
}
