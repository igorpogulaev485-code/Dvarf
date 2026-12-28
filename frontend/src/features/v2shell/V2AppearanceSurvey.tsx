import { useEffect, useState, type ReactNode } from 'react'
import {
  ACCENT_SWATCHES,
  AppearanceAccentSwatch,
  AppearanceBgSwatch,
  AppearanceFontSwatch,
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
} from '../../ui'
import { ShellButton, ShellChoice, ShellLayer, ShellPill } from '../../ui/v2/ShellKit'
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
  /** Вопросы и финал занимают всю рабочую область оболочки. */
  onBareChange?: (bare: boolean) => void
}

const THEME_CHOICES: { id: 'light' | 'dark' | 'skip'; title: string; hint: string }[] = [
  { id: 'light', title: 'Днём, при свете окна', hint: 'Светлая тема — бумага на столе.' },
  { id: 'dark', title: 'Вечером, при лампе или ночью', hint: 'Тёмная тема — меньше бликов.' },
  { id: 'skip', title: 'Не важно', hint: 'Оставим светлую, как в летописи по умолчанию.' },
]

export const V2_ABILITIES = [
  { id: 'str', label: 'СИЛ', score: 10 },
  { id: 'dex', label: 'ЛОВ', score: 14 },
  { id: 'con', label: 'ТЕЛ', score: 13 },
  { id: 'int', label: 'ИНТ', score: 12 },
  { id: 'wis', label: 'МДР', score: 16 },
  { id: 'cha', label: 'ХАР', score: 8 },
] as const

function modifier(score: number) {
  const value = Math.floor((score - 10) / 2)
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`
}

function SurveyPreview() {
  return (
    <aside className="v2-survey-preview" aria-label="Живое превью оформления">
      <p className="v2-survey-preview__kicker">Живое превью</p>
      <div className="v2-survey-preview__sheet">
        <div className="v2-survey-preview__head">
          <span className="v2-survey-preview__avatar" aria-hidden="true">
            Э
          </span>
          <span className="v2-survey-preview__who">
            <strong className="v2-survey-preview__name">Элара Ветролист</strong>
            <span className="v2-survey-preview__meta">Друид 5 · полуэльф · 27 хитов</span>
          </span>
        </div>
        <div className="v2-survey-preview__abils">
          {V2_ABILITIES.map((item) => (
            <span key={item.id} className="v2-survey-preview__abil" data-abil={item.id}>
              <span className="v2-survey-preview__abil-label">{item.label}</span>
              <span className="v2-survey-preview__abil-score">{item.score}</span>
              <span className="v2-survey-preview__abil-mod">{modifier(item.score)}</span>
            </span>
          ))}
        </div>
        <div className="v2-survey-preview__actions" aria-hidden="true">
          <span className="v2-survey-preview__btn v2-survey-preview__btn--on">Бросок</span>
          <span className="v2-survey-preview__btn">Каст</span>
        </div>
        <p className="v2-survey-preview__flavor">
          В кроне ещё светло, а на листе уже ложатся цифры следующего хода.
        </p>
      </div>
    </aside>
  )
}

function FinaleGroup({ label, children, grid = false }: { label: string; children: ReactNode; grid?: boolean }) {
  return (
    <div className="v2-survey-group" role="group" aria-label={label}>
      <p className="v2-survey-kicker">{label}</p>
      <div className={grid ? 'v2-bg-row' : 'v2-survey-chips'}>{children}</div>
    </div>
  )
}

export function V2AppearanceSurvey({ open, appearance, onChange, onClose, onBareChange }: V2AppearanceSurveyProps) {
  const [phase, setPhase] = useState<Phase>('offer')
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState(appearance)
  const [themeSkip, setThemeSkip] = useState(false)
  const dark = draft.theme === 'leaf-classic'
  const bgs = dark ? DARK_BG_SWATCHES : LIGHT_BG_SWATCHES
  const selectedBg = dark ? draft.bgDark : draft.bgLight

  useEffect(() => {
    onBareChange?.(open && phase !== 'offer')
  }, [open, phase, onBareChange])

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

  const bgSwatches = bgs.map((item) => (
    <AppearanceBgSwatch
      key={item.id}
      id={item.id}
      name={item.name}
      preview={item.token}
      fluid
      selected={selectedBg === item.id}
      onSelect={(id) => patch(dark ? { bgDark: id } : { bgLight: id })}
    />
  ))

  if (!open) return null

  if (phase === 'offer') {
    return (
      <ShellLayer
        placement="center"
        title="Подберём оформление стола?"
        className="v2-offer"
        onClose={() => finish('later')}
      >
        <p className="v2-offer__body">
          Несколько коротких вопросов — и оболочка станет ближе к твоему столу: свет, бумага, пигмент и
          характер букв. Если не сейчас, опрос всегда можно пройти позже.
        </p>
        <p className="v2-offer__note">
          Опрос всегда можно открыть в разделе Кабинет → Оформление → «Пройти опрос заново». Там же каждый
          пункт правится руками.
        </p>
        <div className="v2-offer__actions">
          <ShellButton size="lg" onClick={() => setPhase('questions')}>
            Настроить сейчас
          </ShellButton>
          <ShellButton size="lg" tone="outline" onClick={() => finish('later')}>
            Потом
          </ShellButton>
        </div>
      </ShellLayer>
    )
  }

  if (phase === 'finale') {
    return (
      <div className="v2-survey">
        <section className="v2-survey-card" aria-label="Итог опроса оформления">
          <h2 className="v2-survey-card__title">Твоё оформление</h2>
          <p className="v2-survey-card__lead">
            Так будет выглядеть твой стол. Любой пункт можно поменять руками — или пройти вопросы заново.
          </p>
          <FinaleGroup label="Тема">
            <ShellPill shape="chip" selected={!dark} onClick={() => patch({ theme: 'light-designer3' })}>
              Светлая
            </ShellPill>
            <ShellPill shape="chip" selected={dark} onClick={() => patch({ theme: 'leaf-classic' })}>
              Тёмная
            </ShellPill>
          </FinaleGroup>
          <FinaleGroup label="Подложка" grid>
            {bgSwatches}
          </FinaleGroup>
          <FinaleGroup label="Акцент">
            {ACCENT_SWATCHES.map((item) => (
              <ShellPill
                key={item.id}
                shape="chip"
                selected={draft.accent === item.id}
                onClick={() => patch({ accent: item.id })}
              >
                <span className="ui-shell-pill__dot" style={{ background: item.token }} />
                {item.name}
              </ShellPill>
            ))}
          </FinaleGroup>
          <FinaleGroup label="Шрифт">
            {FONT_PAIRS.map((item) => (
              <ShellPill
                key={item.id}
                shape="chip"
                selected={draft.font === item.id}
                style={{ fontFamily: `"${item.display}", var(--font-ui)` }}
                onClick={() => patch({ font: item.id })}
              >
                {item.name}
              </ShellPill>
            ))}
          </FinaleGroup>
          <FinaleGroup label="Цвета характеристик">
            <ShellPill
              shape="chip"
              selected={draft.abilityColors === 'identity'}
              onClick={() => patch({ abilityColors: 'identity' })}
            >
              Уникальные
            </ShellPill>
            <ShellPill
              shape="chip"
              selected={draft.abilityColors === 'theme'}
              onClick={() => patch({ abilityColors: 'theme' })}
            >
              Цвет темы
            </ShellPill>
          </FinaleGroup>
          <div className="v2-survey-card__nav">
            <ShellButton
              size="lg"
              tone="outline"
              onClick={() => {
                setPhase('questions')
                setStep(0)
              }}
            >
              Пройти заново
            </ShellButton>
            <ShellButton size="lg" className="v2-survey-card__next" onClick={() => finish('done')}>
              Сохранить
            </ShellButton>
          </div>
        </section>
        <SurveyPreview />
      </div>
    )
  }

  const questions: { title: string; lead: string; body: ReactNode }[] = [
    {
      title: 'Когда обычно садишься за стол?',
      lead: 'Свет вокруг меняет, как читается лист.',
      body: (
        <div className="v2-survey-choices" role="radiogroup" aria-label="Тема">
          {THEME_CHOICES.map((choice) => (
            <ShellChoice
              key={choice.id}
              title={choice.title}
              hint={choice.hint}
              selected={
                choice.id === 'skip' ? themeSkip : !themeSkip && (choice.id === 'dark') === dark
              }
              onSelect={() => {
                setThemeSkip(choice.id === 'skip')
                patch({ theme: choice.id === 'dark' ? 'leaf-classic' : 'light-designer3' })
              }}
            />
          ))}
        </div>
      ),
    },
    {
      title: 'Какая подложка ближе?',
      lead: 'Фон, на котором лежит лист.',
      body: <div className="v2-bg-row">{bgSwatches}</div>,
    },
    {
      title: 'Какой цвет темы?',
      lead: 'Пигмент кнопок, заголовков и отметок.',
      body: (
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
      ),
    },
    {
      title: 'Какая шрифтовая пара?',
      lead: 'Характер заголовков и основного текста.',
      body: (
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
      ),
    },
    {
      title: 'Цвета характеристик',
      lead: 'Как отмечать силу, ловкость и остальные характеристики.',
      body: (
        <div className="v2-survey-choices" role="radiogroup" aria-label="Цвета характеристик">
          <ShellChoice
            title="Уникальные"
            hint="У каждой характеристики свой цвет."
            selected={draft.abilityColors === 'identity'}
            onSelect={() => patch({ abilityColors: 'identity' })}
          />
          <ShellChoice
            title="Цвет темы"
            hint="Все характеристики в цвете акцента."
            selected={draft.abilityColors === 'theme'}
            onSelect={() => patch({ abilityColors: 'theme' })}
          />
        </div>
      ),
    },
  ]
  const question = questions[step]

  return (
    <div className="v2-survey">
      <section className="v2-survey-card" aria-label="Опрос оформления">
        <div className="v2-survey-card__progress">
          <p className="v2-survey-kicker">Вопрос {step + 1} из 5</p>
          <div className="v2-survey-progress" aria-hidden="true">
            <span style={{ width: `${((step + 1) / 5) * 100}%` }} />
          </div>
        </div>
        <h2 className="v2-survey-card__title">{question.title}</h2>
        <p className="v2-survey-card__lead">{question.lead}</p>
        {question.body}
        <div className="v2-survey-card__nav">
          <ShellButton
            size="lg"
            tone="outline"
            disabled={step === 0}
            onClick={() => setStep((value) => Math.max(0, value - 1))}
          >
            Назад
          </ShellButton>
          <ShellButton size="lg" tone="outline" onClick={() => finish('later')}>
            Пропустить
          </ShellButton>
          <ShellButton
            size="lg"
            className="v2-survey-card__next"
            onClick={() => {
              if (step >= 4) setPhase('finale')
              else setStep((value) => value + 1)
            }}
          >
            Дальше
          </ShellButton>
        </div>
      </section>
      <SurveyPreview />
    </div>
  )
}
