import { useState } from 'react'
import { type User } from '../../shared/api/auth'
import { ApiRequestError } from '../../shared/api/client'
import {
  ACCENT_SWATCHES,
  AppearanceAccentSwatch,
  AppearanceBgSwatch,
  AppearanceFontSwatch,
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
} from '../../ui'
import { ShellButton, ShellNote, ShellPill } from '../../ui/v2/ShellKit'
import { V2_ABILITIES } from './V2AppearanceSurvey'
import {
  FONT_PAIRS,
  applyV2Appearance,
  persistSurveyStateToAccount,
  persistV2AppearanceToAccount,
  type V2Appearance,
} from './v2Appearance'

type V2AppearancePanelProps = {
  appearance: V2Appearance
  user: User
  onChange: (next: V2Appearance) => void
  onSaved: (user: User, appearance: V2Appearance) => void
  onRetakeSurvey: () => void
}

export function V2AppearancePanel({
  appearance,
  user,
  onChange,
  onSaved,
  onRetakeSurvey,
}: V2AppearancePanelProps) {
  const [draft, setDraft] = useState(appearance)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const bgs = draft.theme === 'leaf-classic' ? DARK_BG_SWATCHES : LIGHT_BG_SWATCHES
  const selectedBg = draft.theme === 'leaf-classic' ? draft.bgDark : draft.bgLight

  function patch(next: Partial<V2Appearance>) {
    const merged = { ...draft, ...next }
    setDraft(merged)
    onChange(merged)
    applyV2Appearance(merged)
  }

  async function save() {
    setPending(true)
    setError(null)
    try {
      const updated = await persistV2AppearanceToAccount(draft)
      if (updated) onSaved(updated, draft)
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Не удалось сохранить оформление')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="v2-appearance">
      <div className="v2-appearance__col">
        <section className="v2-appearance__block">
          <h3 className="v2-account__h3">Тема</h3>
          <p className="v2-account__hint">
            Светлая L3 и тёмная I2. При смене темы вспоминается последняя подложка этой темы. Хранится в
            аккаунте ({user.email ?? 'профиль'}).
          </p>
          <div className="v2-row" role="group" aria-label="Тема оформления">
            <ShellPill selected={draft.theme === 'light-designer3'} onClick={() => patch({ theme: 'light-designer3' })}>
              Светлая
            </ShellPill>
            <ShellPill selected={draft.theme === 'leaf-classic'} onClick={() => patch({ theme: 'leaf-classic' })}>
              Тёмная
            </ShellPill>
          </div>
        </section>
        <section className="v2-appearance__block">
          <h3 className="v2-account__h3">Подложки</h3>
          <p className="v2-account__hint">
            Готовые варианты, по 6 на тему. Рисунок — тонкий паттерн на холсте, карточки без него.
          </p>
          <div className="v2-bg-row">
            {bgs.map((item) => (
              <AppearanceBgSwatch
                key={item.id}
                id={item.id}
                name={item.name}
                preview={item.token}
                fluid
                selected={selectedBg === item.id}
                onSelect={(id) => patch(draft.theme === 'leaf-classic' ? { bgDark: id } : { bgLight: id })}
              />
            ))}
          </div>
        </section>
        <section className="v2-appearance__block">
          <h3 className="v2-account__h3">Шрифт</h3>
          <p className="v2-account__hint">
            Шесть пар: заголовки и текст. Декоративные — только в заголовках. Настройка хранится в аккаунте и
            сразу одинаковая на всех устройствах.
          </p>
          <div className="v2-font-grid">
            {FONT_PAIRS.map((item) => (
              <AppearanceFontSwatch
                key={item.id}
                id={item.id}
                name={item.name}
                display={item.display}
                ui={item.ui}
                selected={draft.font === item.id}
                onSelect={(id) => patch({ font: id })}
              />
            ))}
          </div>
        </section>
        <div className="v2-appearance__retake">
          <ShellButton
            size="sm"
            tone="soft"
            onClick={() => {
              void persistSurveyStateToAccount('pending').catch(() => undefined)
              onRetakeSurvey()
            }}
          >
            Пройти опрос заново
          </ShellButton>
          <p className="v2-account__hint">Короткий опрос оформления. Ответы пишутся в аккаунт.</p>
        </div>
      </div>

      <div className="v2-appearance__col">
        <section className="v2-appearance__block v2-appearance__block--accent">
          <h3 className="v2-account__h3">Цвет акцента</h3>
          <p className="v2-account__hint">
            Шесть цветов темы. Цвет красит кнопки, вкладки, фильтры и заголовки панелей. Пергамент общий.
            Листва — по умолчанию.
          </p>
          <div className="v2-accent-grid">
            {ACCENT_SWATCHES.map((item) => (
              <AppearanceAccentSwatch
                key={item.id}
                id={item.id}
                name={item.name}
                ability={item.ability}
                hex={item.hex}
                color={item.token}
                fluid
                selected={draft.accent === item.id}
                onSelect={(id) => patch({ accent: id })}
              />
            ))}
          </div>
        </section>
        <section className="v2-appearance__block">
          <h3 className="v2-account__h3">Цвета характеристик</h3>
          <p className="v2-account__hint">
            Уникальные цвета — понятнее на глаз. Один цвет темы — спокойнее, если пёстрое режет.
          </p>
          <div className="v2-row v2-row--tight" role="group" aria-label="Цвета характеристик">
            <ShellPill
              shape="flat"
              selected={draft.abilityColors === 'identity'}
              onClick={() => patch({ abilityColors: 'identity' })}
            >
              Уникальные (СИЛ…ХАР)
            </ShellPill>
            <ShellPill
              shape="flat"
              selected={draft.abilityColors === 'theme'}
              onClick={() => patch({ abilityColors: 'theme' })}
            >
              Цвет темы
            </ShellPill>
          </div>
          <div className="v2-row v2-row--tight v2-appearance__abils" aria-hidden="true">
            {V2_ABILITIES.map((item) => (
              <span key={item.id} className="v2-abil-badge" data-abil={item.id}>
                {item.label}
              </span>
            ))}
          </div>
          <div className="v2-chrome-preview">
            <p className="v2-account__hint">Превью хрома</p>
            <div className="v2-row v2-row--tight">
              <ShellButton size="sm" disabled={pending} onClick={() => void save()}>
                {pending ? 'Сохраняем…' : 'Сохранить'}
              </ShellButton>
              <span className="v2-chrome-preview__btn" aria-hidden="true">
                Из справочника
              </span>
              <span className="v2-chrome-preview__chip is-on" aria-hidden="true">
                Бой
              </span>
              <span className="v2-chrome-preview__chip" aria-hidden="true">
                Инвентарь
              </span>
            </div>
            {error ? <ShellNote tone="error">{error}</ShellNote> : null}
          </div>
        </section>
      </div>
    </div>
  )
}
