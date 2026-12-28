import type { ReactNode } from 'react'
import { HelpButton } from './HelpButton'
import { UserChip } from './UserChip'

type PageHeaderProps = {
  title: string
  subtitle?: string
  userName?: string | null
  showUserChip?: boolean
  showHelp?: boolean
  onHelp?: () => void
  onUser?: () => void
  tools?: ReactNode
}

/** Шапка страницы v2. Телефон — только заголовок; планшет — справка; ПК — справка и пилюля. */
export function PageHeader({
  title,
  subtitle,
  userName,
  showUserChip = true,
  showHelp = true,
  onHelp,
  onUser,
  tools,
}: PageHeaderProps) {
  const hasTools = Boolean(tools) || showHelp || (showUserChip && userName)
  return (
    <header className="ui-page-header">
      <div className="ui-page-header__copy">
        <h1 className="ui-page-header__title">{title}</h1>
        {subtitle ? <p className="ui-page-header__sub">{subtitle}</p> : null}
      </div>
      {hasTools ? (
        <div className="ui-page-header__tools">
          {tools}
          {showHelp ? <HelpButton onClick={onHelp} /> : null}
          {showUserChip && userName ? (
            <UserChip name={userName} onClick={onUser} />
          ) : null}
        </div>
      ) : null}
    </header>
  )
}
