import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AuthProvidersPanel,
  ChangeEmailForm,
  ChangePasswordForm,
  DangerZone,
  FeedbackForm,
  ProfileForm,
  SessionsPanel,
} from '../../features/cabinet'
import { V2AppearancePanel } from '../../features/v2shell/V2AppearancePanel'
import { V2AppearanceSurvey } from '../../features/v2shell/V2AppearanceSurvey'
import { V2GuestInvite, V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import {
  applyV2Appearance,
  hydrateV2AppearanceFromUser,
  readV2Appearance,
  type V2Appearance,
} from '../../features/v2shell/v2Appearance'
import { getMe, type User } from '../../shared/api/auth'
import { ApiRequestError, getAccessToken } from '../../shared/api/client'
import { Panel, Stack, Text, Toast } from '../../ui'

export function V2CabinetPage() {
  const navigate = useNavigate()
  const authed = Boolean(getAccessToken())
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(authed)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [appearance, setAppearance] = useState<V2Appearance>(() => readV2Appearance())
  const [surveyOpen, setSurveyOpen] = useState(false)
  const closeToast = useCallback(() => setToast(null), [])

  const handleUser = useCallback((next: User) => {
    setUser(next)
  }, [])

  useEffect(() => {
    applyV2Appearance(appearance)
  }, [appearance])

  useEffect(() => {
    if (!authed) return
    let active = true
    setLoading(true)
    getMe()
      .then((me) => {
        if (!active) return
        setAppearance(hydrateV2AppearanceFromUser(me))
        handleUser(me)
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiRequestError && err.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        setError(err instanceof ApiRequestError ? err.message : 'Не удалось загрузить профиль')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authed, handleUser, navigate])

  if (!authed) {
    return (
      <V2ShellLayout title="Личный кабинет" subtitle="Войдите, чтобы открыть кабинет." forceGuest showCreate={false} activeNav="cabinet">
        <V2GuestInvite
          title="Кабинет закрыт"
          body="Профиль, безопасность и оформление открываются после входа."
          onLogin={() => navigate('/login')}
          onRegister={() => navigate('/register')}
        />
      </V2ShellLayout>
    )
  }

  return (
    <V2ShellLayout
      title="Личный кабинет"
      subtitle="Профиль, безопасность и оформление"
      activeNav="cabinet"
      showCreate={false}
    >
      <Stack gap={16}>
        {user?.is_admin ? (
          <Link className="back-link" to="/admin">
            Админка
          </Link>
        ) : null}
        {loading ? <Text tone="muted">Загружаем профиль…</Text> : null}
        {error ? <Text tone="danger">{error}</Text> : null}
        {user ? (
          <>
            <Panel title="Оформление">
              <V2AppearancePanel
                appearance={appearance}
                user={user}
                onChange={setAppearance}
                onSaved={(next, saved) => {
                  handleUser(next)
                  setAppearance(saved)
                  setToast('Оформление сохранено')
                }}
                onRetakeSurvey={() => setSurveyOpen(true)}
              />
            </Panel>
            <div className="v2-cabinet-grid">
              <Panel title="Профиль">
                <ProfileForm
                  user={user}
                  onSaved={(next) => {
                    handleUser(next)
                    setToast('Профиль сохранён')
                  }}
                />
              </Panel>
              <Panel title="Вход и безопасность">
                <Stack gap={16}>
                  <AuthProvidersPanel
                    providers={user.providers}
                    onUserChange={handleUser}
                    onMessage={setToast}
                  />
                  <ChangeEmailForm currentEmail={user.email} />
                  {user.providers.includes('password') ? (
                    <ChangePasswordForm onChanged={() => setToast('Пароль изменён')} />
                  ) : (
                    <Text tone="muted">
                      У аккаунта нет пароля email — смена пароля недоступна. Позже можно будет задать
                      пароль после привязки email.
                    </Text>
                  )}
                </Stack>
              </Panel>
              <Panel title="Сессии">
                <SessionsPanel onLoggedOut={() => navigate('/login', { replace: true })} />
              </Panel>
              <Panel title="Написать нам">
                <FeedbackForm onToast={setToast} />
              </Panel>
            </div>
            <Panel title="Опасная зона" className="ui-panel--danger">
              <DangerZone
                user={user}
                onDeleted={() => {
                  setToast('Аккаунт удалён')
                  navigate('/login', { replace: true })
                }}
              />
            </Panel>
          </>
        ) : null}
      </Stack>
      <V2AppearanceSurvey
        open={surveyOpen}
        appearance={appearance}
        onChange={setAppearance}
        onClose={() => setSurveyOpen(false)}
      />
      <Toast message={toast} onClose={closeToast} />
    </V2ShellLayout>
  )
}
