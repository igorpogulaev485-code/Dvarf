import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CharacterTagsDialog } from '../../features/characters/CharacterTagsDialog'
import {
  CARD_SIZE_OPTIONS,
  characterMatchesTagFilter,
  loadCharacterListPrefs,
  saveCharacterListPrefs,
  tagsForCharacter,
  type CharacterListPrefs,
  type CharacterListTag,
} from '../../features/characters/characterListPrefs'
import { WelcomeDialog, useOnboardingState } from '../../features/onboarding'
import { readShellTourDone, readSurveyState } from '../../features/v2shell/v2Appearance'
import { V2GuestInvite, V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { getMe, type User } from '../../shared/api/auth'
import {
  createCharacter,
  deleteCharacter,
  getCharacter,
  listCharacters,
  updateCharacter,
  type CharacterSummary,
} from '../../shared/api/characters'
import { ApiRequestError, getAccessToken } from '../../shared/api/client'
import { RULES_EDITION_2024_OPEN } from '../../shared/dnd/rulesEdition2024'
import { formatClassLevelLabel } from '../../shared/dnd/classLevels'
import { prefetchSheetRoutes } from '../../shared/lazy/routes'
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  Input,
  LobbyAvatar,
  Stack,
  Text,
  Toast,
} from '../../ui'

export function V2CharactersPage() {
  const navigate = useNavigate()
  const authed = Boolean(getAccessToken())
  const [characters, setCharacters] = useState<CharacterSummary[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(authed)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [prefs, setPrefs] = useState<CharacterListPrefs>(() => loadCharacterListPrefs())
  const [filterTagIds, setFilterTagIds] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [tagsOpen, setTagsOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [welcomeSessionHide, setWelcomeSessionHide] = useState(false)
  const onboarding = useOnboardingState(user?.id ?? null)
  const closeToast = useCallback(() => setToast(null), [])

  const updatePrefs = useCallback((next: CharacterListPrefs) => {
    setPrefs(next)
    saveCharacterListPrefs(next)
  }, [])

  useEffect(() => {
    if (!authed) return
    let active = true
    setLoading(true)
    setError(null)
    void getMe()
      .then((me) => {
        if (active) setUser(me)
      })
      .catch(() => {
        if (active) setUser(null)
      })
    listCharacters()
      .then((items) => {
        if (!active) return
        setCharacters(items)
        prefetchSheetRoutes()
      })
      .catch((err: unknown) => {
        if (!active) return
        if (err instanceof ApiRequestError && err.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        setError(err instanceof ApiRequestError ? err.message : 'Не удалось загрузить персонажей')
        setCharacters([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authed, navigate, reloadKey])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return characters.filter((character) => {
      if (!characterMatchesTagFilter(prefs, character.id, filterTagIds)) return false
      if (!needle) return true
      const hay = [character.name, character.race_name, character.class_name, character.rules_edition]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(needle)
    })
  }, [characters, filterTagIds, prefs, query])

  function startCreate(edition: '2014' | '2024') {
    if (edition === '2024') navigate('/characters/create?edition=2024')
    else navigate('/characters/create')
  }

  if (!authed) {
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
          onLogin={() => navigate('/login')}
          onRegister={() => navigate('/register')}
        />
      </V2ShellLayout>
    )
  }

  const who = user?.display_name || user?.login || user?.email
  const subtitle = loading
    ? 'Загрузка…'
    : `${who ? `${who} · ` : ''}${visible.length === characters.length ? `${characters.length} в списке` : `${visible.length} из ${characters.length}`}`

  return (
    <V2ShellLayout
      title={`Мои персонажи${loading ? '' : ` (${characters.length})`}`}
      subtitle={subtitle}
      onCreate={() => {
        if (!RULES_EDITION_2024_OPEN) startCreate('2014')
        else setCreateOpen(true)
      }}
    >
      <Stack gap={16}>
        <div className="v2-chars-toolbar">
          <div className="v2-chars-sizes" role="group" aria-label="Размер карточек">
            {CARD_SIZE_OPTIONS.map((option) => (
              <Chip
                key={option.id}
                className={prefs.cardSize === option.id ? 'is-on' : undefined}
                labelProps={{
                  onClick: () => updatePrefs({ ...prefs, cardSize: option.id }),
                  'aria-pressed': prefs.cardSize === option.id,
                }}
              >
                {option.label}
              </Chip>
            ))}
          </div>
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по имени, расе, классу"
            aria-label="Поиск персонажей"
          />
          <Button variant="secondary" onClick={() => setTagsOpen(true)}>
            Теги{prefs.tags.length ? ` (${prefs.tags.length})` : ''}
          </Button>
        </div>
        {prefs.tags.length ? (
          <div className="v2-chars-tags" aria-label="Фильтр по тегам">
            {prefs.tags.map((tag) => {
              const on = filterTagIds.includes(tag.id)
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`character-list-tag${on ? ' is-on' : ''}`}
                  style={{ ['--tag-color' as string]: tag.color }}
                  aria-pressed={on}
                  onClick={() =>
                    setFilterTagIds((prev) =>
                      prev.includes(tag.id) ? prev.filter((id) => id !== tag.id) : [...prev, tag.id],
                    )
                  }
                >
                  {tag.name}
                </button>
              )
            })}
            {filterTagIds.length ? (
              <Button variant="ghost" onClick={() => setFilterTagIds([])}>
                Сбросить
              </Button>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <Stack gap={8}>
            <Text tone="danger">{error}</Text>
            <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>
              Повторить загрузку
            </Button>
          </Stack>
        ) : null}

        {loading ? <Text tone="muted">Загружаем персонажей…</Text> : null}

        {!loading && !visible.length ? (
          <EmptyState
            title={characters.length ? 'Нет совпадений' : 'Пока нет персонажей'}
            description={
              characters.length
                ? 'Сбросьте поиск или фильтр тегов.'
                : 'Список — твои герои в облаке. Создай первого: раса → черта → предыстория → класс → характеристики → прокачка, потом откроем лист.'
            }
            action={
              characters.length ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('')
                    setFilterTagIds([])
                  }}
                >
                  Сбросить фильтр
                </Button>
              ) : (
                <Button onClick={() => (RULES_EDITION_2024_OPEN ? setCreateOpen(true) : startCreate('2014'))}>
                  Создать персонажа
                </Button>
              )
            }
          />
        ) : null}

        {!loading && visible.length ? (
          <div className={`v2-char-grid v2-char-grid--${prefs.cardSize}`}>
            {visible.map((character) => (
              <V2CharacterCard
                key={character.id}
                character={character}
                tags={tagsForCharacter(prefs, character.id)}
                onDeleted={(id) => {
                  setCharacters((prev) => prev.filter((item) => item.id !== id))
                  const assignments = { ...prefs.assignments }
                  delete assignments[id]
                  updatePrefs({ ...prefs, assignments })
                  setToast('Персонаж удалён')
                }}
                onDuplicated={(copy) => {
                  setCharacters((prev) => [copy, ...prev])
                  setToast('Персонаж скопирован')
                }}
                onError={setToast}
              />
            ))}
          </div>
        ) : null}
      </Stack>

      <CharacterTagsDialog
        open={tagsOpen}
        characters={characters}
        prefs={prefs}
        onClose={() => setTagsOpen(false)}
        onChange={updatePrefs}
      />
      <Dialog
        open={createOpen}
        title="Новый персонаж"
        primaryLabel="Правила 2014"
        secondaryLabel="Отмена"
        onPrimary={() => {
          setCreateOpen(false)
          startCreate('2014')
        }}
        onSecondary={() => setCreateOpen(false)}
        showClose
        onDismiss={() => setCreateOpen(false)}
      >
        <Stack gap={10}>
          <Text>Выберите редакцию правил.</Text>
          {RULES_EDITION_2024_OPEN ? (
            <Button
              variant="secondary"
              onClick={() => {
                setCreateOpen(false)
                startCreate('2024')
              }}
            >
              Редакция 2024
            </Button>
          ) : null}
        </Stack>
      </Dialog>
      <WelcomeDialog
        open={
          Boolean(user) &&
          !loading &&
          onboarding.showWelcome &&
          !welcomeSessionHide &&
          readSurveyState() !== 'pending' &&
          readShellTourDone()
        }
        onChoose={onboarding.completeWelcome}
        onDismiss={() => setWelcomeSessionHide(true)}
      />
      <Toast message={toast} onClose={closeToast} />
    </V2ShellLayout>
  )
}

function V2CharacterCard({
  character,
  tags,
  onDeleted,
  onDuplicated,
  onError,
}: {
  character: CharacterSummary
  tags: CharacterListTag[]
  onDeleted: (id: string) => void
  onDuplicated: (copy: CharacterSummary) => void
  onError: (message: string) => void
}) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const isDraft = Boolean(character.is_draft)
  const href = isDraft ? `/characters/create/${character.id}` : `/characters/${character.id}`
  const subtitle = [
    character.race_name,
    formatClassLevelLabel(character.class_name, character.level) || null,
    `Редакция ${character.rules_edition}`,
  ]
    .filter(Boolean)
    .join(' · ')
  const hp =
    character.hp_current == null && character.hp_max == null
      ? 'HP —'
      : `${character.hp_current ?? '—'}/${character.hp_max ?? '—'}`
  const hpRatio =
    character.hp_current != null && character.hp_max != null && character.hp_max > 0
      ? Math.max(0, Math.min(1, character.hp_current / character.hp_max))
      : null

  async function duplicate() {
    setBusy(true)
    try {
      const detail = await getCharacter(character.id)
      const created = await createCharacter(detail.rules_edition, `${detail.name} (копия)`, {
        isDraft: Boolean(detail.is_draft),
      })
      const saved = await updateCharacter(created.id, {
        sheet_version: created.sheet_version,
        name: `${detail.name} (копия)`,
        level: detail.level,
        class_name: detail.class_name,
        race_name: detail.race_name,
        hp_current: detail.hp_current,
        hp_max: detail.hp_max,
        is_draft: detail.is_draft,
        sheet: detail.sheet,
      })
      onDuplicated(saved)
      setMenuOpen(false)
    } catch (err) {
      onError(err instanceof ApiRequestError ? err.message : 'Не удалось скопировать персонажа')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setDeleteError(null)
    try {
      await deleteCharacter(character.id)
      setConfirmOpen(false)
      onDeleted(character.id)
    } catch (err) {
      const message = err instanceof ApiRequestError ? err.message : 'Не удалось удалить персонажа'
      setDeleteError(message)
      onError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="v2-char-card">
      <div className="v2-char-card__top">
        {character.avatar_url ? (
          <img className="v2-char-card__photo" src={character.avatar_url} alt="" />
        ) : (
          <LobbyAvatar
            initial={character.name.slice(0, 1).toUpperCase() || '?'}
            size={64}
          />
        )}
        <div className="v2-char-card__copy">
          <h3>
            {character.name}
            {isDraft ? <span className="v2-char-card__draft">Черновик</span> : null}
          </h3>
          <p>{subtitle || (isDraft ? 'Создание не завершено' : 'Без расы/класса')}</p>
          <div className="v2-char-card__hp-row">
            <span className="v2-char-card__hp">{hp}</span>
            {hpRatio != null ? (
              <span className="v2-char-card__hp-track" aria-hidden="true">
                <span
                  className="v2-char-card__hp-fill"
                  style={{ width: `${Math.round(hpRatio * 100)}%` }}
                />
              </span>
            ) : null}
          </div>
          {tags.length ? (
            <div className="v2-char-card__tags">
              {tags.map((tag) => (
                <span
                  key={tag.id}
                  className="character-list-tag character-list-tag--sm"
                  style={{ ['--tag-color' as string]: tag.color }}
                >
                  {tag.name}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <Button
          icon
          variant="ghost"
          aria-label="Действия с персонажем"
          onClick={() => setMenuOpen(true)}
        >
          ⋯
        </Button>
      </div>
      <Button variant="secondary" onClick={() => navigate(href)}>
        {isDraft ? 'Продолжить' : 'Открыть'}
      </Button>
      <Dialog
        open={menuOpen}
        title={character.name}
        primaryLabel="Закрыть"
        onPrimary={() => setMenuOpen(false)}
        onSecondary={() => setMenuOpen(false)}
        closeOnBackdrop
      >
        <div className="v2-char-card__menu">
          <Button variant="secondary" onClick={() => navigate(href)}>
            {isDraft ? 'Продолжить создание' : 'Открыть лист'}
          </Button>
          {!isDraft ? (
            <Button
              variant="secondary"
              onClick={() => navigate(`/characters/${character.id}/classic`)}
            >
              Классический бланк и печать
            </Button>
          ) : null}
          <Button variant="secondary" disabled={busy} onClick={() => void duplicate()}>
            {busy ? 'Копируем…' : 'Дублировать'}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setMenuOpen(false)
              setDeleteError(null)
              setConfirmOpen(true)
            }}
          >
            Удалить
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={confirmOpen}
        title="Удалить персонажа?"
        primaryLabel={busy ? 'Удаляем…' : 'Удалить'}
        primaryVariant="danger"
        secondaryLabel="Отмена"
        busy={busy}
        onPrimary={() => void remove()}
        onSecondary={() => {
          if (!busy) setConfirmOpen(false)
        }}
      >
        <Stack gap={10}>
          <Text>
            Персонаж «{character.name}» будет удалён из вашего списка. Это действие нельзя отменить.
          </Text>
          {deleteError ? <Text tone="danger">{deleteError}</Text> : null}
        </Stack>
      </Dialog>
    </article>
  )
}
