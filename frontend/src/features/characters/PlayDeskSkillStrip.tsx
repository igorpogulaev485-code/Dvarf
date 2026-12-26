import { useEffect, useId, useRef, useState } from 'react'
import { intentionalActivateProps } from '../../ui'
import { formatModifier } from './sheetTypes'
import { PlayDeskHotScrollWrap } from './PlayDeskHotScrollWrap'

export type PlayDeskSkillChip = {
  key: string
  label: string
  mod: number
  /** Владение (без компетентности). */
  trained?: boolean
  /** Компетентность (expertise) — сильнее владения. */
  expertise?: boolean
}

/**
 * How many skill chips stay visible on phone before «Ещё».
 * Kept for API compat; UIKIT-02 prefers full row + scroll.
 */
export const MOBILE_SKILL_PINNED_COUNT = 3

type PlayDeskSkillStripProps = {
  ariaLabel: string
  skills: PlayDeskSkillChip[]
  onSkillClick?: (skill: PlayDeskSkillChip) => void
  /** Legacy phone wrap + «Ещё»; prefer false (scroll + arrows). */
  mobileOverflow?: boolean
  /** v2 phone explore: one-line chips so Внимательность/Анализ/Скрытность fit at scroll 0. */
  inlineSkillsRow?: boolean
}

function skillProfHint(skill: PlayDeskSkillChip): string {
  if (skill.expertise) return 'компетентность'
  if (skill.trained) return 'владение'
  return 'без владения'
}

function SkillChipButton({
  skill,
  onSkillClick,
}: {
  skill: PlayDeskSkillChip
  onSkillClick?: (skill: PlayDeskSkillChip) => void
}) {
  const prof = skillProfHint(skill)
  return (
    <button
      type="button"
      className={`play-desk__hot-item play-desk__hot-item--btn${
        skill.expertise ? ' is-on is-expert' : skill.trained ? ' is-on' : ''
      }`}
      title={`${skill.label}: ${formatModifier(skill.mod)} · ${prof}`}
      {...(onSkillClick
        ? intentionalActivateProps(() => onSkillClick(skill))
        : {})}
    >
      <span>
        {skill.label}
        {skill.expertise ? (
          <span className="play-desk__skill-expert-mark" aria-hidden="true">
            ◆
          </span>
        ) : null}
      </span>
      <b>{formatModifier(skill.mod)}</b>
    </button>
  )
}

export function PlayDeskSkillStrip({
  ariaLabel,
  skills,
  onSkillClick,
  mobileOverflow = false,
  inlineSkillsRow = false,
}: PlayDeskSkillStripProps) {
  const pinned = mobileOverflow
    ? skills.slice(0, MOBILE_SKILL_PINNED_COUNT)
    : skills
  const overflow = mobileOverflow ? skills.slice(MOBILE_SKILL_PINNED_COUNT) : []
  const moreId = useId()
  const [moreOpen, setMoreOpen] = useState(false)
  const moreWrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!moreOpen) return
    function onDocPointer(event: MouseEvent) {
      const root = moreWrapRef.current
      if (!root) return
      if (event.target instanceof Node && root.contains(event.target)) return
      setMoreOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    document.addEventListener('mousedown', onDocPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  const skillKeys = skills.map((s) => s.key).join('|')
  useEffect(() => {
    setMoreOpen(false)
  }, [skillKeys, mobileOverflow])

  const row = (
    <>
      {pinned.map((skill) => (
        <SkillChipButton key={skill.key} skill={skill} onSkillClick={onSkillClick} />
      ))}
      {overflow.length > 0 ? (
        <div
          className="play-desk__hot-more play-desk__hot-more--skills play-desk__hot-more--skills-cell"
          ref={moreWrapRef}
        >
          <button
            type="button"
            className={`play-desk__hot-item play-desk__hot-item--btn play-desk__hot-more-btn${
              moreOpen ? ' is-on' : ''
            }`}
            aria-expanded={moreOpen}
            aria-controls={moreId}
            title="Остальные навыки"
            onClick={() => setMoreOpen((open) => !open)}
          >
            Ещё {overflow.length}
          </button>
          {moreOpen ? (
            <div
              id={moreId}
              className="play-desk__hot-more-panel"
              role="region"
              aria-label="Остальные навыки"
            >
              {overflow.map((skill) => (
                <SkillChipButton
                  key={skill.key}
                  skill={skill}
                  onSkillClick={onSkillClick}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  )

  if (mobileOverflow) {
    return (
      <div
        className="play-desk__hot play-desk__hot--skills play-desk__hot--skills-mobile"
        aria-label={ariaLabel}
      >
        {row}
      </div>
    )
  }

  const skillsClass = [
    'play-desk__hot',
    'play-desk__hot--skills',
    inlineSkillsRow ? 'play-desk__hot--skills-inline' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <PlayDeskHotScrollWrap
      ariaLabel={ariaLabel}
      className={skillsClass}
      watchKey={skillKeys}
    >
      {row}
    </PlayDeskHotScrollWrap>
  )
}
