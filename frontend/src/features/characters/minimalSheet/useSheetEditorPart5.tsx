/** Состояние и эффекты листа, часть 5. Порядок хуков совпадает с прежним компонентом. */
import type { SheetModel } from './sheetModel'
import { useMemo } from 'react'
import { isSelfForm } from '../companions'
import { DEFAULT_ABILITY_SCORE_MAX, clampAbilityScore } from '../../../shared/dnd/abilityScoreCaps'
import { AbilitySkillsColumn } from '../AbilitySkillsColumn'
import { V2AbilitySkillsColumn } from '../../v2sheet/V2AbilitySkillsColumn'
import { DarkvisionSense } from '../DarkvisionSense'
import { PassiveSenseTile } from '../PassiveSenseTile'
import { formatSaveAdvantageNote, listGearNamedSenses } from '../gearEffects'
import { ABILITY_KEYS, SKILL_DEFS, type AbilityKey } from '../sheetTypes'
import { cycleSkill } from './draft'

export function useSheetEditorPart5(model: SheetModel) {

  const mergedSaveExtras = useMemo(() => {
    const out: Partial<Record<AbilityKey | 'all', number>> = {
      ...model.gearEffects.saveBonuses,
    }
    for (const key of ABILITY_KEYS) {
      const extra = model.abilitySaveExtras[key] ?? 0
      if (!extra) continue
      out[key] = (out[key] ?? 0) + extra
    }
    if (model.infusionBonuses.saveBonus) {
      out.all = (out.all ?? 0) + model.infusionBonuses.saveBonus
    }
    return out
  }, [model.gearEffects.saveBonuses, model.abilitySaveExtras, model.infusionBonuses.saveBonus])
  model.mergedSaveExtras = mergedSaveExtras

  const skillBonusExtra = (() => {
    const acc: Record<string, number> = { ...model.gearEffects.skillBonuses }
    for (const [key, value] of Object.entries(model.featureSkillBonuses ?? {})) {
      acc[key] = (acc[key] ?? 0) + (value as number)
    }
    const gearChecks = model.gearEffects.abilityCheckBonuses ?? {}
    const gearAll = gearChecks.all ?? 0
    for (const skill of SKILL_DEFS) {
      const bonus = gearAll + (gearChecks[skill.base] ?? 0)
      if (!bonus) continue
      acc[skill.key] = (acc[skill.key] ?? 0) + bonus
    }
    return acc
  })()

  const abilityProps = {
    abilityOrder: model.draft.sheetUi.abilityOrder,
    collapsedAbilities: model.draft.sheetUi.collapsedAbilities,
    abilities: model.draft.abilities,
    displayAbilities: model.effectiveAbilities,
    saves: model.draft.saves,
    skills: model.draft.skills,
    proficiencyBonus: model.proficiencyBonus,
    auraSaveBonus: model.auraSaveBonus,
    saveBonusExtra: mergedSaveExtras,
    saveAdvantageNote: formatSaveAdvantageNote(
      model.gearEffects.saveAdvantages,
      model.raceSaveAdvantageNotes ?? [],
    ),
    checkBonusExtra: model.abilityCheckExtras,
    skillBonusExtra,
    onOpenAbility: (key: AbilityKey) => model.setAbilityBreakdownKey(key),
    onRollCheck: model.rollAbilityCheck,
    onRollSave: model.rollAbilitySave,
    onRollSkill: model.rollModeSkill,
    abilityMaxes: Object.fromEntries(
      ABILITY_KEYS.map((key) => [
        key,
        model.abilityCeilings[key]?.max ?? DEFAULT_ABILITY_SCORE_MAX,
      ]),
    ) as Record<AbilityKey, number>,
    onAbilityScoreChange: (key: AbilityKey, score: number) =>
      model.setDraft((prev) => {
        const max = model.abilityCeilings[key]?.max ?? DEFAULT_ABILITY_SCORE_MAX
        return {
          ...prev,
          abilities: {
            ...prev.abilities,
            [key]: clampAbilityScore(score, max),
          },
        }
      }),
    onSaveToggle: (key: AbilityKey) =>
      model.setDraft((prev) => ({
        ...prev,
        saves: { ...prev.saves, [key]: !prev.saves[key] },
      })),
    onSkillCycle: (skillKey: string) =>
      model.setDraft((prev) => ({
        ...prev,
        skills: {
          ...prev.skills,
          [skillKey]: cycleSkill(prev.skills[skillKey]),
        },
      })),
    onReorder: (abilityOrder: AbilityKey[]) => model.patchSheetUi({ abilityOrder }),
    onCollapsedChange: (collapsedAbilities: AbilityKey[]) =>
      model.patchSheetUi({ collapsedAbilities }),
    showValueTips: model.showValueTips,
  }
  model.abilityColumn = model.isV2Sheet ? (
    <V2AbilitySkillsColumn {...abilityProps} />
  ) : (
    <AbilitySkillsColumn {...abilityProps} />
  )

  const namedSenses = listGearNamedSenses(model.gearEffects)
  const passiveLabel = (short: string, full: string) => (model.isV2Sheet ? full : short)
  const passivesCompact = (
    <div
      className={`play-desk__passives play-desk__passives--compact${
        model.isV2Sheet ? ' play-desk__passives--v2' : ''
      }`}
    >
      <div className="play-desk__passives-label">Пассивы</div>
      <div className="passive-grid passive-grid--desk">
        <div className="passive-card">
          <span className="passive-card__label">
            {passiveLabel('Внимат.', 'Внимательность')}
          </span>
          <strong>{model.passives.perception}</strong>
        </div>
        <div className="passive-card">
          <span className="passive-card__label">Анализ</span>
          <strong>{model.passives.investigation}</strong>
        </div>
        <div className="passive-card">
          <span className="passive-card__label">
            {passiveLabel('Прониц.', 'Проницательность')}
          </span>
          <strong>{model.passives.insight}</strong>
        </div>
        <DarkvisionSense
          baseFt={model.draft.identity.darkvision}
          effectiveFt={model.effectiveDarkvisionFt ?? model.draft.identity.darkvision}
          blindsightFt={model.featureBlindsightFt ?? 0}
          onBaseChange={(darkvision) => model.patchIdentity({ darkvision })}
        />
        {namedSenses.map((sense) => (
          <PassiveSenseTile
            key={sense.key}
            short={sense.short}
            full={sense.full}
            ft={sense.ft}
          />
        ))}
      </div>
    </div>
  )
  model.passivesCompact = passivesCompact

  const dockCompanions = [...model.draft.companions]
    .filter((row) => row.name.trim())
    .sort((a, b) => {
      const aForm = isSelfForm(a) && a.active ? 0 : 1
      const bForm = isSelfForm(b) && b.active ? 0 : 1
      if (aForm !== bForm) return aForm - bForm
      if (a.active !== b.active) return a.active ? -1 : 1
      return 0
    })
    .slice(0, 4)
  model.dockCompanions = dockCompanions
}
