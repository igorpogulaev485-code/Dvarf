import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { V2HelpPanel } from './V2HelpPanel'
import { AppShell } from './AppShell'
import { getMe, type User } from '../../shared/api/auth'
import { getAccessToken } from '../../shared/api/client'
import type { TabBarNavId } from '../../ui/TabBar'
import {
  applyV2Appearance,
  hydrateV2AppearanceFromUser,
  readV2Appearance,
  type V2Appearance,
} from './v2Appearance'
import type { ShellNavId } from '../../ui/Sidebar'
import type { ShellMode } from './useShellMode'

export type V2SheetShellProps = {
  title: string
  subtitle?: string
  forceMode?: ShellMode
  diceOpen?: boolean
  onDice?: () => void
  children: ReactNode
}

/** Оболочка v2 на экране листа: сайдбар/TabBar, без «+» и без дублирующего к20 (журнал на листе). */
export function V2SheetShell({
  title,
  subtitle,
  forceMode,
  diceOpen = false,
  onDice,
  children,
}: V2SheetShellProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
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
      <AppShell
        title={title}
        subtitle={subtitle}
        userName={userName}
        activeNav={activeNav}
        showCreate={false}
        showDice
        diceOpen={diceOpen}
        hideLegal
        desk
        forceMode={forceMode}
        onNavigate={go}
        onDice={onDice}
        onHelp={() => setHelpOpen(true)}
        onUser={() => navigate('/cabinet')}
      >
        {children}
      </AppShell>
      <V2HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  )
}