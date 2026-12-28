import { useState } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import { ShellButton, ShellField, ShellInput, ShellLayer, ShellNote, ShellPill } from '../../ui/v2/ShellKit'
import { formulaFromPool, parseFormula, poolHasDice } from '../diceRoller/parseFormula'
import { rollExpression } from '../diceRoller/rollFormula'
import {
  DICE_MAX_COUNT,
  FORMULA_MAX_LEN,
  STANDARD_DICE,
  emptyPool,
  type AdvantageMode,
  type DicePool,
  type RollResult,
  type StandardDie,
} from '../diceRoller/types'

type V2DiceDialogProps = {
  open: boolean
  onClose: () => void
}

const MODES = [
  ['Общий лог партии', 'есть за столом'],
  ['Скрытый бросок мастера', 'есть в лобби'],
  ['Бросок из умений листа', 'есть в листе'],
] as const

function show(expression: string) {
  return displayDiceNotation(expression).replace(/(^|[+-])1к/g, '$1к')
}

/** Бросок на списках оболочки: только для себя, никуда не пишется. */
export function V2DiceDialog({ open, onClose }: V2DiceDialogProps) {
  const [pool, setPool] = useState<DicePool>(emptyPool)
  const [formula, setFormula] = useState('')
  const [mode, setMode] = useState<AdvantageMode>('none')
  const [result, setResult] = useState<RollResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  function applyPool(next: DicePool) {
    setPool(next)
    setFormula(poolHasDice(next) ? show(formulaFromPool(next)) : '')
    setError(null)
  }

  function addDie(sides: StandardDie, delta = 1) {
    const total = STANDARD_DICE.reduce((sum, key) => sum + (pool.counts[key] ?? 0), 0)
    if (delta > 0 && total >= DICE_MAX_COUNT) return
    const count = Math.max(0, (pool.counts[sides] ?? 0) + delta)
    applyPool({ ...pool, counts: { ...pool.counts, [sides]: count } })
  }

  function onFormula(value: string) {
    setFormula(value)
    setError(null)
    if (!value.trim()) {
      setPool(emptyPool())
      return
    }
    const parsed = parseFormula(value)
    if (parsed.ok) setPool(parsed.simplePool ? parsed.pool : emptyPool())
  }

  function roll() {
    const expression = formula.trim() || formulaFromPool({ counts: { 20: 1 }, modifier: pool.modifier })
    if (!formula.trim()) applyPool({ counts: { 20: 1 }, modifier: pool.modifier })
    const rolled = rollExpression(expression, mode)
    if (!rolled.ok) {
      setError(displayDiceNotation(rolled.message))
      setResult(null)
      return
    }
    setError(null)
    setResult(rolled.result)
  }

  function reset() {
    setPool(emptyPool())
    setFormula('')
    setMode('none')
    setResult(null)
    setError(null)
  }

  function toggleMode(next: AdvantageMode) {
    setMode((current) => (current === next ? 'none' : next))
  }

  return (
    <ShellLayer
      open={open}
      placement="float"
      kicker="Бросок для себя — никуда не записывается"
      title="Бросок кубиков"
      className="v2-dice"
      onClose={onClose}
    >
      <div className="v2-dice__pool" role="group" aria-label="Кости">
        {STANDARD_DICE.map((sides) => {
          const count = pool.counts[sides] ?? 0
          return (
            <button
              key={sides}
              type="button"
              className={`v2-dice__die${count ? ' is-on' : ''}`}
              aria-label={`Добавить к${sides}${count ? `, в наборе ${count}` : ''}`}
              title="Правый клик убирает одну кость"
              onClick={() => addDie(sides)}
              onContextMenu={(event) => {
                event.preventDefault()
                addDie(sides, -1)
              }}
            >
              к{sides}
              {count ? <span className="v2-dice__count">{count}</span> : null}
            </button>
          )
        })}
      </div>

      <div className="v2-dice__mod">
        <span>Модификатор</span>
        <div className="v2-dice__stepper">
          <button
            type="button"
            aria-label="Уменьшить модификатор"
            onClick={() => applyPool({ ...pool, modifier: pool.modifier - 1 })}
          >
            −
          </button>
          <output aria-live="polite">{pool.modifier > 0 ? `+${pool.modifier}` : pool.modifier}</output>
          <button
            type="button"
            aria-label="Увеличить модификатор"
            onClick={() => applyPool({ ...pool, modifier: pool.modifier + 1 })}
          >
            +
          </button>
        </div>
      </div>

      <ShellField tone="auth" label="Формула" error={error}>
        <ShellInput
          tone="panel"
          value={formula}
          maxLength={FORMULA_MAX_LEN}
          placeholder="например 2к6+3"
          aria-invalid={error ? true : undefined}
          onChange={(event) => onFormula(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') roll()
          }}
        />
      </ShellField>

      <div className="v2-row v2-dice__modes">
        <ShellPill size="lg" selected={mode === 'advantage'} onClick={() => toggleMode('advantage')}>
          Преимущество
        </ShellPill>
        <ShellPill size="lg" selected={mode === 'disadvantage'} onClick={() => toggleMode('disadvantage')}>
          Помеха
        </ShellPill>
      </div>

      <div className="v2-dice__actions">
        <ShellButton size="lg" className="v2-dice__roll" onClick={roll}>
          Бросить
        </ShellButton>
        <ShellButton size="lg" tone="outline" onClick={reset}>
          Сбросить набор
        </ShellButton>
      </div>

      {result ? (
        <div className="v2-dice__result" aria-live="polite">
          <strong className="v2-dice__total">{result.total}</strong>
          <span className="v2-dice__expr">
            {show(result.expression)} · {result.total}
          </span>
          <div className="v2-dice__faces">
            {result.dice.map((die, index) => (
              <span
                key={index}
                className={`v2-dice__face${die.dropped ? ' is-dropped' : ''}`}
                title={`к${die.sides}`}
              >
                {die.value}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <ul className="v2-dice__list">
        {MODES.map(([name, where]) => (
          <li key={name}>
            <span>{name}</span>
            <span className="v2-dice__where">{where}</span>
          </li>
        ))}
      </ul>
      <ShellNote>
        На этом списке бросок только для себя. Эти режимы работают внутри конкретного персонажа или лобби.
      </ShellNote>
    </ShellLayer>
  )
}
