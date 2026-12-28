import type { ReactNode } from 'react'
import type { User } from '../../shared/api/auth'
import { formatPhoneMask } from '../../shared/lib/phone'
import {
  ShellButton,
  ShellCheck,
  ShellField,
  ShellInput,
  ShellNote,
  ShellPassword,
  ShellPill,
  ShellSelect,
  ShellTextarea,
} from '../../ui/v2/ShellKit'
import { PROVIDERS, useAuthProviders } from '../cabinet/AuthProvidersPanel'
import { ACCEPT, isUploadedAvatar, useAvatarEditor } from '../cabinet/AvatarEditor'
import { useChangeEmailForm } from '../cabinet/ChangeEmailForm'
import { useChangePasswordForm } from '../cabinet/ChangePasswordForm'
import { useDangerZone } from '../cabinet/DangerZone'
import { TOPIC_OPTIONS, useFeedbackForm } from '../cabinet/FeedbackForm'
import { initialsFrom } from '../cabinet/ProfileAvatar'
import { useProfileForm } from '../cabinet/ProfileForm'
import { formatWhen, shortAgent, useSessions } from '../cabinet/SessionsPanel'

export function V2AccountCard({
  title,
  children,
  className = '',
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`v2-account ${className}`.trim()}>
      <h2 className="v2-account__title">{title}</h2>
      {children}
    </section>
  )
}

function Feedback({ error, success }: { error?: string | null; success?: string | null }) {
  return (
    <>
      {error ? <ShellNote tone="error">{error}</ShellNote> : null}
      {success ? <ShellNote tone="success">{success}</ShellNote> : null}
    </>
  )
}

function V2Avatar({ user, onChanged }: { user: User; onChanged: (user: User) => void }) {
  const { inputRef, error, pending, handleFile, handleDelete } = useAvatarEditor({ user, onChanged })
  return (
    <div className="v2-avatar-row">
      {user.avatar_url ? (
        <img className="v2-avatar" src={user.avatar_url} alt="" width={56} height={56} referrerPolicy="no-referrer" />
      ) : (
        <span className="v2-avatar" aria-hidden="true">
          {initialsFrom(user)}
        </span>
      )}
      <div className="v2-avatar-row__body">
        <div className="v2-row">
          <input
            ref={inputRef}
            hidden
            type="file"
            accept={ACCEPT}
            disabled={pending}
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <ShellButton size="sm" tone="soft" disabled={pending} onClick={() => inputRef.current?.click()}>
            {pending ? 'Загружаем…' : 'Загрузить фото'}
          </ShellButton>
          {isUploadedAvatar(user.avatar_url) ? (
            <ShellButton size="sm" tone="outline" disabled={pending} onClick={handleDelete}>
              Удалить
            </ShellButton>
          ) : null}
        </div>
        <p className="v2-account__hint">JPEG, PNG или WebP, до 2 МБ. Картинка обрежется до 256×256.</p>
        <Feedback error={error} />
      </div>
    </div>
  )
}

export function V2ProfileCard({ user, onSaved }: { user: User; onSaved: (user: User) => void }) {
  const form = useProfileForm({ user, onSaved })
  return (
    <V2AccountCard title="Профиль">
      <form className="v2-form" onSubmit={form.handleSubmit}>
        <V2Avatar user={user} onChanged={onSaved} />
        <ShellField label="Email" hint="Только просмотр. Смена — в блоке «Вход и безопасность».">
          <ShellInput value={user.email ?? ''} readOnly disabled />
        </ShellField>
        <div className="v2-form__pair">
          <ShellField label="Отображаемое имя">
            <ShellInput
              value={form.displayName}
              onChange={(event) => form.setDisplayName(event.target.value)}
              maxLength={128}
              autoComplete="nickname"
              placeholder="Как вас видеть в КриD20"
            />
          </ShellField>
          <ShellField label="ФИО">
            <ShellInput
              value={form.fullName}
              onChange={(event) => form.setFullName(event.target.value)}
              maxLength={255}
              autoComplete="name"
              placeholder="Необязательно"
            />
          </ShellField>
        </div>
        <ShellField label="Телефон" hint="Формат +7 (XXX) XXX-XX-XX.">
          <ShellInput
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={(event) => form.setPhone(formatPhoneMask(event.target.value))}
            autoComplete="tel"
            placeholder="+7 (___) ___-__-__"
          />
        </ShellField>
        <Feedback error={form.error} success={form.success} />
        <div className="v2-row">
          <ShellButton size="sm" type="submit" disabled={form.pending}>
            {form.pending ? 'Сохраняем…' : 'Сохранить'}
          </ShellButton>
        </div>
      </form>
    </V2AccountCard>
  )
}

function V2ChangeEmail({ currentEmail }: { currentEmail: string | null }) {
  const form = useChangeEmailForm({ currentEmail })
  if (!currentEmail) {
    return (
      <div className="v2-form">
        <h3 className="v2-account__h3">Смена email</h3>
        <p className="v2-account__hint">У аккаунта нет текущей почты — смена email недоступна.</p>
      </div>
    )
  }
  return (
    <form className="v2-form" onSubmit={form.handleSubmit} noValidate>
      <h3 className="v2-account__h3">Смена email</h3>
      <p className="v2-account__hint">
        Ссылка подтверждения уйдёт на <strong>{currentEmail}</strong>. Email сменится только после перехода по
        ссылке.
      </p>
      <ShellField label="Новый email">
        <ShellInput
          type="email"
          inputMode="email"
          autoComplete="email"
          value={form.newEmail}
          onChange={(event) => form.setNewEmail(event.target.value)}
          placeholder="new@mail.ru"
        />
      </ShellField>
      <Feedback error={form.error} success={form.message} />
      {form.debugUrl ? (
        <ShellNote>
          Ссылка для разработки (вместо письма):{' '}
          <a className="v2-link" href={form.debugUrl}>
            Подтвердить смену email
          </a>
        </ShellNote>
      ) : null}
      <ShellButton size="sm" block type="submit" disabled={form.pending}>
        {form.pending ? 'Отправляем…' : 'Отправить ссылку на текущую почту'}
      </ShellButton>
    </form>
  )
}

function V2ChangePassword({ onChanged }: { onChanged: () => void }) {
  const form = useChangePasswordForm({ onChanged })
  return (
    <form className="v2-form" onSubmit={form.handleSubmit} noValidate>
      <h3 className="v2-account__h3">Смена пароля</h3>
      <ShellField label="Текущий пароль">
        <ShellPassword
          autoComplete="current-password"
          required
          value={form.currentPassword}
          onChange={(event) => form.setCurrentPassword(event.target.value)}
        />
      </ShellField>
      <ShellField label="Новый пароль">
        <ShellPassword
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="Минимум 8 символов"
          value={form.newPassword}
          onChange={(event) => form.setNewPassword(event.target.value)}
        />
      </ShellField>
      <ShellField label="Повторите новый пароль">
        <ShellPassword
          autoComplete="new-password"
          required
          minLength={8}
          value={form.confirmPassword}
          onChange={(event) => form.setConfirmPassword(event.target.value)}
        />
      </ShellField>
      <Feedback error={form.error} success={form.success} />
      <div className="v2-row">
        <ShellButton size="sm" type="submit" disabled={form.pending}>
          {form.pending ? 'Сохраняем…' : 'Сменить пароль'}
        </ShellButton>
      </div>
    </form>
  )
}

export function V2SecurityCard({
  user,
  onUserChange,
  onMessage,
}: {
  user: User
  onUserChange: (user: User) => void
  onMessage: (message: string) => void
}) {
  const { linked, pending, handleLink, handleUnlink } = useAuthProviders({
    providers: user.providers,
    onUserChange,
    onMessage,
  })
  return (
    <V2AccountCard title="Вход и безопасность">
      <p className="v2-account__lead">
        Привязка позволяет входить в тот же аккаунт через Яндекс или VK, не создавая второй профиль.
      </p>
      <div className="v2-providers">
        {PROVIDERS.map((provider) => {
          const isLinked = linked.has(provider.id)
          return (
            <div key={provider.id} className="v2-provider">
              <span className="v2-provider__name">{provider.label}</span>
              <span className="v2-provider__state">
                {isLinked
                  ? provider.id === 'password'
                    ? 'Подключено · основной вход'
                    : 'Подключено'
                  : 'Не подключено'}
              </span>
              {provider.id === 'password' ? null : (
                <ShellButton
                  size="sm"
                  tone="soft"
                  disabled={pending !== null}
                  onClick={() => (isLinked ? handleUnlink(provider.id) : handleLink(provider.id))}
                >
                  {pending === provider.id ? '…' : isLinked ? 'Отвязать' : 'Привязать'}
                </ShellButton>
              )}
            </div>
          )
        })}
      </div>
      <div className="v2-form__pair v2-form__pair--wide">
        <V2ChangeEmail currentEmail={user.email} />
        {user.providers.includes('password') ? (
          <V2ChangePassword onChanged={() => onMessage('Пароль изменён')} />
        ) : (
          <div className="v2-form">
            <h3 className="v2-account__h3">Смена пароля</h3>
            <p className="v2-account__hint">
              У аккаунта нет пароля email — смена пароля недоступна. Позже можно будет задать пароль после
              привязки email.
            </p>
          </div>
        )}
      </div>
    </V2AccountCard>
  )
}

export function V2SessionsCard({ onLoggedOut }: { onLoggedOut: () => void }) {
  const s = useSessions({ onLoggedOut })
  return (
    <V2AccountCard title="Данные и аккаунт · Выход">
      <p className="v2-account__lead">Здесь видны устройства, где вы вошли. Можно завершить чужую или все сессии.</p>
      {s.loading ? <ShellNote>Загружаем сессии…</ShellNote> : null}
      <Feedback error={s.error} />
      {!s.loading && s.items.length === 0 ? <ShellNote>Активных сессий нет — войдите снова.</ShellNote> : null}
      {s.items.map((session) => (
        <div key={session.id} className="v2-session">
          <div className="v2-session__meta">
            <span className="v2-session__title">
              {shortAgent(session.user_agent)}
              {session.current ? ' · текущая' : ''}
            </span>
            <span className="v2-account__lead">
              {session.ip_address ? `${session.ip_address} · ` : ''}
              вход {formatWhen(session.created_at)} · активность {formatWhen(session.last_seen_at)}
            </span>
          </div>
          <ShellButton
            size="sm"
            tone="outline"
            disabled={s.pendingId !== null}
            onClick={() => void s.handleRevoke(session)}
          >
            {s.pendingId === session.id ? '…' : session.current ? 'Выйти' : 'Завершить'}
          </ShellButton>
        </div>
      ))}
      <div className="v2-row">
        <ShellButton
          size="sm"
          tone="soft"
          disabled={s.pendingId !== null || s.items.filter((item) => !item.current).length === 0}
          onClick={() => void s.handleRevokeOthers()}
        >
          {s.pendingId === 'others' ? 'Завершаем…' : 'Завершить остальные'}
        </ShellButton>
        <ShellButton
          size="sm"
          tone="danger"
          disabled={s.pendingId !== null || s.items.length === 0}
          onClick={() => void s.handleRevokeAll()}
        >
          {s.pendingId === 'all' ? 'Выходим…' : 'Выйти везде'}
        </ShellButton>
        <ShellButton
          size="sm"
          tone="outline"
          disabled={s.pendingId !== null}
          onClick={() => void s.handleLogout()}
        >
          {s.pendingId === 'logout' ? 'Выходим…' : 'Выйти только здесь'}
        </ShellButton>
      </div>
    </V2AccountCard>
  )
}

export function V2FeedbackCard({ onToast }: { onToast: (message: string) => void }) {
  const f = useFeedbackForm({ onToast })
  return (
    <V2AccountCard title="Написать нам">
      <div className="v2-form">
        <p className="v2-account__lead">Напишите про ошибку, вопрос или идею. Разберём сообщения вручную.</p>
        <div className="v2-form__group" role="group" aria-label="Тема сообщения">
          <span className="ui-shell-field__label">Тема</span>
          <div className="v2-row">
            {TOPIC_OPTIONS.map((option) => (
              <ShellPill key={option.id} selected={f.topic === option.id} onClick={() => f.setTopic(option.id)}>
                {option.label}
              </ShellPill>
            ))}
          </div>
        </div>
        <ShellField label="Сообщение" hint="От 1 до 4000 символов">
          <ShellTextarea
            value={f.body}
            onChange={(event) => f.setBody(event.target.value)}
            maxLength={4000}
            placeholder="Опишите коротко, что случилось или что хотите предложить"
            disabled={f.busy}
          />
        </ShellField>
        {f.characters.length > 0 || f.lobbies.length > 0 ? (
          <div className="v2-form__pair">
            {f.characters.length > 0 ? (
              <ShellField label="Персонаж (по желанию)">
                <ShellSelect value={f.characterId} onChange={(e) => f.setCharacterId(e.target.value)} disabled={f.busy}>
                  <option value="">Не указывать</option>
                  {f.characters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </ShellSelect>
              </ShellField>
            ) : null}
            {f.lobbies.length > 0 ? (
              <ShellField label="Лобби (по желанию)">
                <ShellSelect value={f.lobbyId} onChange={(e) => f.setLobbyId(e.target.value)} disabled={f.busy}>
                  <option value="">Не указывать</option>
                  {f.lobbies.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </ShellSelect>
              </ShellField>
            ) : null}
          </div>
        ) : null}
        <ShellCheck
          checked={f.anonymous}
          onChange={f.setAnonymous}
          disabled={f.busy}
          hint="Имя и почта не покажутся в разборе"
        >
          Отправить анонимно
        </ShellCheck>
        <Feedback error={f.error} success={f.sent ? 'Сообщение ушло, спасибо!' : null} />
        <div className="v2-row">
          <ShellButton size="sm" disabled={f.busy || !f.body.trim()} onClick={() => void f.onSubmit()}>
            {f.busy ? 'Отправляем…' : 'Отправить'}
          </ShellButton>
        </div>
      </div>
    </V2AccountCard>
  )
}

export function V2DangerCard({ user, onDeleted }: { user: User; onDeleted: () => void }) {
  const d = useDangerZone({ user, onDeleted })
  return (
    <V2AccountCard title="Опасная зона" className="v2-account--danger">
      <form className="v2-form" onSubmit={d.handleSubmit} noValidate>
        <p className="v2-account__lead">Удаление аккаунта необратимо: пропадут персонажи, профиль и привязки входа.</p>
        <div className="v2-form__pair">
          <ShellField label="Введите текущий email для подтверждения">
            <ShellInput
              type="email"
              autoComplete="off"
              value={d.confirmEmail}
              onChange={(event) => d.setConfirmEmail(event.target.value)}
              placeholder={user.email ?? 'email@mail.ru'}
            />
          </ShellField>
          {d.hasPassword ? (
            <ShellField label="Пароль">
              <ShellPassword
                autoComplete="current-password"
                value={d.password}
                onChange={(event) => d.setPassword(event.target.value)}
              />
            </ShellField>
          ) : null}
        </div>
        <Feedback error={d.error} />
        <div className="v2-row">
          <ShellButton size="sm" tone="danger" type="submit" disabled={d.pending}>
            {d.pending ? 'Удаляем…' : 'Удалить аккаунт навсегда'}
          </ShellButton>
        </div>
      </form>
    </V2AccountCard>
  )
}
