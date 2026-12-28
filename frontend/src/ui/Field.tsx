import type { ReactNode } from 'react'

type FieldProps = {
  label: string
  htmlFor?: string
  children: ReactNode
  hint?: string
  /** Hide label visually (a11y) — kit variant. */
  labelSrOnly?: boolean
  /** Узкое поле 108 px (Figma Field Narrow). */
  narrow?: boolean
  className?: string
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
  labelSrOnly = false,
  narrow = false,
  className = '',
}: FieldProps) {
  return (
    <label className={`ui-field${narrow ? ' ui-field--narrow' : ''} ${className}`.trim()} htmlFor={htmlFor}>
      <span className={`ui-field__label${labelSrOnly ? ' ui-field__label--sr' : ''}`}>
        {label}
      </span>
      {children}
      {hint ? <span className="ui-field__hint">{hint}</span> : null}
    </label>
  )
}
