import type { ButtonHTMLAttributes } from 'react'
import { IconPlus } from './v2/navIcons'

type FabCreateProps = ButtonHTMLAttributes<HTMLButtonElement>

/** Кнопка «+» создания. ПК — слева внизу; телефон/планшет — справа над TabBar. */
export function FabCreate({
  className = '',
  type = 'button',
  'aria-label': ariaLabel = 'Создать персонажа',
  ...props
}: FabCreateProps) {
  return (
    <button
      type={type}
      className={`ui-fab-create ${className}`.trim()}
      aria-label={ariaLabel}
      {...props}
    >
      <IconPlus />
    </button>
  )
}
