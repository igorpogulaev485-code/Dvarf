import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type WizardStepPillState = 'active' | 'done' | 'locked'

type WizardStepPillProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  index: number
  label: ReactNode
  state: WizardStepPillState
}

/**
 * Figma WizardStepPill `299:487` — таблетка шага мастера создания (2014 / 2024).
 * Active / Done / Locked. Размеры живут в ките, не на странице.
 */
export function WizardStepPill({
  index,
  label,
  state,
  className = '',
  disabled,
  ...props
}: WizardStepPillProps) {
  const locked = state === 'locked' || disabled
  return (
    <button
      type="button"
      className={`ui-wizard-step-pill ui-wizard-step-pill--${state} ${className}`.trim()}
      aria-current={state === 'active' ? 'step' : undefined}
      {...props}
      disabled={locked}
    >
      <span className="ui-wizard-step-pill__index">{index}</span>
      <span className="ui-wizard-step-pill__label">{label}</span>
    </button>
  )
}
