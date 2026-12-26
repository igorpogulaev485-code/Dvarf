import { AbilitySkillsColumn, type AbilitySkillsColumnProps } from '../characters/AbilitySkillsColumn'

/**
 * v2 лист: тот же рельс A и математика, что Wave A — kit rail lives in `21-ability-rail.css`.
 * Обёртка даёт v2-контекст и скрывает рельс за открытыми диалогами.
 */
export function V2AbilitySkillsColumn(props: AbilitySkillsColumnProps) {
  return (
    <div className="v2-sheet-ability-rail" data-v2-ability-rail>
      <AbilitySkillsColumn {...props} />
    </div>
  )
}