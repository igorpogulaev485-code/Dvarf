import type { CharacterSummary } from '../../shared/api/characters'
import { ShellButton, ShellCheck, ShellField, ShellInput, ShellLayer, ShellNote, ShellTag } from '../../ui/v2/ShellKit'
import { useCharacterTags } from '../characters/CharacterTagsDialog'
import { TAG_COLOR_OPTIONS, type CharacterListPrefs } from '../characters/characterListPrefs'

export function V2TagsDialog({
  open,
  characters,
  prefs,
  onClose,
  onChange,
}: {
  open: boolean
  characters: CharacterSummary[]
  prefs: CharacterListPrefs
  onClose: () => void
  onChange: (next: CharacterListPrefs) => void
}) {
  const t = useCharacterTags({ characters, prefs, onChange })
  function close() {
    t.resetForm()
    onClose()
  }
  return (
    <ShellLayer open={open} placement="side" title="Теги персонажей" className="v2-tags" onClose={close}>
      <div className="v2-form v2-tags__body">
        <p className="v2-account__lead">Теги хранятся в этом браузере — удобно фильтровать список кампаний и статусов.</p>
        {prefs.tags.length ? (
          prefs.tags.map((tag) => (
            <div key={tag.id} className="v2-tags__row">
              <ShellTag color={tag.color} selected={t.editingId === tag.id} onClick={() => t.startEdit(tag)}>
                {tag.name}
              </ShellTag>
              <ShellButton size="sm" tone="outline" onClick={() => t.startEdit(tag)}>
                Изменить
              </ShellButton>
              <ShellButton size="sm" tone="outline" onClick={() => t.deleteTag(tag.id)}>
                Удалить
              </ShellButton>
            </div>
          ))
        ) : (
          <ShellNote>Пока нет тегов — создайте первый ниже.</ShellNote>
        )}
        <div className="v2-form v2-tags__form">
          <div className="v2-tags__row">
            <h3 className="v2-account__h3">{t.editingTag ? `Тег «${t.editingTag.name}»` : 'Новый тег'}</h3>
            {t.editingId ? (
              <ShellButton size="sm" tone="outline" onClick={t.startCreate}>
                Новый
              </ShellButton>
            ) : null}
          </div>
          <ShellField label="Название" error={t.formError}>
            <ShellInput
              value={t.name}
              onChange={(event) => t.setName(event.target.value)}
              maxLength={40}
              placeholder="Например, кампания или статус"
            />
          </ShellField>
          <div className="v2-form__group">
            <span className="ui-shell-field__label">Цвет</span>
            <div className="v2-row" role="listbox" aria-label="Цвет тега">
              {TAG_COLOR_OPTIONS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  role="option"
                  aria-label={swatch}
                  aria-selected={t.color === swatch}
                  className={`v2-tags__swatch${t.color === swatch ? ' is-on' : ''}`}
                  style={{ background: swatch }}
                  onClick={() => t.setColor(swatch)}
                />
              ))}
            </div>
          </div>
          <div className="v2-form__group">
            <span className="ui-shell-field__label">Персонажи</span>
            {characters.length ? (
              <div className="v2-form__pair v2-tags__chars">
                {characters.map((character) => (
                  <ShellCheck
                    key={character.id}
                    checked={t.selectedCharacterIds.includes(character.id)}
                    onChange={() => t.toggleCharacter(character.id)}
                  >
                    {character.name}
                  </ShellCheck>
                ))}
              </div>
            ) : (
              <ShellNote>Сначала создайте персонажа.</ShellNote>
            )}
          </div>
          <div className="v2-row">
            <ShellButton onClick={t.saveTag}>{t.editingId ? 'Сохранить' : 'Создать'}</ShellButton>
            <ShellButton tone="outline" onClick={close}>
              Закрыть
            </ShellButton>
          </div>
        </div>
      </div>
    </ShellLayer>
  )
}
