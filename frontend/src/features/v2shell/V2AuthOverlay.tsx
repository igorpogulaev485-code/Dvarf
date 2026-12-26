import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  EmailAuthForm,
  ForgotPasswordForm,
  OAuthButtons,
} from '../auth'
import { getMe, type User } from '../../shared/api/auth'
import { setTokens } from '../../shared/api/client'
import { Button, SegmentedControl, Stack, Text } from '../../ui'

export type AuthView = 'login' | 'register' | 'forgot' | 'oauth-wait' | 'oauth-error'

type V2AuthOverlayProps = {
  view: AuthView
  nextPath?: string | null
  oauthError?: string | null
  onView: (view: AuthView) => void
  onClose: () => void
}

export function V2AuthOverlay({
  view,
  nextPath = null,
  oauthError = null,
  onView,
  onClose,
}: V2AuthOverlayProps) {
  const navigate = useNavigate()
  const [oauthMessage, setOauthMessage] = useState<string | null>(oauthError)
  const afterAuth = nextPath || '/characters'

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const accessToken = params.get('access_token')
    const refreshToken = params.get('refresh_token')
    const oauthProvider = params.get('oauth')
    const err = params.get('oauth_error')
    if (err) {
      setOauthMessage(err)
      onView('oauth-error')
      return
    }
    if (!accessToken || !refreshToken) return
    onView('oauth-wait')
    setTokens(accessToken, refreshToken)
    const clean = new URLSearchParams(params)
    clean.delete('access_token')
    clean.delete('refresh_token')
    clean.delete('oauth')
    window.history.replaceState({}, '', `${window.location.pathname}?${clean.toString()}`)
    getMe()
      .then(() => {
        if (oauthProvider === 'yandex') setOauthMessage('Вход через Яндекс выполнен успешно')
        navigate(afterAuth, { replace: true })
      })
      .catch(() => {
        setOauthMessage('Не удалось восстановить сессию после OAuth')
        onView('oauth-error')
      })
  }, [afterAuth, navigate, onView])

  const title =
    view === 'register'
      ? 'Регистрация'
      : view === 'forgot'
        ? 'Забыли пароль'
        : view === 'oauth-wait'
          ? 'Вход через сервис'
          : view === 'oauth-error'
            ? 'Вход не состоялся'
            : 'Вход'

  return (
    <div className="v2-auth-overlay" role="dialog" aria-modal="true" aria-labelledby="v2-auth-title">
      <button type="button" className="v2-auth-overlay__dismiss" aria-label="Закрыть" onClick={onClose} />
      <div className="v2-auth-panel">
        <header className="v2-auth-panel__head">
          <p className="v2-help__kicker">У врат узнают своих.</p>
          <h2 id="v2-auth-title">{title}</h2>
          <Button variant="ghost" icon aria-label="Закрыть" onClick={onClose}>
            ×
          </Button>
        </header>
        <Stack gap={12}>
          {view === 'login' || view === 'register' ? (
            <>
              <SegmentedControl
                aria-label="Вход или регистрация"
                value={view}
                onChange={(id) => onView(id)}
                options={[
                  { id: 'login', label: 'Вход' },
                  { id: 'register', label: 'Регистрация' },
                ]}
              />
              <EmailAuthForm
                mode={view}
                onSuccess={(_user: User) => navigate(afterAuth, { replace: true })}
                onForgotPassword={() => onView('forgot')}
              />
              {oauthMessage ? <Text tone="muted">{oauthMessage}</Text> : null}
              <OAuthButtons onMessage={setOauthMessage} />
            </>
          ) : null}
          {view === 'forgot' ? <ForgotPasswordForm onBackToLogin={() => onView('login')} /> : null}
          {view === 'oauth-wait' ? <Text tone="muted">Восстанавливаем сессию…</Text> : null}
          {view === 'oauth-error' ? (
            <Stack gap={10}>
              <Text>
                {oauthMessage ||
                  'Вход через сервис не состоялся. Можно войти по почте или попробовать снова.'}
              </Text>
              <Button onClick={() => onView('login')}>Войти по почте</Button>
            </Stack>
          ) : null}
        </Stack>
      </div>
    </div>
  )
}
