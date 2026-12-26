import type { ButtonHTMLAttributes } from 'react'
import { IconHelp } from './v2/navIcons'

type HelpButtonProps = ButtonHTMLAttributes<HTMLButtonElement>

/** Кнопка «Справка»: 40×40, книга 22 px акцентом. */
export function HelpButton({
  className = '',
  type = 'button',
  'aria-label': ariaLabel = 'Справка',
  ...props
}: HelpButtonProps) {
  return (
    <button
      type={type}
      className={`ui-help-btn ${className}`.trim()}
      aria-label={ariaLabel}
      {...props}
    >
      <IconHelp />
    </button>
  )
}
