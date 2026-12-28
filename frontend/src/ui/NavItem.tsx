import type { ButtonHTMLAttributes, ReactNode } from 'react'

type NavItemProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  icon: ReactNode
  active?: boolean
  layout?: 'wide' | 'rail'
}

export function NavItem({
  label,
  icon,
  active = false,
  layout = 'wide',
  className = '',
  type = 'button',
  ...props
}: NavItemProps) {
  return (
    <button
      type={type}
      className={`ui-nav-item${layout === 'rail' ? ' ui-nav-item--rail' : ''}${
        active ? ' is-active' : ''
      } ${className}`.trim()}
      aria-current={active ? 'page' : undefined}
      {...props}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
