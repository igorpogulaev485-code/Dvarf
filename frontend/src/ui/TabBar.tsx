import { TabItem } from './TabItem'
import { IconNavCharacters, IconNavLobby, IconNavSite } from './v2/navIcons'
import { DiceFab } from './DiceFab'
import type { ShellNavId } from './Sidebar'

export type TabBarDevice = 'phone' | 'tablet'
export type TabBarNavId = ShellNavId | 'cabinet'

type TabBarProps = {
  device: TabBarDevice
  active: TabBarNavId | 'none'
  diceOpen?: boolean
  cabinetInitials?: string
  onNavigate: (id: TabBarNavId) => void
  onDice: () => void
}

/** Нижняя панель 64 px с к20 по центру. */
export function TabBar({
  device,
  active,
  diceOpen = false,
  cabinetInitials = 'И',
  onNavigate,
  onDice,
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
      <DiceFab placement="tab" active={diceOpen} onClick={onDice} />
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
