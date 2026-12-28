import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { V2AuthOverlay, type AuthView } from '../../features/v2shell/V2AuthOverlay'
import { V2GuestInvite, V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { safeNextPath } from '../../shared/auth/nextPath'

type V2AuthPageProps = {
  initialView?: AuthView
}

export function V2AuthPage({ initialView = 'login' }: V2AuthPageProps) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('next'))
  const oauthError = params.get('oauth_error')
  const [view, setView] = useState<AuthView>(oauthError ? 'oauth-error' : initialView)

  return (
    <V2ShellLayout
      title="Мои персонажи"
      subtitle="Войдите, чтобы открыть зал летописей."
      forceGuest
      showCreate={false}
    >
      <V2GuestInvite
        title="Зал летописей"
        body="Твои герои ждут в зале летописей. Имена ещё не названы у порога — войдите, и страницы откроются."
        onLogin={() => setView('login')}
        onRegister={() => setView('register')}
      />
      <V2AuthOverlay
        view={view}
        nextPath={next}
        oauthError={oauthError}
        onView={setView}
        onClose={() => navigate('/characters')}
      />
    </V2ShellLayout>
  )
}
