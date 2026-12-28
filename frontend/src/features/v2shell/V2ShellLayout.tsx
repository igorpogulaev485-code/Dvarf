import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import guestIcon from '../../assets/v2/guest.svg'
import { useOnboardingState } from '../onboarding'
import { getMe, type User } from '../../shared/api/auth'
import { getAccessToken } from '../../shared/api/client'
import { ShellButton, ShellGlyph } from '../../ui/v2/ShellKit'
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

export const V2_SURVEY_EVENT = 'dvarf:v2-survey'

const V2ShellUserContext = createContext<string | null>(null)

/** Имя пользователя оболочки для страниц со своей шапкой. */
export function useV2ShellUser(): string | null {
  return useContext(V2ShellUserContext)
}

export type V2ShellLayoutProps = {
  title: string
  subtitle?: string
  activeNav?: ShellNavId | 'cabinet' | 'none'
  showCreate?: boolean
  inlineCreate?: boolean
  forceGuest?: boolean
  children: ReactNode
  onCreate?: () => void
  onSurveyClose?: (appearance: V2Appearance) => void
  /** Лист персонажа: к20 оболочки открывает журнал листа. */
  sheetDice?: { open: boolean; onToggle: () => void }
}

export function V2ShellLayout({
  title,
  subtitle,
  activeNav = 'characters',
  showCreate = true,
  inlineCreate = false,
  forceGuest = false,
  children,
  onCreate,
  onSurveyClose,
  sheetDice,
}: V2ShellLayoutProps) {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [diceOpen, setDiceOpen] = useState(false)
  const [surveyOpen, setSurveyOpen] = useState(false)
  const [surveyBare, setSurveyBare] = useState(false)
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

  const isSheet = Boolean(sheetDice)

  useEffect(() => {
    if (!authed || !accountReady) return
    if (readSurveyState() === 'pending') setSurveyOpen(true)
    else if (!isSheet && !readShellTourDone()) setTourOpen(true)
  }, [authed, accountReady, isSheet])

  useEffect(() => {
    function onRetake() {
      setAppearance(readV2Appearance())
      setSurveyOpen(true)
    }
    window.addEventListener(V2_SURVEY_EVENT, onRetake)
    return () => window.removeEventListener(V2_SURVEY_EVENT, onRetake)
  }, [])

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

  function closeSurvey() {
    setSurveyOpen(false)
    setSurveyBare(false)
    onSurveyClose?.(appearance)
    if (!isSheet && !readShellTourDone()) setTourOpen(true)
  }

  return (
    <>
      <AppShell
        title={title}
        subtitle={subtitle}
        userName={userName}
        guest={guest}
        activeNav={activeNav}
        phoneHelp
        bare={surveyOpen && surveyBare}
        showCreate={showCreate && !guest}
        inlineCreate={inlineCreate}
        sheet={isSheet && !(surveyOpen && surveyBare)}
        diceOpen={sheetDice ? sheetDice.open : diceOpen}
        onNavigate={go}
        onCreate={onCreate}
        onDice={sheetDice ? sheetDice.onToggle : () => setDiceOpen((value) => !value)}
        onHelp={() => setHelpOpen(true)}
        onUser={() => navigate(guest ? '/login' : '/cabinet')}
      >
        {surveyOpen ? (
          <V2AppearanceSurvey
            open
            appearance={appearance}
            onChange={setAppearance}
            onBareChange={setSurveyBare}
            onClose={closeSurvey}
          />
        ) : null}
        {surveyOpen && surveyBare ? null : (
          <V2ShellUserContext.Provider value={userName}>{children}</V2ShellUserContext.Provider>
        )}
      </AppShell>
      <V2HelpPanel
        open={helpOpen}
        page={activeNav}
        onClose={() => setHelpOpen(false)}
        onRestartTips={authed ? restartTips : undefined}
      />
      <V2DiceDialog
        open={diceOpen}
        onClose={() => setDiceOpen(false)}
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
      <span className="v2-guest-invite__icon" aria-hidden="true">
        <ShellGlyph src={guestIcon} width={24} />
      </span>
      <h2 className="v2-guest-invite__title">{title}</h2>
      <p className="v2-guest-invite__body">{body}</p>
      <div className="v2-guest-invite__actions">
        <ShellButton onClick={onLogin}>Войти</ShellButton>
        <ShellButton tone="outline" onClick={onRegister}>
          Создать аккаунт
        </ShellButton>
      </div>
    </section>
  )
}
