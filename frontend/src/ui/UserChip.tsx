import type { ButtonHTMLAttributes } from 'react'

type UserChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  name: string
  initial?: string
  size?: 'sm' | 'md'
  active?: boolean
}

function initialOf(name: string, initial?: string, max = 1) {
  if (initial?.trim()) return initial.trim().slice(0, max)
  const trimmed = name.trim()
  return trimmed ? trimmed.slice(0, 1).toUpperCase() : '·'
}

/** Пилюля имени в шапке ПК. */
export function UserChip({
  name,
  initial,
  size = 'md',
  active = false,
  className = '',
  type = 'button',
  ...props
}: UserChipProps) {
  return (
    <button
      type={type}
      className={`ui-user-chip${size === 'sm' ? ' ui-user-chip--sm' : ''}${
        active ? ' is-active' : ''
      } ${className}`.trim()}
      {...props}
    >
      <span className="ui-user-chip__avatar" aria-hidden>
        {initialOf(name, initial, size === 'sm' ? 2 : 1)}
      </span>
      <span className="ui-user-chip__name">{name}</span>
    </button>
  )
}
