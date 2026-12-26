import { ABILITY_TIPS, HoverTipCard } from '../onboarding'
import {
  Button,
  NumberInput,
  Text,
  intentionalActivateProps,
  SheetListRow,
} from '../../ui'
import type { AbilitySkillsColumnProps } from '../characters/AbilitySkillsColumn'
import {
  ABILITY_KEYS,
  ABILITY_NAMES,
  SKILL_DEFS,
  abilityModifier,
  formatModifier,
  type AbilityKey,
} from '../characters/sheetTypes'

const RAIL_HINT =
  'Число → бросок · кружок → владение / компетентность · название → разборка'

function skillTitle(state: { is_proficient: boolean; is_expertise: boolean }) {
  if (state.is_expertise) return 'компетентность — клик: снять'
  if (state.is_proficient) return 'владение — клик: компетентность'
  return 'без владения — клик: владение'
}

export function V2AbilitySkillsColumn(props: AbilitySkillsColumnProps) {
  const {
    abilityOrder,
    collapsedAbilities,
    abilities,
    displayAbilities,
    saves,
    skills,
    proficiencyBonus,
    auraSaveBonus = 0,
    saveBonusExtra = {},
    saveAdvantageNote = '',
    checkBonusExtra = {},
    skillBonusExtra = {},
    onAbilityScoreChange,
    onSaveToggle,
    onSkillCycle,
    onReorder,
    onCollapsedChange,
    abilityMaxes,
    onOpenAbility,
    onRollCheck,
    onRollSave,
    onRollSkill,
    showValueTips = false,
  } = props

  const order = abilityOrder.length === ABILITY_KEYS.length ? abilityOrder : [...ABILITY_KEYS]
  const collapsed = new Set(collapsedAbilities)
  const shown = displayAbilities ?? abilities

  function setCollapsed(key: AbilityKey, next: boolean) {
    const set = new Set(collapsedAbilities)
    if (next) set.add(key)
    else set.delete(key)
    onCollapsedChange([...set])
  }

  function moveBefore(fromKey: AbilityKey, toKey: AbilityKey) {
    if (fromKey === toKey) return
    const next = order.filter((key) => key !== fromKey)
    const index = next.indexOf(toKey)
    if (index < 0) return
    next.splice(index, 0, fromKey)
    onReorder(next)
  }

  const help = saveAdvantageNote ? `${RAIL_HINT}\n\n${saveAdvantageNote}` : RAIL_HINT

  return (
    <section className="ui-sheet-ability-rail" data-onboarding="abilities">
      <div className="ui-sheet-ability-rail__toolbar">
        <Button type="button" variant="ghost" onClick={() => onCollapsedChange([...ABILITY_KEYS])}>
          Свернуть
        </Button>
        <Button type="button" variant="ghost" onClick={() => onCollapsedChange([])}>
          Развернуть
        </Button>
        <button type="button" className="ui-sheet-ability-rail__help" title={help} aria-label={help}>
          ?
        </button>
      </div>
      <div className="ui-sheet-ability-rail__list" id="v2-abil-column-list">
        {order.map((key) => {
          const baseScore = abilities[key]
          const score = shown[key]
          const abilityMod = abilityModifier(score)
          const check = abilityMod + (checkBonusExtra[key] ?? 0)
          const gearSave = (saveBonusExtra.all ?? 0) + (saveBonusExtra[key] ?? 0)
          const saveMod =
            abilityMod +
            (saves[key] ? proficiencyBonus : 0) +
            auraSaveBonus +
            gearSave
          const isCollapsed = collapsed.has(key)
          const related = SKILL_DEFS.filter((skill) => skill.base === key)
          return (
            <article
              key={key}
              className={`ui-sheet-ability-block${isCollapsed ? ' is-collapsed' : ''}`}
              data-ability={key}
              onDragOver={(event) => {
                event.preventDefault()
                event.currentTarget.classList.add('is-drag-target')
              }}
              onDragLeave={(event) => {
                event.currentTarget.classList.remove('is-drag-target')
              }}
              onDrop={(event) => {
                event.preventDefault()
                event.currentTarget.classList.remove('is-drag-target')
                const from = event.dataTransfer.getData('text/ability') as AbilityKey
                if (ABILITY_KEYS.includes(from)) moveBefore(from, key)
              }}
            >
              <header className="ui-sheet-ability-block__head">
                <span
                  className="ui-sheet-ability-block__drag"
                  draggable
                  title="Перетащить"
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/ability', key)
                    event.dataTransfer.effectAllowed = 'move'
                  }}
                >
                  ⋮⋮
                </span>
                <AbilityLabel
                  abilityKey={key}
                  showValueTips={showValueTips}
                  isCollapsed={isCollapsed}
                  onOpenAbility={onOpenAbility}
                  onToggle={() => setCollapsed(key, !isCollapsed)}
                />
                <div className="ui-sheet-ability-block__score">
                  <NumberInput
                    min={1}
                    max={abilityMaxes?.[key] ?? 20}
                    emptyValue={10}
                    value={baseScore}
                    onValueChange={(next) => onAbilityScoreChange(key, next ?? 10)}
                    inputMode="numeric"
                  />
                  {score !== baseScore ? (
                    <span className="ui-sheet-ability-block__effective" title="С бафами">
                      → {score}
                    </span>
                  ) : null}
                </div>
                <div className="ui-sheet-ability-block__mods">
                  <Button
                    type="button"
                    variant="secondary"
                    {...(onRollCheck
                      ? intentionalActivateProps(() => onRollCheck(key, check))
                      : { onClick: () => onOpenAbility?.(key) })}
                  >
                    Пр {formatModifier(check)}
                  </Button>
                  <Button
                    type="button"
                    variant={saves[key] ? 'primary' : 'secondary'}
                    aria-pressed={saves[key]}
                    onClick={() => onSaveToggle(key)}
                    title="Владение спасброском"
                  >
                    ○
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    {...(onRollSave
                      ? intentionalActivateProps(() => onRollSave(key, saveMod))
                      : { onClick: () => onSaveToggle(key) })}
                  >
                    Сп {formatModifier(saveMod)}
                  </Button>
                </div>
              </header>
              {!isCollapsed ? (
                <div className="ui-sheet-ability-block__skills">
                  {related.length === 0 ? (
                    <Text tone="muted">—</Text>
                  ) : (
                    related.map((skill) => {
                      const state = skills[skill.key] ?? {
                        is_proficient: false,
                        is_expertise: false,
                      }
                      const gearSkill = skillBonusExtra[skill.key] ?? 0
                      const mod =
                        abilityModifier(shown[skill.base]) +
                        (state.is_expertise
                          ? proficiencyBonus * 2
                          : state.is_proficient
                            ? proficiencyBonus
                            : 0) +
                        gearSkill
                      return (
                        <SheetListRow key={skill.key} className="ui-sheet-skill-row">
                          <button
                            type="button"
                            className={`ui-sheet-skill-row__pip${
                              state.is_proficient ? ' is-on' : ''
                            }${state.is_expertise ? ' is-expert' : ''}`}
                            aria-label={skillTitle(state)}
                            title={skillTitle(state)}
                            onClick={() => onSkillCycle(skill.key)}
                          />
                          <span className="ui-sheet-skill-row__name">{skill.label}</span>
                          <Button
                            type="button"
                            variant="secondary"
                            {...(onRollSkill
                              ? intentionalActivateProps(() =>
                                  onRollSkill({
                                    key: skill.key,
                                    label: skill.label,
                                    mod,
                                  }),
                                )
                              : {})}
                          >
                            {formatModifier(mod)}
                          </Button>
                        </SheetListRow>
                      )
                    })
                  )}
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
    </section>
  )
}

function AbilityLabel({
  abilityKey,
  showValueTips,
  isCollapsed,
  onOpenAbility,
  onToggle,
}: {
  abilityKey: AbilityKey
  showValueTips: boolean
  isCollapsed: boolean
  onOpenAbility?: (key: AbilityKey) => void
  onToggle: () => void
}) {
  return (
    <div className={`ui-sheet-ability-block__label${showValueTips ? ' has-tip' : ''}`}>
      <button
        type="button"
        className="ui-sheet-ability-block__name"
        onClick={() => {
          if (onOpenAbility) onOpenAbility(abilityKey)
          else onToggle()
        }}
      >
        {ABILITY_NAMES[abilityKey]}
      </button>
      {showValueTips ? <HoverTipCard tip={ABILITY_TIPS[abilityKey]} /> : null}
      <button
        type="button"
        className="ui-sheet-ability-block__chev"
        aria-expanded={!isCollapsed}
        onClick={onToggle}
      >
        {isCollapsed ? '▸' : '▾'}
      </button>
    </div>
  )
}