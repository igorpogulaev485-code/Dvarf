import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClassArtDefs } from '../../ui'
import type { TabBarNavId } from '../../ui/TabBar'
import { getMe, type User } from '../../shared/api/auth'
import { getAccessToken } from '../../shared/api/client'
import { AppShell } from './AppShell'
import { V2DiceDialog } from './V2DiceDialog'
import { V2HelpPanel } from './V2HelpPanel'
import {
  applyV2Appearance,
  hydrateV2AppearanceFromUser,
  readV2Appearance,
  type V2Appearance,
} from './v2Appearance'
import type { ShellNavId } from '../../ui/Sidebar'

export type V2CreateShellProps = {
  children: ReactNode
}

/**
 * Оболочка мастера создания: сайдбар / TabBar как в Фигме 300:15 и 300:16.
 * Без PageHeader, без «+», без правовой строки. к20 только в мобильном TabBar.
 */
export function V2CreateShell({ children }: V2CreateShellProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [diceOpen, setDiceOpen] = useState(false)
  const [appearance, setAppearance] = useState<V2Appearance>(() => readV2Appearance())

  useEffect(() => {
    applyV2Appearance(appearance)
  }, [appearance])

  useEffect(() => {
    if (!getAccessToken()) return
    let active = true
    void getMe()
      .then((me) => {
        if (!active) return
        setUser(me)
        setAppearance(hydrateV2AppearanceFromUser(me))
      })
      .catch(() => {
        if (active) setUser(null)
      })
    return () => {
      active = false
    }
  }, [])

  const userName = useMemo(
    () => user?.display_name || user?.login || user?.email || 'Кабинет',
    [user],
  )

  const go = useCallback(
    (id: TabBarNavId) => {
      if (id === 'characters') navigate('/characters')
      else if (id === 'lobbies') navigate('/lobbies')
      else if (id === 'cabinet') navigate('/cabinet')
      else navigate('/site')
    },
    [navigate],
  )

  const activeNav: ShellNavId = 'characters'

  return (
    <>
      <ClassArtDefs />
      <AppShell
        title="Создание персонажа"
        userName={userName}
        activeNav={activeNav}
        showCreate={false}
        showDice
        diceOpen={diceOpen}
        hideHeader
        hideLegal
        create
        onNavigate={go}
        onDice={() => setDiceOpen((value) => !value)}
        onHelp={() => setHelpOpen(true)}
        onUser={() => navigate('/cabinet')}
      >
        {children}
      </AppShell>
      <V2HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
      <V2DiceDialog open={diceOpen} onClose={() => setDiceOpen(false)} />
    </>
  )
}
