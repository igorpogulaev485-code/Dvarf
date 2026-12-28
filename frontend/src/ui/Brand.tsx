type BrandProps = {
  rail?: boolean
  className?: string
}

/** Знак продукта КриD20. «D» — акцент. Не путать с кнопкой к20. */
export function Brand({ rail = false, className = '' }: BrandProps) {
  return (
    <p className={`ui-brand${rail ? ' ui-brand--rail' : ''} ${className}`.trim()}>
      Кри<span className="ui-brand__d">D</span>20
    </p>
  )
}
