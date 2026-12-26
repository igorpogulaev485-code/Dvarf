import { useState } from 'react'
import { updateMe, type User } from '../../shared/api/auth'
import { ApiRequestError } from '../../shared/api/client'
import {
  ACCENT_SWATCHES,
  AppearanceAccentSwatch,
  AppearanceBgSwatch,
  AppearanceFontSwatch,
  Button,
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
  SegmentedControl,
  Stack,
  Text,
} from '../../ui'
import {
  ACCENT_TO_THEME,
  FONT_PAIRS,
  applyV2Appearance,
  saveV2Appearance,
  writeSurveyState,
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
      saveV2Appearance(draft)
      const updated = await updateMe({
        theme_id: ACCENT_TO_THEME[draft.accent],
        ability_colors: draft.abilityColors,
      })
      onSaved(updated, draft)
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Не удалось сохранить оформление')
    } finally {
      setPending(false)
    }
  }

  return (
    <Stack gap={16}>
      <div>
        <Text as="h3">Тема</Text>
        <Text tone="muted">Светлая L3 и тёмная I2. При смене темы запоминается последняя подложка этой темы.</Text>
        <SegmentedControl
          aria-label="Тема оформления"
          value={draft.theme}
          onChange={(id) => patch({ theme: id })}
          options={[
            { id: 'light-designer3', label: 'Светлая' },
            { id: 'leaf-classic', label: 'Тёмная' },
          ]}
        />
      </div>
      <div>
        <Text as="h3">Цвет акцента</Text>
        <div className="v2-swatch-grid">
          {ACCENT_SWATCHES.map((item) => (
            <AppearanceAccentSwatch
              key={item.id}
              id={item.id}
              name={item.name}
              ability={item.ability}
              hex={item.hex}
              color={item.token}
              selected={draft.accent === item.id}
              onSelect={(id) => patch({ accent: id })}
            />
          ))}
        </div>
      </div>
      <div>
        <Text as="h3">Подложка</Text>
        <div className="v2-swatch-grid">
          {bgs.map((item) => (
            <AppearanceBgSwatch
              key={item.id}
              id={item.id}
              name={item.name}
              preview={item.token}
              selected={selectedBg === item.id}
              onSelect={(id) =>
                patch(draft.theme === 'leaf-classic' ? { bgDark: id } : { bgLight: id })
              }
            />
          ))}
        </div>
      </div>
      <div>
        <Text as="h3">Шрифт</Text>
        <div className="v2-swatch-grid">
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
      </div>
      <div>
        <Text as="h3">Цвета характеристик</Text>
        <SegmentedControl
          aria-label="Цвета характеристик"
          value={draft.abilityColors}
          onChange={(id) => patch({ abilityColors: id })}
          options={[
            { id: 'identity', label: 'Уникальные (СИЛ…ХАР)' },
            { id: 'theme', label: 'Цвет темы' },
          ]}
        />
        <div className="v2-ability-preview" aria-hidden="true">
          {(['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((key) => (
            <span key={key} className="abil-block" data-abil={key}>
              {key === 'str'
                ? 'СИЛ'
                : key === 'dex'
                  ? 'ЛОВ'
                  : key === 'con'
                    ? 'ТЕЛ'
                    : key === 'int'
                      ? 'ИНТ'
                      : key === 'wis'
                        ? 'МДР'
                        : 'ХАР'}
            </span>
          ))}
        </div>
      </div>
      <div className="v2-appearance-preview">
        <Text tone="muted">Живое превью</Text>
        <div className="v2-appearance-preview__row">
          <Button type="button" tabIndex={-1}>
            Сохранить
          </Button>
          <Button type="button" variant="secondary" tabIndex={-1}>
            Из справочника
          </Button>
        </div>
      </div>
      <div className="v2-appearance-actions">
        <Button disabled={pending} onClick={() => void save()}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            writeSurveyState('pending')
            onRetakeSurvey()
          }}
        >
          Пройти опрос заново
        </Button>
      </div>
      <Text tone="muted">
        Цвет темы и цвета характеристик уходят в аккаунт ({user.email ?? 'профиль'}). Тема L3/I2,
        подложка и шрифт пока хранятся на этом устройстве: в API этих полей нет.
      </Text>
      {error ? <Text tone="danger">{error}</Text> : null}
    </Stack>
  )
}
