import { useNavigate } from 'react-router-dom'
import { V2GuestInvite, V2ShellLayout } from '../../features/v2shell/V2ShellLayout'

/** Гостевой вход в лобби. Список лобби после входа остаётся продовым — этап лобби отдельно. */
export function V2GuestLobbiesPage() {
  const navigate = useNavigate()
  return (
    <V2ShellLayout
      title="Лобби"
      subtitle="Войдите, чтобы открыть столы."
      activeNav="lobbies"
      forceGuest
      showCreate={false}
    >
      <V2GuestInvite
        title="Столы ждут"
        body="Лобби открывается после входа. Код или QR с приглашения тоже потребуют аккаунт."
        onLogin={() => navigate('/login')}
        onRegister={() => navigate('/register')}
      />
    </V2ShellLayout>
  )
}
