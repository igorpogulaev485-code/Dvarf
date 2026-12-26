import { useState } from 'react'
import {
  ACCENT_SWATCHES,
  AppearanceAccentSwatch,
  AppearanceBgSwatch,
  AppearanceFontSwatch,
  Button,
  DARK_BG_SWATCHES,
  Dialog,
  LIGHT_BG_SWATCHES,
  SegmentedControl,
  Stack,
  Text,
} from '../../ui'
import {
  FONT_PAIRS,
  applyV2Appearance,
  persistV2AppearanceToAccount,
  persistSurveyStateToAccount,
  type V2Appearance,
} from './v2Appearance'

type Phase = 'offer' | 'questions' | 'finale'

type V2AppearanceSurveyProps = {
  open: boolean
  appearance: V2Appearance
  onChange: (next: V2Appearance) => void
  onClose: () => void
}

const THEME_CHOICES: { id: 'light' | 'dark' | 'skip'; title: string; hint: string }[] = [
  { id: 'light', title: 'Днём, при свете окна', hint: 'Светлая тема — бумага на столе.' },
  { id: 'dark', title: 'Вечером, при лампе или ночью', hint: 'Тёмная тема — меньше бликов.' },
  { id: 'skip', title: 'Не важно', hint: 'Оставим светлую, как в летописи по умолчанию.' },
]

export function V2AppearanceSurvey({ open, appearance, onChange, onClose }: V2AppearanceSurveyProps) {
  const [phase, setPhase] = useState<Phase>('offer')
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(appearance)
  const bgs = draft.theme === 'leaf-classic' ? DARK_BG_SWATCHES : LIGHT_BG_SWATCHES
  const selectedBg = draft.theme === 'leaf-classic' ? draft.bgDark : draft.bgLight

  const previewName = 'Элара Ветролист'

  function patch(next: Partial<V2Appearance>) {
    const merged = { ...draft, ...next }
    setDraft(merged)
    onChange(merged)
    applyV2Appearance(merged)
  }

  function finish(state: 'later' | 'done') {
    if (state === 'done') {
      void persistV2AppearanceToAccount(draft, 'done').catch(() => {
        void persistSurveyStateToAccount('done')
      })
    } else {
      void persistSurveyStateToAccount('later').catch(() => {
        /* local cache already written inside persist when possible */
      })
    }
    onClose()
    setPhase('offer')
    setStep(0)
  }

  const question = (() => {
    if (step === 0) {
      return (
        <Stack gap={12}>
          <Text as="h2">Когда обычно садишься за стол?</Text>
          <Text tone="muted">Свет вокруг меняет, как читается лист.</Text>
          {THEME_CHOICES.map((choice) => {
            const on =
              choice.id === 'skip'
                ? false
                : choice.id === 'dark'
                  ? draft.theme === 'leaf-classic'
                  : draft.theme === 'light-designer3'
            return (
              <button
                key={choice.id}
                type="button"
                className={`v2-survey-choice${on ? ' is-on' : ''}`}
                onClick={() =>
                  patch({
                    theme: choice.id === 'dark' ? 'leaf-classic' : 'light-designer3',
                  })
                }
              >
                <strong>{choice.title}</strong>
                <span>{choice.hint}</span>
              </button>
            )
          })}
        </Stack>
      )
    }
    if (step === 1) {
      return (
        <Stack gap={12}>
          <Text as="h2">Какая подложка ближе?</Text>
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
        </Stack>
      )
    }
    if (step === 2) {
      return (
        <Stack gap={12}>
          <Text as="h2">Какой цвет темы?</Text>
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
        </Stack>
      )
    }
    if (step === 3) {
      return (
        <Stack gap={12}>
          <Text as="h2">Какая шрифтовая пара?</Text>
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
        </Stack>
      )
    }
    return (
      <Stack gap={12}>
        <Text as="h2">Цвета характеристик</Text>
        <SegmentedControl
          aria-label="Цвета характеристик"
          value={draft.abilityColors}
          onChange={(id) => patch({ abilityColors: id })}
          options={[
            { id: 'identity', label: 'Уникальные' },
            { id: 'theme', label: 'Цвет темы' },
          ]}
        />
      </Stack>
    )
  })()

  if (!open) return null

  if (phase === 'offer') {
    return (
      <Dialog
        open
        title="Подберём оформление стола?"
        primaryLabel="Настроить сейчас"
        secondaryLabel="Потом"
        onPrimary={() => setPhase('questions')}
        onSecondary={() => finish('later')}
        onDismiss={() => finish('later')}
        showClose
      >
        <Stack gap={10}>
          <Text>
            Несколько коротких вопросов — и оболочка станет ближе к твоему столу: свет, бумага,
            пигмент и характер букв. Если не сейчас, спрос всегда можно пройти позже.
          </Text>
          <Text tone="muted">
            Опрос всегда можно открыть в разделе Кабинет → Оформление → «Пройти опрос заново». Там
            же каждым пункт правится руками.
          </Text>
        </Stack>
      </Dialog>
    )
  }

  if (phase === 'finale') {
    return (
      <Dialog
        open
        title="Оформление подобрано"
        primaryLabel="Сохранить"
        secondaryLabel="Ещё раз"
        onPrimary={() => finish('done')}
        onSecondary={() => {
          setPhase('questions')
          setStep(0)
        }}
      >
        <Stack gap={10}>
          <Text>
            Тема {draft.theme === 'leaf-classic' ? 'тёмная' : 'светлая'}, акцент и шрифт уже стоят
            на живом превью. Сохранение запишет выбор в аккаунт.
          </Text>
          <aside className="v2-survey-preview">
            <strong className="v2-survey-preview__name">{previewName}</strong>
            <span className="v2-survey-preview__meta">Друид 5 · полуэльф · 27 хитов</span>
          </aside>
        </Stack>
      </Dialog>
    )
  }

  return (
    <div className="v2-survey-layer" role="dialog" aria-modal="true" aria-label="Опрос оформления">
      <div className="v2-survey-card">
        <p className="v2-help__kicker">Вопрос {step + 1} из 5</p>
        <div className="v2-survey-progress" aria-hidden="true">
          <span style={{ width: `${((step + 1) / 5) * 100}%` }} />
        </div>
        {question}
        <div className="v2-survey-card__nav">
          <Button
            variant="ghost"
            disabled={step === 0}
            onClick={() => setStep((value) => Math.max(0, value - 1))}
          >
            Назад
          </Button>
          <Button variant="secondary" onClick={() => finish('later')}>
            Пропустить
          </Button>
          <Button
            onClick={() => {
              if (step >= 4) setPhase('finale')
              else setStep((value) => value + 1)
            }}
          >
            Дальше
          </Button>
        </div>
      </div>
      <aside className="v2-survey-preview">
        <p className="v2-help__kicker">Живое превью</p>
        <strong className="v2-survey-preview__name">{previewName}</strong>
        <span className="v2-survey-preview__meta">Друид 5 · полуэльф · 27 хитов</span>
        <div className="v2-survey-preview__abils">
          <span>СИЛ 10</span>
          <span>ЛОВ 14</span>
          <span>ТЕЛ 13</span>
          <span>ИНТ 12</span>
          <span>МДР 16</span>
          <span>ХАР 8</span>
        </div>
      </aside>
    </div>
  )
}
