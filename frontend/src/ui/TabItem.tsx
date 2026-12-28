import type { ButtonHTMLAttributes, ReactNode } from 'react'

type TabItemProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  icon?: ReactNode
  kind?: 'icon' | 'avatar'
  initials?: string
  active?: boolean
}

export function TabItem({
  label,
  icon,
  kind = 'icon',
  initials = '·',
  active = false,
  className = '',
  type = 'button',
  ...props
}: TabItemProps) {
  return (
    <button
      type={type}
      className={`ui-tab-item${active ? ' is-active' : ''} ${className}`.trim()}
      aria-current={active ? 'page' : undefined}
      {...props}
    >
      {kind === 'avatar' ? (
        <span className="ui-tab-item__avatar" aria-hidden>
          {initials}
        </span>
      ) : (
        <span className="ui-tab-item__ico">{icon}</span>
      )}
      <span>{label}</span>
    </button>
  )
}
