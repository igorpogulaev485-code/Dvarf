import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { V2AppearancePanel } from '../../features/v2shell/V2AppearancePanel'
import {
  V2AccountCard,
  V2DangerCard,
  V2FeedbackCard,
  V2ProfileCard,
  V2SecurityCard,
  V2SessionsCard,
} from '../../features/v2shell/V2CabinetForms'
import { V2_SURVEY_EVENT, V2GuestInvite, V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import {
  applyV2Appearance,
  hydrateV2AppearanceFromUser,
  readV2Appearance,
  saveV2Appearance,
  type V2Appearance,
} from '../../features/v2shell/v2Appearance'
import { getMe, type User } from '../../shared/api/auth'
import { ApiRequestError, getAccessToken } from '../../shared/api/client'
import { Toast } from '../../ui'
import { ShellNote } from '../../ui/v2/ShellKit'

export function V2CabinetPage() {
  const navigate = useNavigate()
  const authed = Boolean(getAccessToken())
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(authed)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [appearance, setAppearance] = useState<V2Appearance>(() => readV2Appearance())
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
      onSurveyClose={setAppearance}
    >
      <div className="v2-cabinet">
        {user?.is_admin ? (
          <Link className="v2-link v2-cabinet__admin" to="/admin">
            Админка
          </Link>
        ) : null}
        {loading ? <ShellNote>Загружаем профиль…</ShellNote> : null}
        {error ? <ShellNote tone="error">{error}</ShellNote> : null}
        {user ? (
          <>
            <V2AccountCard title="Оформление">
              <V2AppearancePanel
                appearance={appearance}
                user={user}
                onChange={setAppearance}
                onSaved={(next, saved) => {
                  handleUser(next)
                  setAppearance(saved)
                  setToast('Оформление сохранено')
                }}
                onRetakeSurvey={() => {
                  saveV2Appearance(appearance)
                  window.dispatchEvent(new Event(V2_SURVEY_EVENT))
                }}
              />
            </V2AccountCard>
            <div className="v2-cabinet__pair">
              <V2ProfileCard
                user={user}
                onSaved={(next) => {
                  handleUser(next)
                  setToast('Профиль сохранён')
                }}
              />
              <V2SecurityCard user={user} onUserChange={handleUser} onMessage={setToast} />
            </div>
            <V2SessionsCard onLoggedOut={() => navigate('/login', { replace: true })} />
            <V2FeedbackCard onToast={setToast} />
            <V2DangerCard
              user={user}
              onDeleted={() => {
                setToast('Аккаунт удалён')
                navigate('/login', { replace: true })
              }}
            />
          </>
        ) : null}
      </div>
      <Toast message={toast} onClose={closeToast} />
    </V2ShellLayout>
  )
}
