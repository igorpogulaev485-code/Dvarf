import { Brand } from './Brand'
import { NavItem } from './NavItem'
import { IconNavCharacters, IconNavLobby, IconNavSite } from './v2/navIcons'

export type SidebarMode = 'wide' | 'rail'
export type ShellNavId = 'characters' | 'lobbies' | 'site'

type SidebarProps = {
  mode: SidebarMode
  active: ShellNavId
  onNavigate: (id: ShellNavId) => void
  /** Лист: свернуть/развернуть rail ↔ wide. */
  onToggleWidth?: () => void
  sidebarExpanded?: boolean
}

const ITEMS: { id: ShellNavId; wide: string; rail: string; icon: typeof IconNavCharacters }[] = [
  { id: 'characters', wide: 'Персонажи', rail: 'Персонажи', icon: IconNavCharacters },
  { id: 'lobbies', wide: 'Лобби', rail: 'Лобби', icon: IconNavLobby },
  { id: 'site', wide: 'Сайт КриD20', rail: 'Сайт', icon: IconNavSite },
]

/** Боковое меню: Wide 260 / Rail 72. */
export function Sidebar({
  mode,
  active,
  onNavigate,
  onToggleWidth,
  sidebarExpanded,
}: SidebarProps) {
  return (
    <aside className={`ui-sidebar ui-sidebar--${mode}`} aria-label="Разделы">
      <div className="ui-sidebar__brand">
        <Brand rail={mode === 'rail'} />
      </div>
      <nav className="ui-sidebar__nav">
        {ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavItem
              key={item.id}
              layout={mode}
              label={mode === 'rail' ? item.rail : item.wide}
              icon={<Icon />}
              active={active === item.id}
              onClick={() => onNavigate(item.id)}
            />
          )
        })}
      </nav>
      {onToggleWidth ? (
        <button
          type="button"
          className="ui-sidebar__width-toggle"
          aria-label={sidebarExpanded ? 'Свернуть меню' : 'Развернуть меню'}
          aria-pressed={sidebarExpanded}
          title={sidebarExpanded ? 'Свернуть меню' : 'Развернуть меню'}
          onClick={onToggleWidth}
        >
          {sidebarExpanded ? '‹' : '›'}
        </button>
      ) : null}
    </aside>
  )
}