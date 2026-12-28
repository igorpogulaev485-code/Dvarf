import { useEffect, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { acquireBodyScrollLock } from './bodyScrollLock'
import { Button, type ButtonSize } from './Button'

type DialogProps = {
  open: boolean
  title: string
  children: ReactNode
  primaryLabel: string
  secondaryLabel?: string
  onPrimary: () => void
  onSecondary?: () => void
  busy?: boolean
  /** Disables only the primary action (Cancel stays available). */
  primaryDisabled?: boolean
  /** Primary button style; use `danger` for destructive confirms. */
  primaryVariant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  /** Размер главной кнопки. Figma Dialog 7:74 — md. */
  primarySize?: ButtonSize
  size?: 'default' | 'wide' | 'xl'
  /** Close when clicking the dimmed backdrop. Default: true if onSecondary or onDismiss is set. */
  closeOnBackdrop?: boolean
  /**
   * Backdrop / Escape handler. When set, closes without calling onSecondary
   * (e.g. Welcome: dismiss ≠ «Пропустить подсказки»).
   */
  onDismiss?: () => void
  /** When false, hide the default footer (custom actions live in children). */
  showActions?: boolean
  /** Show × in the header; calls onDismiss (falls back to onSecondary). */
  showClose?: boolean
}

export function Dialog({
  open,
  title,
  children,
  primaryLabel,
  secondaryLabel,
  onPrimary,
  onSecondary,
  busy = false,
  primaryDisabled = false,
  primaryVariant = 'primary',
  primarySize = 'lg',
  size = 'default',
  closeOnBackdrop,
  onDismiss,
  showActions = true,
  showClose = false,
}: DialogProps) {
  // Cancel / Escape stay available even when primary is busy or disabled.
  const canClose = Boolean(onDismiss || onSecondary)
  const backdropCloses = closeOnBackdrop ?? canClose

  function dismiss() {
    if (onDismiss) {
      onDismiss()
      return
    }
    onSecondary?.()
  }

  useEffect(() => {
    if (!open) return

    const releaseScroll = acquireBodyScrollLock()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !canClose) return
      event.preventDefault()
      if (onDismiss) {
        onDismiss()
        return
      }
      onSecondary?.()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      releaseScroll()
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, canClose, onSecondary, onDismiss])

  if (!open) {
    return null
  }

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (!backdropCloses) return
    dismiss()
  }

  return createPortal(
    <div
      className="ui-dialog-backdrop"
      role="presentation"
      onMouseDown={handleBackdropClick}
    >
      <div
        className={[
          'ui-dialog',
          size === 'wide' ? 'ui-dialog--wide' : '',
          size === 'xl' ? 'ui-dialog--xl' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ui-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="ui-dialog__header">
          <h2 id="ui-dialog-title" className="ui-text ui-dialog__title">
            {title}
          </h2>
          {showClose && canClose ? (
            <button
              type="button"
              className="ui-dialog__close"
              aria-label="Закрыть"
              title="Закрыть"
              onClick={dismiss}
            >
              ×
            </button>
          ) : null}
        </div>
        <div className="ui-dialog__body">{children}</div>
        {showActions ? (
          <div className="ui-dialog__actions">
            {secondaryLabel && onSecondary ? (
              <Button variant="ghost" size="md" onClick={onSecondary}>
                {secondaryLabel}
              </Button>
            ) : null}
            <Button
              variant={primaryVariant}
              size={primarySize}
              onClick={onPrimary}
              disabled={busy || primaryDisabled}
            >
              {primaryLabel}
            </Button>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
