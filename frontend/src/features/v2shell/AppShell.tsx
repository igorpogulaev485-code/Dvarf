import { useEffect, type ReactNode } from 'react'
import { DiceFab } from '../../ui/DiceFab'
import { FabCreate } from '../../ui/FabCreate'
import { LegalLine } from '../../ui/LegalLine'
import { PageHeader } from '../../ui/PageHeader'
import { Sidebar } from '../../ui/Sidebar'
import { TabBar, type TabBarNavId } from '../../ui/TabBar'
import { useShellMode, type ShellMode } from './useShellMode'

export type AppShellProps = {
  title: string
  subtitle?: string
  userName?: string | null
  guest?: boolean
  activeNav?: TabBarNavId | 'none'
  /** Показывать справку и в телефонной шапке. */
  phoneHelp?: boolean
  /** Скрыть шапку и правовую строку (опрос оформления). */
  bare?: boolean
  /** Лист персонажа: рельс 72 на ПК, своя шапка, без правовой строки. */
  sheet?: boolean
  showCreate?: boolean
  /** На 768 и 390 «+» стоит в потоке рядом с правовой строкой, под содержимым. */
  inlineCreate?: boolean
  diceOpen?: boolean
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
  phoneHelp = false,
  bare = false,
  sheet = false,
  showCreate = true,
  inlineCreate = false,
  diceOpen = false,
  forceMode,
  children,
  onNavigate,
  onCreate,
  onDice,
  onHelp,
  onUser,
}: AppShellProps) {
  const shellMode = useShellMode(forceMode)
  const mode = sheet && shellMode === 'wide' ? 'rail' : shellMode
  const mobile = mode === 'phone' || mode === 'tablet'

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

  const createVisible = showCreate && !guest && !bare && !sheet
  const createInFlow = createVisible && mobile && inlineCreate
  const initials = `${(userName ?? 'Г').trim().slice(0, 1).toUpperCase() || 'Г'}.`

  return (
    <div
      className={`v2-shell v2-shell--${mode}${mobile ? ' v2-shell--mobile' : ''}${sheet ? ' v2-shell--sheet' : ''}`}
    >
      {!mobile ? (
        <Sidebar
          mode={mode === 'rail' ? 'rail' : 'wide'}
          active={activeNav}
          onNavigate={(id) => onNavigate?.(id)}
        />
      ) : null}
      <div className="v2-shell__main">
        {bare || sheet ? null : (
          <PageHeader
            title={title}
            subtitle={subtitle}
            userName={guest ? 'Войти' : userName}
            showUserChip={!mobile}
            showHelp={phoneHelp || mode !== 'phone'}
            onHelp={onHelp}
            onUser={onUser}
          />
        )}
        <div className={`v2-shell__content${bare ? ' v2-shell__content--bare' : ''}`}>{children}</div>
        {bare || sheet ? null : (
          <div className={`v2-shell__legal${createInFlow ? ' v2-shell__legal--create' : ''}`}>
            <LegalLine />
            {createInFlow ? <FabCreate onClick={onCreate} /> : null}
          </div>
        )}
      </div>
      {createVisible && !createInFlow ? <FabCreate onClick={onCreate} /> : null}
      {!mobile ? (
        bare ? null : (
          <DiceFab placement="float" active={diceOpen} onClick={onDice} />
        )
      ) : (
        <TabBar
          device={mode === 'tablet' ? 'tablet' : 'phone'}
          active={activeNav}
          diceOpen={diceOpen}
          cabinetInitials={guest ? '·' : initials}
          onNavigate={(id) => onNavigate?.(id)}
          onDice={() => onDice?.()}
        />
      )}
    </div>
  )
}
