import { useEffect, useState, type ReactNode } from 'react'
import { FabCreate } from '../../ui/FabCreate'
import { LegalLine } from '../../ui/LegalLine'
import { PageHeader } from '../../ui/PageHeader'
import { Sidebar, type ShellNavId } from '../../ui/Sidebar'
import { TabBar, type TabBarNavId } from '../../ui/TabBar'
import { K20Glyph } from '../../ui/v2/k20Glyph'
import { useShellMode, type ShellMode } from './useShellMode'

export type AppShellProps = {
  title: string
  subtitle?: string
  userName?: string | null
  guest?: boolean
  activeNav?: ShellNavId
  showCreate?: boolean
  /** Плавающий к20 оболочки (на листе — журнал DiceRollerHost). */
  showDice?: boolean
  diceOpen?: boolean
  /** Полноэкранный Play Desk внутри оболочки. */
  desk?: boolean
  /** Скрыть правовую строку (лист крутится в main). */
  hideLegal?: boolean
  /** Мастер создания: без PageHeader, как в Фигме 300:15 / 300:16. */
  hideHeader?: boolean
  /** Мастер создания: свой отступ main, без правовой строки. */
  create?: boolean
  forceMode?: ShellMode
  children: ReactNode
  onNavigate?: (id: TabBarNavId) => void
  onCreate?: () => void
  onDice?: () => void
  onHelp?: () => void
  onUser?: () => void
}

/**
 * Каркас v2. Вешается точечно: html[data-v2] ставится на время жизни оболочки.
 * Прод-страницы пока остаются на AppHeader — поэтапное подключение следующих этапов.
 */
export function AppShell({
  title,
  subtitle,
  userName,
  guest = false,
  activeNav = 'characters',
  showCreate = true,
  showDice = true,
  diceOpen = false,
  desk = false,
  hideLegal = false,
  hideHeader = false,
  create = false,
  forceMode,
  children,
  onNavigate,
  onCreate,
  onDice,
  onHelp,
  onUser,
}: AppShellProps) {
  const rawMode = useShellMode(forceMode, { desk })
  /** Фигма 300:15 / 300:16: на 1024 мастер держит широкий сайдбар с подписями. */
  const mode = create && rawMode === 'rail' ? 'wide' : rawMode
  const [sidebarExpanded, setSidebarExpanded] = useState(false)
  const mobile = mode === 'phone' || mode === 'tablet'
  const tabActive: TabBarNavId = activeNav
  const sidebarMode =
    mobile || !desk
      ? mode === 'rail'
        ? 'rail'
        : 'wide'
      : sidebarExpanded
        ? 'wide'
        : 'rail'

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-v2', '')
    if (!root.getAttribute('data-theme') || ['wis', 'str', 'dex', 'con', 'int', 'cha'].includes(root.getAttribute('data-theme') ?? '')) {
      root.setAttribute('data-theme', 'light-designer3')
    }
    if (!root.getAttribute('data-bg')) {
      root.setAttribute(
        'data-bg',
        root.getAttribute('data-theme') === 'leaf-classic' ? 'ink' : 'parchment',
      )
    }
    return () => {
      root.removeAttribute('data-v2')
      root.removeAttribute('data-width')
    }
  }, [])

  useEffect(() => {
    const width =
      mode === 'phone' ? 'phone' : mode === 'tablet' ? 'tablet' : 'desktop'
    document.documentElement.setAttribute('data-width', width)
  }, [mode])

  const initials = (userName ?? 'Г').trim().slice(0, 1).toUpperCase() || 'Г'

  return (
    <div
      className={`v2-shell v2-shell--${mode}${mobile ? ' v2-shell--mobile' : ''}${
        mode === 'tablet' ? ' v2-shell--tablet' : ''
      }${desk ? ' v2-shell--desk' : ''}${
        desk && sidebarExpanded && !mobile ? ' v2-shell--sidebar-expanded' : ''
      }${create ? ' v2-shell--create' : ''}`}
    >
      {!mobile ? (
        <>
          <Sidebar
            mode={sidebarMode}
            active={activeNav}
            onNavigate={(id) => onNavigate?.(id)}
            onToggleWidth={desk ? () => setSidebarExpanded((open) => !open) : undefined}
            sidebarExpanded={desk ? sidebarExpanded : undefined}
          />
        </>
      ) : null}
      <div className="v2-shell__main">
        {hideHeader ? null : (
          <PageHeader
            title={title}
            subtitle={subtitle}
            userName={guest ? 'Войти' : userName}
            showUserChip={!mobile}
            showHelp={mode !== 'phone'}
            onHelp={onHelp}
            onUser={onUser}
          />
        )}
        <div className="v2-shell__content">{children}</div>
        {hideLegal ? null : (
          <div className="v2-shell__legal">
            <LegalLine />
          </div>
        )}
      </div>
      {showCreate && !guest ? <FabCreate onClick={onCreate} /> : null}
      {!mobile ? (
        showDice && !create ? (
          <button
            type="button"
            className={`fab-dice${diceOpen ? ' is-on' : ''}`}
            aria-label="к20"
            aria-pressed={diceOpen}
            onClick={onDice}
          >
            <K20Glyph />
          </button>
        ) : null
      ) : (
        <TabBar
          device={mode === 'tablet' ? 'tablet' : 'phone'}
          active={tabActive}
          diceOpen={showDice ? diceOpen : false}
          cabinetInitials={guest ? '·' : initials}
          onNavigate={(id) => onNavigate?.(id)}
          onDice={showDice ? () => onDice?.() : undefined}
          hideDice={!showDice}
        />
      )}
    </div>
  )
}
