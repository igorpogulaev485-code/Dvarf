import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import cardMenuIcon from '../../assets/v2/card-menu.svg'
import { V2TagsDialog } from '../../features/v2shell/V2TagsDialog'
import {
  CARD_SIZE_OPTIONS,
  characterMatchesTagFilter,
  loadCharacterListPrefs,
  saveCharacterListPrefs,
  tagsForCharacter,
  type CharacterListPrefs,
  type CharacterListTag,
} from '../../features/characters/characterListPrefs'
import { useOnboardingState } from '../../features/onboarding'
import { WELCOME } from '../../features/onboarding/copy.ru'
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
import { CharacterTile, Dialog, EmptyState, Stack, Text, Toast } from '../../ui'
import { ShellButton, ShellGlyph, ShellLayer, ShellNote, ShellPill, ShellTag } from '../../ui/v2/ShellKit'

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

  const visible = useMemo(
    () => characters.filter((character) => characterMatchesTagFilter(prefs, character.id, filterTagIds)),
    [characters, filterTagIds, prefs],
  )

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
      <div className="v2-chars">
        <div className="v2-chars__toolbar">
          <div className="v2-row" role="group" aria-label="Размер карточек">
            {CARD_SIZE_OPTIONS.map((option) => (
              <ShellPill
                key={option.id}
                shape="seg"
                selected={prefs.cardSize === option.id}
                onClick={() => updatePrefs({ ...prefs, cardSize: option.id })}
              >
                {option.label}
              </ShellPill>
            ))}
          </div>
          <ShellPill shape="seg" className="v2-chars__tags-btn" onClick={() => setTagsOpen(true)}>
            Теги{prefs.tags.length ? ` (${prefs.tags.length})` : ''}
          </ShellPill>
        </div>
        {prefs.tags.length ? (
          <div className="v2-row v2-chars__tags" role="group" aria-label="Фильтр по тегам">
            {prefs.tags.map((tag) => (
              <ShellTag
                key={tag.id}
                color={tag.color}
                selected={filterTagIds.includes(tag.id)}
                onClick={() =>
                  setFilterTagIds((prev) =>
                    prev.includes(tag.id) ? prev.filter((id) => id !== tag.id) : [...prev, tag.id],
                  )
                }
              >
                {tag.name}
              </ShellTag>
            ))}
            {filterTagIds.length ? (
              <ShellPill size="sm" onClick={() => setFilterTagIds([])}>
                Сбросить
              </ShellPill>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="v2-row">
            <ShellNote tone="error">{error}</ShellNote>
            <ShellButton tone="soft" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
              Повторить загрузку
            </ShellButton>
          </div>
        ) : null}

        {loading ? <ShellNote>Загружаем персонажей…</ShellNote> : null}

        {!loading && !visible.length ? (
          <EmptyState
            title={characters.length ? 'Нет совпадений' : 'Пока нет персонажей'}
            description={
              characters.length
                ? 'Сбросьте фильтр тегов.'
                : 'Список — твои герои в облаке. Создай первого: раса → черта → предыстория → класс → характеристики → прокачка, потом откроем лист.'
            }
            action={
              characters.length ? (
                <ShellButton tone="soft" onClick={() => setFilterTagIds([])}>
                  Сбросить фильтр
                </ShellButton>
              ) : (
                <ShellButton onClick={() => (RULES_EDITION_2024_OPEN ? setCreateOpen(true) : startCreate('2014'))}>
                  Создать персонажа
                </ShellButton>
              )
            }
          />
        ) : null}

        {!loading && visible.length ? (
          <div className={`v2-shell__grid v2-chars__grid v2-chars__grid--${prefs.cardSize}`}>
            {visible.map((character) => (
              <V2CharacterCard
                key={character.id}
                character={character}
                size={prefs.cardSize}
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
      </div>

      <V2TagsDialog
        open={tagsOpen}
        characters={characters}
        prefs={prefs}
        onClose={() => setTagsOpen(false)}
        onChange={updatePrefs}
      />
      <ShellLayer
        open={createOpen}
        placement="corner"
        kicker="Зал летописей"
        title="Какие правила берём?"
        className="v2-fork"
        onClose={() => setCreateOpen(false)}
      >
        <p className="v2-fork__lead">
          Редакция фиксируется при создании. Когда 2024 доработаем, этот же шаг сразу поведёт в нужную форму.
        </p>
        <button
          type="button"
          className="v2-fork__card"
          onClick={() => {
            setCreateOpen(false)
            startCreate('2014')
          }}
        >
          <span className="v2-fork__name">Правила 2014</span>
          <span className="v2-fork__hint">Классика большинства столов в СНГ. Готово: создание, лист и стол.</span>
        </button>
        {RULES_EDITION_2024_OPEN ? (
          <button
            type="button"
            className="v2-fork__card"
            onClick={() => {
              setCreateOpen(false)
              startCreate('2024')
            }}
          >
            <span className="v2-fork__name">
              Правила 2024 <span className="v2-fork__badge">бета</span>
            </span>
            <span className="v2-fork__hint">Новая редакция правил. Здесь же откроется создание персонажа 2024.</span>
          </button>
        ) : null}
      </ShellLayer>
      <ShellLayer
        open={
          Boolean(user) &&
          !loading &&
          onboarding.showWelcome &&
          !welcomeSessionHide &&
          readSurveyState() !== 'pending' &&
          readShellTourDone()
        }
        placement="center"
        title={WELCOME.title}
        className="v2-offer"
        onClose={() => setWelcomeSessionHide(true)}
      >
        <p className="v2-offer__body">{WELCOME.body}</p>
        <p className="v2-offer__note">{WELCOME.question}</p>
        <div className="v2-menu" role="group" aria-label={WELCOME.question}>
          <ShellButton size="lg" block onClick={() => onboarding.completeWelcome('dnd_new')}>
            {WELCOME.dndNew}
          </ShellButton>
          <ShellButton size="lg" tone="soft" block onClick={() => onboarding.completeWelcome('product_new')}>
            {WELCOME.productNew}
          </ShellButton>
          <ShellButton size="lg" tone="outline" block onClick={() => onboarding.completeWelcome('skip')}>
            {WELCOME.skip}
          </ShellButton>
        </div>
      </ShellLayer>
      <Toast message={toast} onClose={closeToast} />
    </V2ShellLayout>
  )
}

function V2CharacterCard({
  character,
  size,
  tags,
  onDeleted,
  onDuplicated,
  onError,
}: {
  character: CharacterSummary
  size: CharacterListPrefs['cardSize']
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
      ? 'Хиты —'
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
    <>
      <CharacterTile
        size={size}
        className="ui-character-tile--list"
        name={character.name}
        subtitle={subtitle || (isDraft ? 'Создание не завершено' : 'Без расы/класса')}
        hpLine={hp}
        hpRatio={hpRatio}
        avatarUrl={character.avatar_url}
        draft={isDraft}
        classNameForArt={character.class_name}
        badge={
          tags.length && size !== 'compact' ? (
            <span className="ui-character-tile__tags">
              {tags.map((tag) => (
                <ShellTag key={tag.id} color={tag.color} small>
                  {tag.name}
                </ShellTag>
              ))}
            </span>
          ) : null
        }
        menu={
          <button
            type="button"
            className="ui-character-tile__more"
            aria-label={`Действия с персонажем ${character.name}`}
            onClick={() => setMenuOpen(true)}
          >
            <ShellGlyph src={cardMenuIcon} width={18} />
          </button>
        }
        actionLabel={isDraft ? 'Продолжить' : 'Открыть'}
        onAction={() => navigate(href)}
      />
      <ShellLayer open={menuOpen} placement="float" title={character.name} onClose={() => setMenuOpen(false)}>
        <div className="v2-menu">
          <ShellButton size="card" tone="soft" block onClick={() => navigate(href)}>
            {isDraft ? 'Продолжить создание' : 'Открыть лист'}
          </ShellButton>
          {!isDraft ? (
            <ShellButton
              size="card"
              tone="outline"
              block
              onClick={() => navigate(`/characters/${character.id}/classic`)}
            >
              Классический бланк и печать
            </ShellButton>
          ) : null}
          <ShellButton size="card" tone="outline" block disabled={busy} onClick={() => void duplicate()}>
            {busy ? 'Копируем…' : 'Дублировать'}
          </ShellButton>
          <ShellButton
            size="card"
            tone="danger"
            block
            onClick={() => {
              setMenuOpen(false)
              setDeleteError(null)
              setConfirmOpen(true)
            }}
          >
            Удалить
          </ShellButton>
        </div>
      </ShellLayer>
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
    </>
  )
}
