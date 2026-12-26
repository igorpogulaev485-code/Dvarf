import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOnboardingState } from '../onboarding'
import { getMe, type User } from '../../shared/api/auth'
import { getAccessToken } from '../../shared/api/client'
import { Button, ClassArtDefs } from '../../ui'
import type { TabBarNavId } from '../../ui/TabBar'
import { AppShell } from './AppShell'
import { V2AppearanceSurvey } from './V2AppearanceSurvey'
import { V2DiceDialog } from './V2DiceDialog'
import { V2HelpPanel } from './V2HelpPanel'
import { V2ShellTour } from './V2ShellTour'
import {
  applyV2Appearance,
  hydrateV2AppearanceFromUser,
  readShellTourDone,
  readSurveyState,
  readV2Appearance,
  writeShellTourDone,
  type V2Appearance,
} from './v2Appearance'
import type { ShellNavId } from '../../ui/Sidebar'

export type V2ShellLayoutProps = {
  title: string
  subtitle?: string
  activeNav?: ShellNavId | 'cabinet'
  showCreate?: boolean
  forceGuest?: boolean
  children: ReactNode
  onCreate?: () => void
}

export function V2ShellLayout({
  title,
  subtitle,
  activeNav = 'characters',
  showCreate = true,
  forceGuest = false,
  children,
  onCreate,
}: V2ShellLayoutProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [diceOpen, setDiceOpen] = useState(false)
  const [surveyOpen, setSurveyOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const [tourStep, setTourStep] = useState(0)
  const [appearance, setAppearance] = useState<V2Appearance>(() => readV2Appearance())
  const [accountReady, setAccountReady] = useState(() => !getAccessToken() || forceGuest)
  const authed = Boolean(getAccessToken()) && !forceGuest
  const guest = !authed
  const onboarding = useOnboardingState(user?.id ?? null)

  useEffect(() => {
    applyV2Appearance(appearance)
  }, [appearance])

  useEffect(() => {
    if (!getAccessToken() || forceGuest) {
      setUser(null)
      setAccountReady(true)
      return
    }
    let active = true
    setAccountReady(false)
    void getMe()
      .then((me) => {
        if (!active) return
        setUser(me)
        setAppearance(hydrateV2AppearanceFromUser(me))
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setAccountReady(true)
      })
    return () => {
      active = false
    }
  }, [forceGuest])

  useEffect(() => {
    if (!authed || !accountReady) return
    if (readSurveyState() === 'pending') setSurveyOpen(true)
    else if (!readShellTourDone()) setTourOpen(true)
  }, [authed, accountReady])

  const userName = useMemo(() => {
    if (guest) return null
    return user?.display_name || user?.login || user?.email || 'Кабинет'
  }, [guest, user])

  const go = useCallback(
    (id: TabBarNavId) => {
      if (id === 'characters') navigate('/characters')
      else if (id === 'lobbies') navigate('/lobbies')
      else if (id === 'cabinet') navigate(guest ? '/login' : '/cabinet')
      else navigate('/site')
    },
    [guest, navigate],
  )

  function restartTips() {
    onboarding.restartTips()
    writeShellTourDone(false)
    setTourStep(0)
    setTourOpen(true)
  }

  return (
    <>
      <ClassArtDefs />
      <AppShell
        title={title}
        subtitle={subtitle}
        userName={userName}
        guest={guest}
        activeNav={activeNav === 'cabinet' ? 'characters' : activeNav}
        showCreate={showCreate && !guest}
        diceOpen={diceOpen}
        onNavigate={go}
        onCreate={onCreate}
        onDice={() => setDiceOpen((value) => !value)}
        onHelp={() => setHelpOpen(true)}
        onUser={() => navigate(guest ? '/login' : '/cabinet')}
      >
        {children}
      </AppShell>
      <V2HelpPanel
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onRestartTips={authed ? restartTips : undefined}
      />
      <V2DiceDialog
        open={diceOpen}
        onClose={() => setDiceOpen(false)}
      />
      <V2AppearanceSurvey
        open={surveyOpen}
        appearance={appearance}
        onChange={setAppearance}
        onClose={() => {
          setSurveyOpen(false)
          if (!readShellTourDone()) setTourOpen(true)
        }}
      />
      <V2ShellTour
        open={tourOpen && !surveyOpen}
        step={tourStep}
        onStep={setTourStep}
        onClose={() => {
          setTourOpen(false)
          writeShellTourDone(true)
        }}
      />
    </>
  )
}

export function V2GuestInvite({
  title,
  body,
  onLogin,
  onRegister,
}: {
  title: string
  body: string
  onLogin: () => void
  onRegister: () => void
}) {
  return (
    <section className="v2-guest-invite">
      <div className="v2-guest-invite__mark" aria-hidden="true">
        З
      </div>
      <h2>{title}</h2>
      <p>{body}</p>
      <div className="v2-guest-invite__actions">
        <Button onClick={onLogin}>Войти</Button>
        <Button variant="secondary" onClick={onRegister}>
          Создать аккаунт
        </Button>
      </div>
    </section>
  )
}
