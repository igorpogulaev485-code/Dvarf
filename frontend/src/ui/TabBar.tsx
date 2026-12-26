import { TabItem } from './TabItem'
import { IconNavCharacters, IconNavLobby, IconNavSite } from './v2/navIcons'
import { K20Glyph } from './v2/k20Glyph'
import type { ShellNavId } from './Sidebar'

export type TabBarDevice = 'phone' | 'tablet'
export type TabBarNavId = ShellNavId | 'cabinet'

type TabBarProps = {
  device: TabBarDevice
  active: TabBarNavId
  diceOpen?: boolean
  cabinetInitials?: string
  onNavigate: (id: TabBarNavId) => void
  onDice?: () => void
  /** На листе к20 — журнал DiceRollerHost, не дублируем в TabBar. */
  hideDice?: boolean
}

/** Нижняя панель 64 px с к20 по центру. */
export function TabBar({
  device,
  active,
  diceOpen = false,
  cabinetInitials = 'И',
  onNavigate,
  onDice,
  hideDice = false,
}: TabBarProps) {
  return (
    <nav
      className={`ui-tabbar${device === 'tablet' ? ' ui-tabbar--tablet' : ''}`}
      aria-label="Разделы"
    >
      <TabItem
        label="Персонажи"
        icon={<IconNavCharacters />}
        active={active === 'characters'}
        onClick={() => onNavigate('characters')}
      />
      <TabItem
        label="Лобби"
        icon={<IconNavLobby />}
        active={active === 'lobbies'}
        onClick={() => onNavigate('lobbies')}
      />
      {hideDice ? (
        <span className="tab-fab tab-fab--placeholder" aria-hidden="true" />
      ) : (
        <button
          type="button"
          className={`tab-fab${diceOpen ? ' is-on' : ''}`}
          aria-label="к20"
          aria-pressed={diceOpen}
          onClick={() => onDice?.()}
        >
          <K20Glyph />
        </button>
      )}
      <TabItem
        label="Кабинет"
        kind="avatar"
        initials={cabinetInitials}
        active={active === 'cabinet'}
        onClick={() => onNavigate('cabinet')}
      />
      <TabItem
        label="КриD20"
        icon={<IconNavSite />}
        active={active === 'site'}
        onClick={() => onNavigate('site')}
      />
    </nav>
  )
}
