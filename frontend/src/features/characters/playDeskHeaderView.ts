import type { XpProgress } from '../../shared/dnd/experience'
import type { CoinPurse } from '../../shared/dnd/weight'
import type { PlayState } from './play'

export type SpeedMode = {
  key: 'walk' | 'climb' | 'swim' | 'fly'
  label: string
  value: number
}

export type AltSpeedPatch = {
  climbSpeed?: number | null
  swimSpeed?: number | null
  flySpeed?: number | null
}

/** Расчёты и действия PlayDeskHeader для альтернативной разметки шапки. */
export type PlayDeskHeaderView = {
  name: string
  raceLabel: string
  alignmentLabel: string
  alignmentHint: string
  editionLabel: string
  level: number
  classChips: { id: string; label: string; subclass: string }[]
  xp: XpProgress
  milestones: boolean
  xpReady: boolean
  shownHpCurrent: number | null
  shownHpMax: number | null
  hpTemp: number
  hpExhaustNote: string | null
  hpPulse: boolean
  showDeath: boolean
  play: PlayState
  autoAc: number
  acHint: string
  shieldInHand: boolean
  shieldAvailable: boolean
  formVitalLabel: string | null
  speed: number | null
  shownSpeed: number | null
  climbSpeed: number | null
  swimSpeed: number | null
  flySpeed: number | null
  flyBlockedNote: string | null
  speedExhaustNote: string | null
  primarySpeed: SpeedMode | null
  secondarySpeeds: SpeedMode[]
  speedTitle: string
  jumpLongFt: number | null
  jumpHighFt: number | null
  initiative: number
  proficiencyBonus: number
  inspiration: boolean
  exhaustionStage: string | null
  coins: CoinPurse
  showValueTips: boolean
  onOpenHp: () => void
  onOpenXp: () => void
  onOpenCoins: () => void
  onOpenRest: () => void
  onOpenIdentity?: () => void
  onOpenAc?: () => void
  onToggleShield?: () => void
  onOpenInitiative?: () => void
  onInitiativeRoll?: () => void
  onOpenSpeed?: () => void
  onAltSpeedChange?: (patch: AltSpeedPatch) => void
  onToggleInspiration: () => void
  onCycleExhaustion: () => void
  onToggleDying: () => void
  onDeathSuccesses: (next: number) => void
  onDeathFails: (next: number) => void
  onRollDeathSave: () => void
}
