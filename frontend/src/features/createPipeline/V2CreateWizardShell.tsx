import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { Stack } from '../../ui/Stack'
import { Text } from '../../ui/Text'
import { WizardStepPill } from '../../ui/WizardStepPill'
import {
  CREATE_PIPELINE_STEP_LABELS,
  CREATE_PIPELINE_STEPS,
  type CreatePipelineStepId,
} from './createPipelineTypes'
import { useFitWholeDetailViewport } from './useFitWholeListItems'

export type V2CreateWizardShellProps = {
  step: string
  steps?: readonly string[]
  stepLabels?: Record<string, string>
  title: string
  subtitle?: string
  stepHint?: ReactNode
  cards: ReactNode
  detail: ReactNode
  footer?: ReactNode
  onStepClick?: (step: string) => void
  onBack?: () => void
  backDisabled?: boolean
  detailPrimary?: boolean
}

function stepsScrollEdges(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
  epsilon = 1,
): { canScrollLeft: boolean; canScrollRight: boolean } {
  if (scrollWidth <= clientWidth + epsilon) {
    return { canScrollLeft: false, canScrollRight: false }
  }
  return {
    canScrollLeft: scrollLeft > epsilon,
    canScrollRight: scrollLeft + clientWidth < scrollWidth - epsilon,
  }
}

function scrollStepsByApproxOneChip(el: HTMLElement, direction: 1 | -1) {
  const chip = el.querySelector<HTMLElement>('.ui-wizard-step-pill')
  const delta = chip ? chip.offsetWidth + 8 : Math.max(120, el.clientWidth * 0.45)
  el.scrollBy({ left: direction * delta, behavior: 'smooth' })
}

/** Stage 4.1 presentation shell: header, stepper, scroll body, footer. */
export function V2CreateWizardShell({
  step,
  steps = CREATE_PIPELINE_STEPS,
  stepLabels,
  title,
  subtitle,
  stepHint,
  cards,
  detail,
  footer,
  onStepClick,
  onBack,
  backDisabled,
  detailPrimary = false,
}: V2CreateWizardShellProps) {
  const [summaryOpen, setSummaryOpen] = useState(false)
  const stepsRef = useRef<HTMLElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const currentIndex = steps.indexOf(step)
  const stepNumber = currentIndex >= 0 ? currentIndex + 1 : 1
  const stepTotal = steps.length
  const progressPct = Math.round((stepNumber / Math.max(1, stepTotal)) * 100)

  useEffect(() => {
    setSummaryOpen(false)
  }, [step])

  useEffect(() => {
    for (const selector of ['.v2-create__catalog', '.v2-create__stage', '.v2-create__stage-scroll', '.v2-create__body']) {
      const el = document.querySelector(selector)
      if (el instanceof HTMLElement) el.scrollTop = 0
    }
  }, [step, detailPrimary])

  const updateScrollHints = () => {
    const el = stepsRef.current
    if (!el) return
    const edges = stepsScrollEdges(el.scrollLeft, el.clientWidth, el.scrollWidth)
    setCanScrollLeft(edges.canScrollLeft)
    setCanScrollRight(edges.canScrollRight)
  }

  useLayoutEffect(() => {
    const el = stepsRef.current
    if (!el) return
    const active = el.querySelector<HTMLElement>('.ui-wizard-step-pill--active')
    active?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'auto' })
    updateScrollHints()
  }, [step, stepTotal])

  useEffect(() => {
    const el = stepsRef.current
    if (!el) return

    const onScroll = () => updateScrollHints()
    el.addEventListener('scroll', onScroll, { passive: true })

    const ro = new ResizeObserver(() => updateScrollHints())
    ro.observe(el)
    for (const child of Array.from(el.children)) {
      if (child instanceof HTMLElement) ro.observe(child)
    }
    window.addEventListener('resize', updateScrollHints)

    return () => {
      el.removeEventListener('scroll', onScroll)
      ro.disconnect()
      window.removeEventListener('resize', updateScrollHints)
    }
  }, [stepTotal])

  const summaryBody = detailPrimary ? cards : detail
  const summaryTitle = 'Сводка выбора'
  const closeSummary = () => setSummaryOpen(false)
  useFitWholeDetailViewport(stageRef, true, `${step}:${detailPrimary ? '1' : '0'}`)

  return (
    <div
      className={`v2-create${detailPrimary ? ' v2-create--detail-primary' : ''}`}
      data-create-step={step}
    >
      <header className="v2-create__header">
        <Stack gap={6} className="v2-create__intro">
          <Text as="h1" className="v2-create__title">
            {title}
          </Text>
          {subtitle ? (
            <Text tone="muted" className="v2-create__subtitle">
              {subtitle}
            </Text>
          ) : null}
          {stepHint}
        </Stack>

        <div className="v2-create__progress">
          <div className="v2-create__progress-meta" aria-live="polite">
            <span>
              Шаг {stepNumber} из {stepTotal}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div
            key={step}
            className="v2-create__progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            aria-valuetext={`${progressPct} процентов`}
            aria-label="Прогресс создания персонажа"
          >
            <div
              className="v2-create__progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="v2-create__steps-wrap">
          {canScrollLeft ? (
            <>
              <div
                className="v2-create__steps-fade v2-create__steps-fade--left"
                aria-hidden="true"
              />
              <button
                type="button"
                className="v2-create__steps-arrow v2-create__steps-arrow--left"
                aria-label="Прокрутить шаги влево"
                onClick={() => {
                  const el = stepsRef.current
                  if (el) scrollStepsByApproxOneChip(el, -1)
                }}
              >
                ‹
              </button>
            </>
          ) : null}
          {canScrollRight ? (
            <>
              <div
                className="v2-create__steps-fade v2-create__steps-fade--right"
                aria-hidden="true"
              />
              <button
                type="button"
                className="v2-create__steps-arrow v2-create__steps-arrow--right"
                aria-label="Прокрутить шаги вправо"
                onClick={() => {
                  const el = stepsRef.current
                  if (el) scrollStepsByApproxOneChip(el, 1)
                }}
              >
                ›
              </button>
            </>
          ) : null}
          <nav
            ref={stepsRef}
            className="v2-create__steps"
            aria-label="Шаги создания"
          >
            {steps.map((id, index) => {
              const active = id === step
              const done = index < currentIndex
              const reachable = index <= currentIndex
              const label =
                stepLabels?.[id] ??
                CREATE_PIPELINE_STEP_LABELS[id as CreatePipelineStepId] ??
                id
              const pillState = active ? 'active' : done ? 'done' : 'locked'
              return (
                <WizardStepPill
                  key={id}
                  index={index + 1}
                  label={label}
                  state={reachable ? pillState : 'locked'}
                  disabled={!reachable || !onStepClick}
                  onClick={() => onStepClick?.(id)}
                />
              )
            })}
          </nav>
        </div>
      </header>

      <div className="v2-create__body">
        <aside className="v2-create__catalog">{cards}</aside>
        <section className="v2-create__stage">
          <div ref={stageRef} className="v2-create__stage-scroll">
            {detail}
          </div>
        </section>
      </div>

      <footer className="v2-create__footer">
        <div className="v2-create__footer-left">
          {onBack ? (
            <Button variant="ghost" disabled={backDisabled} onClick={onBack}>
              ← Назад
            </Button>
          ) : null}
        </div>
        <Text tone="muted" className="v2-create__footer-progress" aria-live="polite">
          Шаг {stepNumber} из {stepTotal}
        </Text>
        <div className="v2-create__footer-mid">
          <Button
            type="button"
            variant="secondary"
            className="v2-create__summary-btn"
            onClick={() => setSummaryOpen(true)}
          >
            Сводка
          </Button>
        </div>
        <div className="v2-create__footer-right">{footer}</div>
      </footer>

      <Dialog
        open={summaryOpen}
        title={summaryTitle}
        size="wide"
        primaryLabel="Закрыть"
        onPrimary={closeSummary}
        onSecondary={closeSummary}
        onDismiss={closeSummary}
        closeOnBackdrop
        showClose
      >
        <div className="v2-create__summary-sheet">{summaryBody}</div>
      </Dialog>
    </div>
  )
}
