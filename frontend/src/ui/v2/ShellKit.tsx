import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'
import oauthVk from '../../assets/v2/oauth-vk.svg'
import oauthYandex from '../../assets/v2/oauth-yandex.svg'
import { acquireBodyScrollLock } from '../bodyScrollLock'

/* Атомы экранов оболочки v2 (Фигма 289:772 и 289:773). Размеры — в 34b-v2-shell-kit.css. */

type ShellButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'primary' | 'soft' | 'outline' | 'danger'
  size?: 'sm' | 'md' | 'card' | 'lg'
  block?: boolean
}

export function ShellButton({
  tone = 'primary',
  size = 'md',
  block = false,
  className = '',
  type = 'button',
  ...props
}: ShellButtonProps) {
  return (
    <button
      type={type}
      className={`ui-shell-btn ui-shell-btn--${tone} ui-shell-btn--${size}${block ? ' ui-shell-btn--block' : ''} ${className}`.trim()}
      {...props}
    />
  )
}

type ShellPillProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean
  shape?: 'pill' | 'seg' | 'chip' | 'flat'
  size?: 'sm' | 'md' | 'lg'
}

/** Контурная вкладка / переключатель. */
export function ShellPill({
  selected,
  shape = 'pill',
  size = 'md',
  className = '',
  ...props
}: ShellPillProps) {
  return (
    <button
      type="button"
      aria-pressed={props.role === 'tab' ? undefined : selected}
      aria-selected={props.role === 'tab' ? Boolean(selected) : undefined}
      className={`ui-shell-pill ui-shell-pill--${shape} ui-shell-pill--${size}${selected ? ' is-on' : ''} ${className}`.trim()}
      {...props}
    />
  )
}

export function ShellClose({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="ui-shell-close" aria-label="Закрыть" onClick={onClick}>
      ×
    </button>
  )
}

export function ShellLink({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`ui-shell-link ${className}`.trim()} {...props} />
}

export function ShellField({
  label,
  hint,
  error,
  children,
  tone = 'account',
}: {
  label: string
  hint?: string
  error?: string | null
  children: ReactNode
  tone?: 'account' | 'auth'
}) {
  return (
    <label className={`ui-shell-field ui-shell-field--${tone}`}>
      <span className="ui-shell-field__label">{label}</span>
      {children}
      {hint ? <span className="ui-shell-field__hint">{hint}</span> : null}
      {error ? (
        <span className="ui-shell-note ui-shell-note--error" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  )
}

type InputTone = 'account' | 'auth' | 'panel'

export function ShellInput({
  tone = 'account',
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { tone?: InputTone }) {
  return <input className={`ui-shell-input ui-shell-input--${tone} ${className}`.trim()} {...props} />
}

export function ShellSelect({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`ui-shell-input ui-shell-input--account ui-shell-select ${className}`.trim()} {...props} />
}

export function ShellTextarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`ui-shell-input ui-shell-input--account ui-shell-textarea ${className}`.trim()} {...props} />
}

export function ShellPassword({
  tone = 'account',
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { tone?: InputTone }) {
  const [visible, setVisible] = useState(false)
  return (
    <span className="ui-shell-password">
      <input {...props} type={visible ? 'text' : 'password'} className={`ui-shell-input ui-shell-input--${tone}`} />
      <button
        type="button"
        className="ui-shell-password__toggle"
        aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
        aria-pressed={visible}
        onClick={(event) => {
          event.preventDefault()
          setVisible((value) => !value)
        }}
      >
        {visible ? 'Скрыть' : 'Показать'}
      </button>
    </span>
  )
}

export function ShellNote({
  tone = 'muted',
  children,
}: {
  tone?: 'muted' | 'error' | 'success'
  children: ReactNode
}) {
  return (
    <p className={`ui-shell-note ui-shell-note--${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      {children}
    </p>
  )
}

/** OAuthButton — Фигма 289:712. */
export function OAuthButton({
  provider,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { provider: 'yandex' | 'vk' }) {
  return (
    <button type="button" className="ui-oauth-btn" {...props}>
      <img src={provider === 'yandex' ? oauthYandex : oauthVk} width={10} height={10} alt="" />
      {provider === 'yandex' ? 'Войти через Яндекс ID' : 'Войти через VK ID'}
    </button>
  )
}

/** Одноцветная иконка из Фигмы, окрашенная текущим цветом темы. */
export function ShellGlyph({
  src,
  width,
  height = width,
  className = '',
}: {
  src: string
  width?: number
  height?: number
  className?: string
}) {
  return (
    <span
      className={`ui-shell-glyph ${className}`.trim()}
      aria-hidden="true"
      style={{ width, height, maskImage: `url("${src}")`, WebkitMaskImage: `url("${src}")` }}
    />
  )
}

export function ShellTag({
  color,
  small = false,
  selected,
  onClick,
  children,
}: {
  color: string
  small?: boolean
  selected?: boolean
  onClick?: () => void
  children: ReactNode
}) {
  const style = { ['--tag-color' as string]: color }
  const className = `ui-shell-tag${small ? ' ui-shell-tag--sm' : ''}${selected ? ' is-on' : ''}`
  if (!onClick) {
    return (
      <span className={className} style={style}>
        {children}
      </span>
    )
  }
  return (
    <button type="button" className={className} style={style} aria-pressed={selected} onClick={onClick}>
      {children}
    </button>
  )
}

export function ShellChoice({
  title,
  hint,
  selected,
  onSelect,
}: {
  title: string
  hint: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      className={`ui-shell-choice${selected ? ' is-on' : ''}`}
      onClick={onSelect}
    >
      <span className="ui-shell-choice__mark" aria-hidden="true" />
      <span className="ui-shell-choice__copy">
        <span className="ui-shell-choice__title">{title}</span>
        <span className="ui-shell-choice__hint">{hint}</span>
      </span>
    </button>
  )
}

export function ShellCheck({
  checked,
  onChange,
  disabled,
  children,
  hint,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="ui-shell-check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="ui-shell-check__label">{children}</span>
        {hint ? <span className="ui-shell-check__hint">{hint}</span> : null}
      </span>
    </label>
  )
}

/**
 * Слой оболочки: боковая панель, плавающее окно или центр.
 * На телефоне боковая панель и плавающее окно становятся нижней шторкой.
 */
export function ShellLayer({
  open = true,
  placement = 'side',
  kicker,
  title,
  onClose,
  children,
  className = '',
}: {
  open?: boolean
  placement?: 'side' | 'float' | 'corner' | 'center'
  kicker?: string
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
}) {
  const titleId = useId()
  const closeRef = useRef(onClose)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const release = acquireBodyScrollLock()
    const previous = document.activeElement as HTMLElement | null
    panelRef.current?.focus({ preventScroll: true })
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      release()
      document.removeEventListener('keydown', onKey)
      previous?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!open) return null

  return createPortal(
    <div className={`ui-shell-layer ui-shell-layer--${placement}`}>
      <div className="ui-shell-layer__backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`ui-shell-layer__panel ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <span className="ui-shell-layer__handle" aria-hidden="true" />
        <header className="ui-shell-layer__head">
          <div className="ui-shell-layer__titles">
            {kicker ? <p className="ui-shell-layer__kicker">{kicker}</p> : null}
            <h2 id={titleId} className="ui-shell-layer__title">
              {title}
            </h2>
          </div>
          {placement === 'center' ? null : <ShellClose onClick={onClose} />}
        </header>
        {children}
      </div>
    </div>,
    document.body,
  )
}
