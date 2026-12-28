import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../ui/Button'
import { HelpButton } from '../../ui/HelpButton'
import { UserChip } from '../../ui/UserChip'
import { sheetInitials } from '../../ui/v2/SheetKit'
import { useShellMode } from '../v2shell/useShellMode'
import { useV2ShellUser, V2ShellLayout } from '../v2shell/V2ShellLayout'
import { V2SheetContext, type V2SheetActions } from './v2SheetContext'

function TopBar({ actions }: { actions: V2SheetActions }) {
  const navigate = useNavigate()
  const user = useV2ShellUser() ?? 'Кабинет'
  return (
    <div className="v2-sheet-top">
      <div className="v2-sheet-top__group">
        <Button variant="link" data-onboarding="classic" onClick={actions.onClassic}>
          {actions.classicLabel}
        </Button>
        <Button variant="link" onClick={actions.onLobby}>
          В лобби
        </Button>
      </div>
      <div className="v2-sheet-top__group">
        <HelpButton data-onboarding="help" onClick={actions.onHelp} />
        <UserChip
          size="sm"
          name={user}
          initial={sheetInitials(user)}
          aria-label={`Кабинет: ${user}`}
          onClick={() => navigate('/cabinet')}
        />
      </div>
    </div>
  )
}

function PageBody({ actions, children }: { actions: V2SheetActions | null; children: ReactNode }) {
  const mode = useShellMode()
  const desktop = mode === 'wide' || mode === 'rail'
  return (
    <main className="v2-sheet-page">
      {actions && desktop ? <TopBar actions={actions} /> : null}
      <V2SheetContext.Provider value={actions}>{children}</V2SheetContext.Provider>
    </main>
  )
}

export function V2SheetPage({
  title,
  actions,
  diceOpen,
  onDiceToggle,
  children,
}: {
  title: string
  actions: V2SheetActions | null
  diceOpen: boolean
  onDiceToggle: () => void
  children: ReactNode
}) {
  return (
    <V2ShellLayout title={title} activeNav="characters" showCreate={false} sheetDice={{ open: diceOpen, onToggle: onDiceToggle }}>
      <PageBody actions={actions}>{children}</PageBody>
    </V2ShellLayout>
  )
}
