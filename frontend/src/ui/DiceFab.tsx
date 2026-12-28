import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ForwardedRef,
} from 'react'
import { K20Glyph } from './v2/k20Glyph'

/** Размещение эталонного круглого к20 v2 (Figma DiceFab 8:5). */
export type DiceFabPlacement = 'float' | 'tab' | 'inline'

const PLACEMENT_CLASS: Record<DiceFabPlacement, string> = {
  float: 'fab-dice',
  tab: 'tab-fab',
  inline: 'ui-dice-fab-v2',
}

type DiceFabProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Visual pressed / open state. */
  active?: boolean
  /** Lift above mobile bottom scene nav. */
  liftForMobileNav?: boolean
  /** Круглый эталон к20 каркаса v2. Без пропа — прежняя кнопка прод-листа. */
  placement?: DiceFabPlacement
}

/** Compact d20 FAB — kit atom for free dice roller entry. */
export const DiceFab = forwardRef(function DiceFab(
  {
    active = false,
    liftForMobileNav = false,
    placement,
    className = '',
    type = 'button',
    'aria-label': ariaLabel,
    ...props
  }: DiceFabProps,
  ref: ForwardedRef<HTMLButtonElement>,
) {
  const activeClass = active ? ' is-on' : ''
  if (placement) {
    return (
      <button
        ref={ref}
        type={type}
        className={`${PLACEMENT_CLASS[placement]}${activeClass} ${className}`.trim()}
        aria-label={ariaLabel ?? 'к20'}
        aria-pressed={active}
        {...props}
      >
        <K20Glyph />
      </button>
    )
  }
  const liftClass = liftForMobileNav ? ' ui-dice-fab--mobile-nav' : ''
  return (
    <button
      ref={ref}
      type={type}
      className={`ui-dice-fab no-print${activeClass}${liftClass} ${className}`.trim()}
      aria-label={ariaLabel ?? 'Бросок кубиков'}
      aria-pressed={active}
      {...props}
    >
      <K20Glyph />
    </button>
  )
})
