type BrandProps = {
  rail?: boolean
  className?: string
}

/** Знак продукта КриD20. «D» — акцент. Не путать с кнопкой к20. */
export function Brand({ rail = false, className = '' }: BrandProps) {
  if (rail) {
    return (
      <p className={`ui-brand ui-brand--rail ${className}`.trim()} aria-label="КриD20">
        К20
      </p>
    )
  }
  return (
    <p className={`ui-brand ${className}`.trim()}>
      Кри<span className="ui-brand__d">D</span>20
    </p>
  )
}
