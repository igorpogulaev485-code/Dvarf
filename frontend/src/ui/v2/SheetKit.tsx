import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import abilities from '../../assets/v2/sheet/abilities.svg'
import badge from '../../assets/v2/sheet/badge.svg'
import bolt from '../../assets/v2/sheet/bolt.svg'
import boot from '../../assets/v2/sheet/boot.svg'
import coin from '../../assets/v2/sheet/coin.svg'
import cond from '../../assets/v2/sheet/cond.svg'
import exh from '../../assets/v2/sheet/exh.svg'
import expand from '../../assets/v2/sheet/expand.svg'
import help from '../../assets/v2/sheet/help.svg'
import jump from '../../assets/v2/sheet/jump.svg'
import more from '../../assets/v2/sheet/more.svg'
import rest from '../../assets/v2/sheet/rest.svg'
import roll from '../../assets/v2/sheet/roll.svg'
import shield from '../../assets/v2/sheet/shield.svg'
import skull from '../../assets/v2/sheet/skull.svg'
import spark from '../../assets/v2/sheet/spark.svg'
import badgeRaw from '../../assets/v2/sheet/badge.svg?raw'
import bootRaw from '../../assets/v2/sheet/boot.svg?raw'
import jumpRaw from '../../assets/v2/sheet/jump.svg?raw'
import { ShellGlyph } from './ShellKit'

/* Атомы листа v2 (Фигма «Лист персонажа» 14:103). Размеры — в 37-v2-sheet-kit.css. */

const ICONS = { abilities, badge, bolt, boot, coin, cond, exh, expand, help, jump, more, rest, roll, shield, skull, spark }
export type SheetIconName = keyof typeof ICONS

function toneMask(svg: string, drop: string) {
  const kept = svg.replace(new RegExp(`<path[^>]*stroke="${drop}"[^>]*/>`, 'g'), '')
  return `data:image/svg+xml,${encodeURIComponent(kept)}`
}

/* Двухцветные иконки Фигмы: акцентная и чернильная части красятся отдельно. */
const TWO_TONE: Partial<Record<SheetIconName, [string, string]>> = Object.fromEntries(
  ([['badge', badgeRaw], ['boot', bootRaw], ['jump', jumpRaw]] as const).map(([name, svg]) => [
    name,
    [toneMask(svg, '#2D2D2A'), toneMask(svg, '#4E5D34')],
  ]),
)

export function SheetIcon({ name, size = 14 }: { name: SheetIconName; size?: number }) {
  const tones = TWO_TONE[name]
  if (tones) {
    return (
      <span className="ui-sheet-icon ui-sheet-icon--duo" style={{ width: size, height: size }} aria-hidden="true">
        <ShellGlyph src={tones[0]} width={size} />
        <ShellGlyph src={tones[1]} width={size} className="ui-sheet-icon__ink" />
      </span>
    )
  }
  return <ShellGlyph src={ICONS[name]} width={size} className="ui-sheet-icon" />
}

export function sheetInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '·'
  return words
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('')
}

/** SheetAvatar 44:614 — Sheet / Phone flat. */
export function SheetAvatar({
  name,
  src,
  size = 'sheet',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  name: string
  src?: string | null
  size?: 'sheet' | 'phone'
}) {
  return (
    <button
      type="button"
      className={`ui-sheet-avatar ui-sheet-avatar--${size}`}
      aria-label={`Аватар: ${name || 'Без имени'}`}
      {...props}
    >
      {src ? <img src={src} alt="" /> : sheetInitials(name)}
    </button>
  )
}

type ChipTone = 'default' | 'accent' | 'plain' | 'on' | 'warn'
type ChipSize = 'md' | 'sm' | 'scene' | 'effect' | 'roll'

function chipClass(size: ChipSize, tone: ChipTone, className: string) {
  return `ui-sheet-chip ui-sheet-chip--${size} ui-sheet-chip--${tone} ${className}`.trim()
}

/** FilterChip 84:807 и MiniChip 84:816. */
export function SheetChip({
  size = 'md',
  tone = 'default',
  icon,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { size?: ChipSize; tone?: ChipTone; icon?: SheetIconName }) {
  return (
    <button type="button" className={chipClass(size, tone, className)} {...props}>
      {icon ? <SheetIcon name={icon} /> : null}
      {children}
    </button>
  )
}

export function SheetTag({
  size = 'md',
  tone = 'default',
  className = '',
  ...props
}: HTMLAttributes<HTMLSpanElement> & { size?: ChipSize; tone?: ChipTone }) {
  return <span className={chipClass(size, tone, className)} {...props} />
}

/** XpTrack 20:73 — Sheet / Phone / Milestones. */
export function SheetXpTrack({
  device = 'desktop',
  ratio,
  label,
  milestonesLevel,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  device?: 'desktop' | 'phone'
  ratio: number
  label: string
  milestonesLevel?: number
}) {
  const fill = Math.round(Math.max(0, Math.min(1, ratio)) * 1000) / 10
  if (milestonesLevel != null) {
    return (
      <button type="button" className={`ui-sheet-xp ui-sheet-xp--milestones ${className}`.trim()} {...props}>
        <b>Ур. {milestonesLevel}</b>
        <span>Уровень по вехам</span>
        {children}
      </button>
    )
  }
  return (
    <button type="button" className={`ui-sheet-xp ui-sheet-xp--${device} ${className}`.trim()} {...props}>
      <span className="ui-sheet-xp__bar" aria-hidden="true">
        <i style={{ width: `${fill}%` }} />
      </span>
      <span className="ui-sheet-xp__label">{label}</span>
      {children}
    </button>
  )
}

export type SheetVitalFace = {
  icon: SheetIconName
  value: ReactNode
  label?: ReactNode
  device?: 'desktop' | 'phone'
  accent?: boolean
}

export function vitalClass({ device = 'desktop', accent }: SheetVitalFace, className = '') {
  return `ui-sheet-vital ui-sheet-vital--${device}${accent ? ' is-accent' : ''} ${className}`.trim()
}

export function SheetVitalContent({ icon, value, label, iconSize = 14 }: SheetVitalFace & { iconSize?: number }) {
  return (
    <span className="ui-sheet-vital__stack">
      <SheetIcon name={icon} size={iconSize} />
      <b className="ui-sheet-vital__value">{value}</b>
      {label ? <span className="ui-sheet-vital__label">{label}</span> : null}
    </span>
  )
}

/** VitalTile 22:196. `corner` — отдельная кнопка поверх плитки. */
export function SheetVital({
  icon,
  value,
  label,
  device = 'desktop',
  accent = false,
  onClick,
  corner,
  foot,
  className = '',
  children,
  ...props
}: SheetVitalFace &
  Omit<HTMLAttributes<HTMLElement>, 'onClick'> & {
    onClick?: () => void
    corner?: ReactNode
    foot?: ReactNode
  }) {
  const face = { icon, value, label, device, accent }
  if (!corner && !foot) {
    return onClick ? (
      <button type="button" className={vitalClass(face, className)} onClick={onClick} {...props}>
        <SheetVitalContent {...face} />
        {children}
      </button>
    ) : (
      <div className={vitalClass(face, className)} {...props}>
        <SheetVitalContent {...face} />
        {children}
      </div>
    )
  }
  const tipped = className.includes('has-onboarding-tip')
  return (
    <div className={vitalClass(face, `${foot ? 'ui-sheet-vital--foot' : ''} ${className.replace('has-onboarding-tip', '')}`)}>
      <button
        type="button"
        className={`ui-sheet-vital__hit${tipped ? ' has-onboarding-tip' : ''}`}
        onClick={onClick}
        {...props}
      >
        <SheetVitalContent {...face} iconSize={foot ? 12.5 : 14} />
        {children}
      </button>
      {foot}
      {corner}
    </div>
  )
}

/** ShieldChip 110:12578. */
export function SheetShieldChip({
  on,
  device = 'desktop',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean; device?: 'desktop' | 'phone' }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`ui-sheet-shield ui-sheet-shield--${device}${on ? ' is-on' : ''}`}
      {...props}
    >
      Щит
    </button>
  )
}

export function SheetRollBadge({
  device = 'desktop',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { device?: 'desktop' | 'phone' }) {
  return (
    <button type="button" className={`ui-sheet-roll ui-sheet-roll--${device}`} {...props}>
      <SheetIcon name="roll" size={device === 'phone' ? 14 : 11} />
    </button>
  )
}

/** VitalChip: «Вдохн.» / «Истощ.». */
export function SheetVitalChip({
  icon,
  label,
  value,
  device = 'desktop',
  tone,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: SheetIconName
  label: string
  value?: ReactNode
  device?: 'desktop' | 'phone'
  tone?: 'on' | 'warn'
}) {
  return (
    <button
      type="button"
      className={`ui-sheet-vchip ui-sheet-vchip--${device}${tone ? ` is-${tone}` : ''} ${className}`.trim()}
      {...props}
    >
      <SheetIcon name={icon} size={device === 'phone' ? 14 : 12.5} />
      <span className="ui-sheet-vchip__label">{label}</span>
      {value != null ? <b className="ui-sheet-vchip__value">{value}</b> : null}
      {children}
    </button>
  )
}

/** VitalPill 44:677 и VitalPill tall 122:2434. */
export function SheetVitalPill({
  icon,
  label,
  tall = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: SheetIconName; label: string; tall?: boolean }) {
  return (
    <button type="button" className={`ui-sheet-vpill${tall ? ' ui-sheet-vpill--tall' : ''} ${className}`.trim()} {...props}>
      <SheetIcon name={icon} size={tall ? 16 : 12.5} />
      <span>{label}</span>
      {children}
    </button>
  )
}

export function SheetHpTile({
  value,
  label,
  device = 'desktop',
  critical = false,
  pulse = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  value: string
  label: string
  device?: 'desktop' | 'phone'
  critical?: boolean
  pulse?: boolean
}) {
  return (
    <button
      type="button"
      className={`ui-sheet-hp ui-sheet-hp--${device}${critical ? ' is-critical' : ''}${pulse ? ' is-pulse' : ''} ${className}`.trim()}
      {...props}
    >
      <b className="ui-sheet-hp__value">{value}</b>
      <span className="ui-sheet-hp__label">{label}</span>
      {children}
    </button>
  )
}

function DeathTrack({
  label,
  value,
  tone,
  onChange,
}: {
  label: string
  value: number
  tone: 'ok' | 'bad'
  onChange: (next: number) => void
}) {
  return (
    <div className="ui-sheet-death__track" role="group" aria-label={label}>
      <span className="ui-sheet-death__name">{label}</span>
      <span className="ui-sheet-death__pips">
        {[0, 1, 2].map((index) => (
          <button
            key={index}
            type="button"
            className={`ui-sheet-death__pip ui-sheet-death__pip--${tone}${index < value ? ' is-on' : ''}`}
            aria-pressed={index < value}
            aria-label={`${label}: ${index + 1} из 3`}
            onClick={() => onChange(index < value ? index : index + 1)}
          />
        ))}
      </span>
    </div>
  )
}

/** DeathSavesBar 269:1273. */
export function SheetDeathSaves({
  device = 'desktop',
  successes,
  fails,
  hint,
  onToggle,
  onSuccesses,
  onFails,
  onRoll,
}: {
  device?: 'desktop' | 'phone'
  successes: number
  fails: number
  hint: string
  onToggle: () => void
  onSuccesses: (next: number) => void
  onFails: (next: number) => void
  onRoll: () => void
}) {
  const phone = device === 'phone'
  const tracks = (
    <>
      <DeathTrack label="Успехи" value={successes} tone="ok" onChange={onSuccesses} />
      {phone ? null : <span className="ui-sheet-death__dot" aria-hidden="true">·</span>}
      <DeathTrack label="Провалы" value={fails} tone="bad" onChange={onFails} />
    </>
  )
  return (
    <div className={`ui-sheet-death ui-sheet-death--${device}`} role="group" aria-label="Спасброски от смерти">
      <button type="button" className="ui-sheet-death__title" title="Переключить состояние «При смерти»" onClick={onToggle}>
        {phone ? <SheetIcon name="skull" size={16} /> : null}
        {phone ? 'При смерти' : 'Спасы от смерти'}
      </button>
      {phone ? (
        <div className="ui-sheet-death__tracks">{tracks}</div>
      ) : (
        <>
          <span className="ui-sheet-death__dot" aria-hidden="true">·</span>
          {tracks}
          <span className="ui-sheet-death__dot" aria-hidden="true">·</span>
        </>
      )}
      <button
        type="button"
        className="ui-sheet-death__roll"
        title={hint}
        aria-label="Спас от смерти"
        onClick={onRoll}
      >
        {phone ? 'Спас от смерти' : 'к20'}
      </button>
    </div>
  )
}

/** SceneTabs 44:659. */
export function SheetSceneTabs<T extends string>({
  items,
  value,
  device = 'desktop',
  onChange,
  tip,
}: {
  items: { id: T; label: string; short: string }[]
  value: T
  device?: 'desktop' | 'phone'
  onChange: (id: T) => void
  tip?: (id: T) => ReactNode
}) {
  return (
    <div
      className={`ui-sheet-scenes ui-sheet-scenes--${device}`}
      role="tablist"
      aria-label="Сцены листа"
      data-onboarding="desk-modes"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          data-desk-mode={item.id}
          aria-selected={item.id === value}
          aria-label={item.label}
          className={`ui-sheet-scenes__tab${item.id === value ? ' is-on' : ''}${tip ? ' has-onboarding-tip' : ''}`}
          onClick={() => onChange(item.id)}
        >
          {device === 'phone' ? item.short : item.label}
          {tip?.(item.id)}
        </button>
      ))}
    </div>
  )
}

/** HeaderTool 45:838. */
export function SheetTool({
  icon,
  wide = false,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: SheetIconName; wide?: boolean }) {
  return (
    <button type="button" className={`ui-sheet-tool${wide ? ' ui-sheet-tool--wide' : ''} ${className}`.trim()} {...props}>
      <SheetIcon name={icon} size={18} />
    </button>
  )
}

/** AbilityPeek 122:2438. */
export function SheetAbilityPeek({
  items,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { items: { id: string; label: string; value: string }[] }) {
  return (
    <button type="button" className="ui-sheet-peek" aria-label="Характеристики" {...props}>
      {items.map((item) => (
        <span key={item.id} className="ui-sheet-peek__item">
          {item.label}
          <b>{item.value}</b>
        </span>
      ))}
    </button>
  )
}

/** ContextMenu 284:1234 — всплывающая панель у кнопки. */
export function SheetPopover({
  trigger,
  triggerClassName,
  triggerProps,
  align = 'start',
  label,
  className = '',
  children,
}: {
  trigger: ReactNode
  triggerClassName: string
  triggerProps?: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'onClick' | 'children'>
  align?: 'start' | 'end'
  label: string
  className?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const anchor = triggerRef.current
      const panel = panelRef.current
      if (!anchor || !panel) return
      const r = anchor.getBoundingClientRect()
      const pad = 8
      const width = panel.offsetWidth
      const height = panel.scrollHeight
      const rawLeft = align === 'end' ? r.right - width : r.left
      const left = Math.max(pad, Math.min(rawLeft, window.innerWidth - width - pad))
      const below = window.innerHeight - r.bottom - pad - 4
      const above = r.top - pad - 4
      const up = height > below && above > below
      const maxHeight = Math.max(160, up ? above : below)
      const top = up ? Math.max(pad, r.top - 4 - Math.min(height, maxHeight)) : r.bottom + 4
      setPos({ top, left, maxHeight })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, align])

  useEffect(() => {
    if (!open) return
    function onDown(event: PointerEvent) {
      const target = event.target as Node
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return
      setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`${triggerClassName}${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setPos(null)
          setOpen((value) => !value)
        }}
        {...triggerProps}
      >
        {trigger}
      </button>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label={label}
              className={`ui-sheet-pop ${className}`.trim()}
              style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxHeight } : { top: 0, left: 0, visibility: 'hidden' }}
            >
              {children(() => setOpen(false))}
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

export function SheetMenuItem(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="ui-sheet-pop__item" {...props} />
}

/** RemoteSaveBanner 284:1274. */
export function SheetBanner({ children, actions }: { children: ReactNode; actions: ReactNode }) {
  return (
    <div className="ui-sheet-banner" role="status">
      <p>{children}</p>
      <div className="ui-sheet-banner__actions">{actions}</div>
    </div>
  )
}
