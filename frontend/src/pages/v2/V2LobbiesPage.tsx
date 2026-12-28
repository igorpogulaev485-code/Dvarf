import { V2AccountCard } from '../../features/v2shell/V2CabinetForms'
import { V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import type { LobbyRulesEdition, LobbySummary } from '../../shared/api/lobbies'
import { RULES_EDITION_2024_OPEN } from '../../shared/dnd/rulesEdition2024'
import { EmptyState } from '../../ui'
import { ShellButton, ShellField, ShellInput, ShellNote, ShellSelect } from '../../ui/v2/ShellKit'
import { useLobbiesPage } from '../LobbiesPage'

function roleOf(lobby: LobbySummary) {
  if (lobby.is_owner) return 'Вы мастер'
  if (lobby.is_comaster) return 'Вы сомастер'
  if (lobby.is_observer) return 'Вы наблюдатель'
  return 'Участник'
}

/** Список лобби в оболочке v2. Сам стол и страница лобби — Этап 5. */
export function V2LobbiesPage() {
  const l = useLobbiesPage()
  return (
    <V2ShellLayout
      title="Лобби"
      subtitle="Место игры: код и QR для игроков, внутри — сеттинг и сессии"
      activeNav="lobbies"
      showCreate={false}
    >
      <div className="v2-lobbies">
        <div className="v2-row">
          <ShellButton
            size="card"
            tone={l.createOpen ? 'soft' : 'primary'}
            aria-expanded={l.createOpen}
            onClick={() => l.setCreateOpen((open) => !open)}
          >
            {l.createOpen ? 'Скрыть форму' : 'Создать'}
          </ShellButton>
        </div>

        {l.createOpen ? (
          <V2AccountCard title="Создать лобби">
            <form className="v2-form" onSubmit={l.onCreate}>
              <div className="v2-form__pair">
                <ShellField label="Название">
                  <ShellInput
                    value={l.name}
                    onChange={(e) => l.setName(e.target.value)}
                    placeholder="Стол пятницы, кампания…"
                    autoFocus
                  />
                </ShellField>
                {RULES_EDITION_2024_OPEN ? (
                  <ShellField
                    label="Редакция"
                    hint="Задаётся при создании и больше не меняется. За стол садятся только персонажи этой редакции."
                  >
                    <ShellSelect
                      value={l.rulesEdition}
                      onChange={(e) =>
                        l.setRulesEdition((e.target.value === '2024' ? '2024' : '2014') as LobbyRulesEdition)
                      }
                      data-testid="lobby-create-rules-edition"
                      aria-label="Редакция лобби"
                    >
                      <option value="2014">D&D 2014</option>
                      <option value="2024">D&D 2024</option>
                    </ShellSelect>
                  </ShellField>
                ) : null}
              </div>
              <div className="v2-row">
                <ShellButton size="sm" type="submit" disabled={l.creating}>
                  {l.creating ? 'Создаём…' : 'Создать лобби'}
                </ShellButton>
              </div>
              <p className="v2-account__lead">
                После создания вы — мастер этого лобби. Код и QR появятся на странице лобби.
              </p>
            </form>
          </V2AccountCard>
        ) : null}

        {l.error ? <ShellNote tone="error">{l.error}</ShellNote> : null}

        {l.loading ? (
          <ShellNote>Загружаем лобби…</ShellNote>
        ) : l.sortedItems.length === 0 ? (
          <EmptyState title="Пока нет лобби" description="Нажмите «Создать» или зайдите по коду или QR от мастера." />
        ) : (
          <div className="v2-shell__grid">
            {l.sortedItems.map((lobby) => (
              <article key={lobby.id} className={`v2-lobby${lobby.has_open_session ? ' is-live' : ''}`}>
                <h2 className="v2-lobby__name">{lobby.name}</h2>
                <p className="v2-lobby__meta">
                  {roleOf(lobby)} · персонажей: {lobby.member_count}
                  {lobby.invite_code ? ` · код ${lobby.invite_code}` : ''}
                </p>
                {lobby.has_open_session ? <span className="v2-lobby__live">Идёт игра</span> : null}
                <div className="v2-lobby__actions">
                  {lobby.has_open_session && lobby.open_session_id ? (
                    <ShellButton size="card" onClick={() => l.navigate(`/sessions/${lobby.open_session_id}`)}>
                      За стол
                    </ShellButton>
                  ) : null}
                  <ShellButton size="card" tone="soft" onClick={() => l.navigate(`/lobbies/${lobby.id}`)}>
                    Открыть
                  </ShellButton>
                </div>
              </article>
            ))}
          </div>
        )}

        <V2AccountCard title="Войти по коду">
          <p className="v2-account__lead">
            Есть код от мастера? Введите его на странице входа или впишите в карточку персонажа.
          </p>
          <div className="v2-row">
            <ShellButton size="sm" tone="soft" onClick={() => l.navigate('/join')}>
              Ввести код
            </ShellButton>
          </div>
        </V2AccountCard>
      </div>
    </V2ShellLayout>
  )
}
