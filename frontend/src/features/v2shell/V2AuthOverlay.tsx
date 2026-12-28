import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEmailAuthForm } from '../auth/EmailAuthForm'
import { useForgotPasswordForm } from '../auth/ForgotPasswordForm'
import { useOAuthStart } from '../auth/OAuthButtons'
import { getMe, type User } from '../../shared/api/auth'
import { setTokens } from '../../shared/api/client'
import {
  OAuthButton,
  ShellButton,
  ShellField,
  ShellInput,
  ShellLayer,
  ShellLink,
  ShellNote,
  ShellPassword,
  ShellPill,
} from '../../ui/v2/ShellKit'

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

  const kicker =
    view === 'register'
      ? 'Новое имя впишут в книгу.'
      : view === 'forgot'
        ? 'Потерянный ключ можно выковать заново.'
        : 'У врат узнают своих.'

  return (
    <ShellLayer placement="side" kicker={kicker} title={title} className="v2-auth" onClose={onClose}>
      {view === 'login' || view === 'register' ? (
        <>
          <div className="v2-row v2-row--tight v2-auth__tabs" role="tablist" aria-label="Вход или регистрация">
            <ShellPill role="tab" selected={view === 'login'} onClick={() => onView('login')}>
              Вход
            </ShellPill>
            <ShellPill role="tab" selected={view === 'register'} onClick={() => onView('register')}>
              Регистрация
            </ShellPill>
          </div>
          <V2EmailForm
            key={view}
            mode={view}
            onSuccess={() => navigate(afterAuth, { replace: true })}
            onForgotPassword={() => onView('forgot')}
          />
          <div className="v2-auth__divider" aria-hidden="true">
            или
          </div>
          {oauthMessage ? <ShellNote>{oauthMessage}</ShellNote> : null}
          <V2OAuth onMessage={setOauthMessage} />
        </>
      ) : null}
      {view === 'forgot' ? <V2ForgotForm onBackToLogin={() => onView('login')} /> : null}
      {view === 'oauth-wait' ? <ShellNote>Восстанавливаем сессию…</ShellNote> : null}
      {view === 'oauth-error' ? (
        <div className="v2-auth__form">
          <ShellNote tone="error">
            {oauthMessage || 'Вход через сервис не состоялся. Можно войти по почте или попробовать снова.'}
          </ShellNote>
          <ShellButton block onClick={() => onView('login')}>
            Войти по почте
          </ShellButton>
        </div>
      ) : null}
    </ShellLayer>
  )
}

type EmailFieldProps = {
  email: string
  setEmail: (value: string) => void
  emailError: string | null
  validateEmailField: (value: string) => unknown
}

function V2EmailField({ email, setEmail, emailError, validateEmailField }: EmailFieldProps) {
  return (
    <ShellField tone="auth" label="Email" hint="Формат: user@example.com" error={emailError}>
      <ShellInput
        tone="auth"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="user@example.com"
        required
        value={email}
        aria-invalid={emailError ? true : undefined}
        onChange={(event) => {
          const next = event.target.value
          setEmail(next)
          if (emailError) validateEmailField(next)
        }}
        onBlur={() => {
          if (email.trim()) validateEmailField(email)
        }}
      />
    </ShellField>
  )
}

function V2EmailForm({
  mode,
  onSuccess,
  onForgotPassword,
}: {
  mode: 'login' | 'register'
  onSuccess: (user: User) => void
  onForgotPassword: () => void
}) {
  const form = useEmailAuthForm({ mode, onSuccess, onForgotPassword })
  const register = mode === 'register'
  return (
    <form className="v2-auth__form" onSubmit={form.handleSubmit} noValidate>
      {register ? (
        <ShellField tone="auth" label="Никнейм" hint="Обязательно, не короче 2 символов">
          <ShellInput
            tone="auth"
            autoComplete="nickname"
            required
            minLength={2}
            maxLength={128}
            value={form.displayName}
            onChange={(event) => form.setDisplayName(event.target.value)}
            placeholder="Например, Торин"
          />
        </ShellField>
      ) : null}
      <V2EmailField {...form} />
      <ShellField tone="auth" label="Пароль" hint={register ? 'Минимум 8 символов' : undefined}>
        <ShellPassword
          tone="auth"
          autoComplete={register ? 'new-password' : 'current-password'}
          required
          minLength={register ? 8 : 1}
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
        />
      </ShellField>
      {register ? (
        <p className="v2-auth__consent">
          Регистрируясь, вы принимаете условия, указанные в{' '}
          <a className="v2-link" href="/legal?v2=1" target="_blank" rel="noreferrer">
            правовой информации
          </a>
          .
        </p>
      ) : null}
      {form.error ? <ShellNote tone="error">{form.error}</ShellNote> : null}
      {form.registerMessage ? (
        <div className="v2-auth__sent">
          <strong>Письмо уже в пути</strong>
          <ShellNote tone="success">{form.registerMessage}</ShellNote>
        </div>
      ) : null}
      {form.debugVerifyUrl ? (
        <ShellNote>
          Ссылка для разработки (вместо письма):{' '}
          <a className="v2-link" href={form.debugVerifyUrl}>
            Подтвердить email
          </a>
        </ShellNote>
      ) : null}
      {form.needsVerification ? (
        <ShellButton tone="soft" block onClick={form.handleResend} disabled={form.resendPending}>
          {form.resendPending ? 'Отправляем…' : 'Отправить письмо ещё раз'}
        </ShellButton>
      ) : null}
      <ShellButton
        block
        type="submit"
        className="v2-auth__submit"
        disabled={form.pending || Boolean(form.registerMessage && register)}
      >
        {form.pending ? '…' : register ? 'Зарегистрироваться' : 'Войти'}
      </ShellButton>
      {register ? null : (
        <ShellLink className="v2-auth__link" onClick={onForgotPassword}>
          Забыли пароль?
        </ShellLink>
      )}
    </form>
  )
}

function V2ForgotForm({ onBackToLogin }: { onBackToLogin: () => void }) {
  const form = useForgotPasswordForm({ onBackToLogin })
  const debugUrl = form.debugResetUrl
  return (
    <form className="v2-auth__form" onSubmit={form.handleSubmit} noValidate>
      <ShellNote>Укажите email аккаунта — пришлём ссылку для смены пароля.</ShellNote>
      <V2EmailField {...form} />
      {form.error ? <ShellNote tone="error">{form.error}</ShellNote> : null}
      {form.message ? <ShellNote tone="success">{form.message}</ShellNote> : null}
      {debugUrl ? (
        <>
          <ShellNote>
            Ссылка для разработки (вместо письма):{' '}
            <a className="v2-link v2-auth__debug" href={debugUrl}>
              {debugUrl}
            </a>
          </ShellNote>
          <ShellButton tone="soft" block onClick={() => window.location.assign(debugUrl)}>
            Открыть форму нового пароля
          </ShellButton>
        </>
      ) : null}
      <ShellButton block type="submit" className="v2-auth__submit" disabled={form.pending}>
        {form.pending ? '…' : 'Отправить ссылку'}
      </ShellButton>
      <ShellLink className="v2-auth__link" onClick={onBackToLogin}>
        Назад ко входу
      </ShellLink>
    </form>
  )
}

function V2OAuth({ onMessage }: { onMessage: (message: string) => void }) {
  const { pendingProvider, handleStart } = useOAuthStart({ onMessage })
  return (
    <div className="v2-auth__oauth" role="group" aria-label="Вход через сервисы">
      <OAuthButton provider="yandex" disabled={pendingProvider !== null} onClick={() => handleStart('yandex')} />
      <OAuthButton provider="vk" disabled={pendingProvider !== null} onClick={() => handleStart('vk')} />
    </div>
  )
}
