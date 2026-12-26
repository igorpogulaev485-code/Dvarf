/**
 * T-01: базовая экономика хода (действие / бонусное / реакция / взаимодействие).
 * Хранится в sheet.combat.turn_economy через PlayState.
 */

import { parseSpellCastingTime, type SpellCastingTimeUnit } from './spellCatalog'

export type TurnEconomyMarkKey =
  | 'action'
  | 'bonus'
  | 'reaction'
  | 'object_interaction'

export type ActionSpentAs =
  | 'attack'
  | 'cast'
  | 'feature'
  | 'search'
  /** P24-02: 2024 Magic / Study / Influence / Utilize (2014 ignores). */
  | 'magic'
  | 'study'
  | 'influence'
  | 'utilize'
  | null

export type TurnCastTiming = 'action' | 'bonus' | 'reaction'

export type TurnCastRecord = {
  id: string
  name: string
  level: number
  timing: TurnCastTiming
  /** T-02: метамагия «Ускоренное». */
  quickened?: boolean
}

export type TurnEconomyState = {
  action: boolean
  bonus: boolean
  reaction: boolean
  objectInteraction: boolean
  /** Неиспользованные доп. действия (Всплеск — T-02). */
  extraActions: number
  /**
   * P24-M02a: сколько из extraActions от Action Surge 2024
   * (нельзя потратить на действие «Магия»).
   */
  blocksMagicExtras: number
  /** Чем потратили основное действие в этот ход. */
  actionSpentAs: ActionSpentAs
  castsThisTurn: TurnCastRecord[]
  /** L-20 / T-02: перемещался ли в этот ход (для «Точного прицеливания»). */
  moved: boolean
  /**
   * L-20 / T-02: «Точное прицеливание» активно —
   * преимущество на следующую атаку, скорость 0 до конца хода.
   */
  steadyAim: boolean
  /**
   * O-02: в этот ход потратили ци как действие или бонусное
   * (для «Атака на ци»).
   */
  kiSpentAs: TurnCastTiming | null
  /** O-02: «Благословенные удары» уже сработали в этот ход. */
  blessedStrikesUsed: boolean
  /** O-02: доп. урон «Избранного противника» уже в этот ход. */
  favoredFoeDamageUsed: boolean
  /** O-05: Рывок (действие или Хитрое действие) в этот ход. */
  dashedThisTurn: boolean
  /** O-05: действие «Атака» уже было в этот ход. */
  attackActionThisTurn: boolean
  /** O-05: крит/добивание рукопашным → бонус GWM. */
  gwmBonusReady: boolean
  meleeWeaponCritOrKillThisTurn: boolean
  gwmBonusUsed: boolean
  /** O-05: попадание оружием / безоружной-импровизированной. */
  weaponHitThisTurn: boolean
  unarmedOrImprovisedHitThisTurn: boolean
  chargerBonusUsed: boolean
  crossbowExpertBonusUsed: boolean
  orcishFuryBonusUsed: boolean
  shieldMasterShoveUsed: boolean
  crusherUsedThisTurn: boolean
  piercerUsedThisTurn: boolean
  slasherUsedThisTurn: boolean
  /** O-06: Attack action with light/one-hand melee → TWF bonus ready. */
  twoWeaponBonusReady: boolean
  twoWeaponBonusUsed: boolean
  /**
   * O-07 / O-08: Отход в этот ход (Хитрое действие или действие «Отход»).
   * Блокирует обычную провокацию «вышла»; «Страж» обходит на выходе.
   */
  disengagedThisTurn: boolean
  /** O-07: Мастер древкового — бонусный конец готов после атаки древковым. */
  polearmBonusReady: boolean
  polearmBonusUsed: boolean
  /**
   * O-08: «Подготовка» — действие потрачено, ждёт реакции «Сработало».
   * Сгорает при начале своего хода (resetTurnEconomy).
   */
  readyPrepared: boolean
  readyTrigger: string
  readyKind: 'attack' | 'dash' | 'disengage' | 'dodge' | 'spell' | null
  readySpellId: string | null
  readySpellName: string | null
  readySpellLevel: number | null
  /** L-21: отметки, которые поставил мастер — игрок не снимает. */
  gmLocks: Array<TurnEconomyMarkKey | 'moved'>
  /** L-21: застигнут врасплох до конца первого хода. */
  surprised: boolean
}

export type TurnSpendBlock = {
  ok: false
  reason: string
  mark: TurnEconomyMarkKey
}

export type TurnSpendOk = { ok: true }

export type TurnSpendResult = TurnSpendOk | TurnSpendBlock

export function emptyTurnEconomy(): TurnEconomyState {
  return {
    action: false,
    bonus: false,
    reaction: false,
    objectInteraction: false,
    extraActions: 0,
    blocksMagicExtras: 0,
    actionSpentAs: null,
    castsThisTurn: [],
    moved: false,
    steadyAim: false,
    kiSpentAs: null,
    blessedStrikesUsed: false,
    favoredFoeDamageUsed: false,
    dashedThisTurn: false,
    attackActionThisTurn: false,
    gwmBonusReady: false,
    meleeWeaponCritOrKillThisTurn: false,
    gwmBonusUsed: false,
    weaponHitThisTurn: false,
    unarmedOrImprovisedHitThisTurn: false,
    chargerBonusUsed: false,
    crossbowExpertBonusUsed: false,
    orcishFuryBonusUsed: false,
    shieldMasterShoveUsed: false,
    crusherUsedThisTurn: false,
    piercerUsedThisTurn: false,
    slasherUsedThisTurn: false,
    twoWeaponBonusReady: false,
    twoWeaponBonusUsed: false,
    disengagedThisTurn: false,
    polearmBonusReady: false,
    polearmBonusUsed: false,
    readyPrepared: false,
    readyTrigger: '',
    readyKind: null,
    readySpellId: null,
    readySpellName: null,
    readySpellLevel: null,
    gmLocks: [],
    surprised: false,
  }
}

/** Сброс в начале своего хода / «Новый ход». */
export function resetTurnEconomy(_prev?: TurnEconomyState | null): TurnEconomyState {
  return emptyTurnEconomy()
}

/** Короткий/длинный отдых: сбросить метки хода, сохранить сюрприз и блокировки мастера. */
export function resetTurnEconomyOnRest(prev?: TurnEconomyState | null): TurnEconomyState {
  const row = prev ?? emptyTurnEconomy()
  return {
    ...emptyTurnEconomy(),
    gmLocks: Array.isArray(row.gmLocks) ? [...row.gmLocks] : [],
    surprised: Boolean(row.surprised),
  }
}

export function readTurnEconomy(raw: unknown): TurnEconomyState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return emptyTurnEconomy()
  }
  const row = raw as Record<string, unknown>
  const castsRaw = Array.isArray(row.casts_this_turn)
    ? row.casts_this_turn
    : Array.isArray(row.castsThisTurn)
      ? row.castsThisTurn
      : []
  const castsThisTurn: TurnCastRecord[] = []
  for (const item of castsRaw) {
    if (!item || typeof item !== 'object') continue
    const c = item as Record<string, unknown>
    const timing =
      c.timing === 'bonus' || c.timing === 'reaction' || c.timing === 'action'
        ? c.timing
        : null
    if (!timing) continue
    const name = typeof c.name === 'string' ? c.name : ''
    const id =
      typeof c.id === 'string' && c.id.trim()
        ? c.id
        : `cast-${castsThisTurn.length}`
    const level =
      typeof c.level === 'number' && Number.isFinite(c.level)
        ? Math.max(0, Math.floor(c.level))
        : 0
    castsThisTurn.push({
      id,
      name,
      level,
      timing,
      ...(c.quickened === true ? { quickened: true } : {}),
    })
  }
  const spent = row.action_spent_as ?? row.actionSpentAs
  const actionSpentAs: ActionSpentAs =
    spent === 'attack' ||
    spent === 'cast' ||
    spent === 'feature' ||
    spent === 'search' ||
    spent === 'magic' ||
    spent === 'study' ||
    spent === 'influence' ||
    spent === 'utilize'
      ? spent
      : null
  const extraRaw = row.extra_actions ?? row.extraActions
  const extraActions =
    typeof extraRaw === 'number' && Number.isFinite(extraRaw)
      ? Math.max(0, Math.floor(extraRaw))
      : 0
  const blocksMagicRaw = row.blocks_magic_extras ?? row.blocksMagicExtras
  const blocksMagicExtras =
    typeof blocksMagicRaw === 'number' && Number.isFinite(blocksMagicRaw)
      ? Math.max(0, Math.floor(blocksMagicRaw))
      : 0
  const kiRaw = row.ki_spent_as ?? row.kiSpentAs
  const kiSpentAs: TurnCastTiming | null =
    kiRaw === 'action' || kiRaw === 'bonus' || kiRaw === 'reaction'
      ? kiRaw
      : null
  return {
    action: Boolean(row.action),
    bonus: Boolean(row.bonus),
    reaction: Boolean(row.reaction),
    objectInteraction: Boolean(
      row.object_interaction ?? row.objectInteraction,
    ),
    extraActions,
    blocksMagicExtras,
    actionSpentAs,
    castsThisTurn,
    moved: Boolean(row.moved),
    steadyAim: Boolean(row.steady_aim ?? row.steadyAim),
    kiSpentAs,
    blessedStrikesUsed: Boolean(
      row.blessed_strikes_used ?? row.blessedStrikesUsed,
    ),
    favoredFoeDamageUsed: Boolean(
      row.favored_foe_damage_used ?? row.favoredFoeDamageUsed,
    ),
    dashedThisTurn: Boolean(row.dashed_this_turn ?? row.dashedThisTurn),
    attackActionThisTurn: Boolean(
      row.attack_action_this_turn ?? row.attackActionThisTurn,
    ),
    gwmBonusReady: Boolean(row.gwm_bonus_ready ?? row.gwmBonusReady),
    meleeWeaponCritOrKillThisTurn: Boolean(
      row.melee_weapon_crit_or_kill_this_turn ??
        row.meleeWeaponCritOrKillThisTurn,
    ),
    gwmBonusUsed: Boolean(row.gwm_bonus_used ?? row.gwmBonusUsed),
    weaponHitThisTurn: Boolean(
      row.weapon_hit_this_turn ?? row.weaponHitThisTurn,
    ),
    unarmedOrImprovisedHitThisTurn: Boolean(
      row.unarmed_or_improvised_hit_this_turn ??
        row.unarmedOrImprovisedHitThisTurn,
    ),
    chargerBonusUsed: Boolean(row.charger_bonus_used ?? row.chargerBonusUsed),
    crossbowExpertBonusUsed: Boolean(
      row.crossbow_expert_bonus_used ?? row.crossbowExpertBonusUsed,
    ),
    orcishFuryBonusUsed: Boolean(
      row.orcish_fury_bonus_used ?? row.orcishFuryBonusUsed,
    ),
    shieldMasterShoveUsed: Boolean(
      row.shield_master_shove_used ?? row.shieldMasterShoveUsed,
    ),
    crusherUsedThisTurn: Boolean(
      row.crusher_used_this_turn ?? row.crusherUsedThisTurn,
    ),
    piercerUsedThisTurn: Boolean(
      row.piercer_used_this_turn ?? row.piercerUsedThisTurn,
    ),
    slasherUsedThisTurn: Boolean(
      row.slasher_used_this_turn ?? row.slasherUsedThisTurn,
    ),
    twoWeaponBonusReady: Boolean(
      row.two_weapon_bonus_ready ?? row.twoWeaponBonusReady,
    ),
    twoWeaponBonusUsed: Boolean(
      row.two_weapon_bonus_used ?? row.twoWeaponBonusUsed,
    ),
    disengagedThisTurn: Boolean(
      row.disengaged_this_turn ?? row.disengagedThisTurn,
    ),
    polearmBonusReady: Boolean(
      row.polearm_bonus_ready ?? row.polearmBonusReady,
    ),
    polearmBonusUsed: Boolean(
      row.polearm_bonus_used ?? row.polearmBonusUsed,
    ),
    readyPrepared: Boolean(row.ready_prepared ?? row.readyPrepared),
    readyTrigger:
      typeof (row.ready_trigger ?? row.readyTrigger) === 'string'
        ? String(row.ready_trigger ?? row.readyTrigger)
        : '',
    readyKind: (() => {
      const k = row.ready_kind ?? row.readyKind
      return k === 'attack' ||
        k === 'dash' ||
        k === 'disengage' ||
        k === 'dodge' ||
        k === 'spell'
        ? k
        : null
    })(),
    readySpellId:
      typeof (row.ready_spell_id ?? row.readySpellId) === 'string'
        ? String(row.ready_spell_id ?? row.readySpellId)
        : null,
    readySpellName:
      typeof (row.ready_spell_name ?? row.readySpellName) === 'string'
        ? String(row.ready_spell_name ?? row.readySpellName)
        : null,
    readySpellLevel: (() => {
      const n = row.ready_spell_level ?? row.readySpellLevel
      return typeof n === 'number' && Number.isFinite(n)
        ? Math.max(0, Math.floor(n))
        : null
    })(),
    gmLocks: (() => {
      const rawLocks = row.gm_locks ?? row.gmLocks
      if (!Array.isArray(rawLocks)) return []
      const out: Array<TurnEconomyMarkKey | 'moved'> = []
      for (const item of rawLocks) {
        if (
          item === 'action' ||
          item === 'bonus' ||
          item === 'reaction' ||
          item === 'object_interaction' ||
          item === 'moved'
        ) {
          if (!out.includes(item)) out.push(item)
        }
      }
      return out
    })(),
    surprised: Boolean(row.surprised),
  }
}

export function serializeTurnEconomy(
  state: TurnEconomyState,
): Record<string, unknown> {
  return {
    action: Boolean(state.action),
    bonus: Boolean(state.bonus),
    reaction: Boolean(state.reaction),
    object_interaction: Boolean(state.objectInteraction),
    extra_actions: Math.max(0, Math.floor(state.extraActions || 0)),
    blocks_magic_extras: Math.max(0, Math.floor(state.blocksMagicExtras || 0)),
    action_spent_as: state.actionSpentAs,
    casts_this_turn: state.castsThisTurn.map((c) => ({
      id: c.id,
      name: c.name,
      level: c.level,
      timing: c.timing,
      ...(c.quickened ? { quickened: true } : {}),
    })),
    moved: Boolean(state.moved),
    steady_aim: Boolean(state.steadyAim),
    ki_spent_as: state.kiSpentAs,
    blessed_strikes_used: Boolean(state.blessedStrikesUsed),
    favored_foe_damage_used: Boolean(state.favoredFoeDamageUsed),
    dashed_this_turn: Boolean(state.dashedThisTurn),
    attack_action_this_turn: Boolean(state.attackActionThisTurn),
    gwm_bonus_ready: Boolean(state.gwmBonusReady),
    melee_weapon_crit_or_kill_this_turn: Boolean(
      state.meleeWeaponCritOrKillThisTurn,
    ),
    gwm_bonus_used: Boolean(state.gwmBonusUsed),
    weapon_hit_this_turn: Boolean(state.weaponHitThisTurn),
    unarmed_or_improvised_hit_this_turn: Boolean(
      state.unarmedOrImprovisedHitThisTurn,
    ),
    charger_bonus_used: Boolean(state.chargerBonusUsed),
    crossbow_expert_bonus_used: Boolean(state.crossbowExpertBonusUsed),
    orcish_fury_bonus_used: Boolean(state.orcishFuryBonusUsed),
    shield_master_shove_used: Boolean(state.shieldMasterShoveUsed),
    crusher_used_this_turn: Boolean(state.crusherUsedThisTurn),
    piercer_used_this_turn: Boolean(state.piercerUsedThisTurn),
    slasher_used_this_turn: Boolean(state.slasherUsedThisTurn),
    two_weapon_bonus_ready: Boolean(state.twoWeaponBonusReady),
    two_weapon_bonus_used: Boolean(state.twoWeaponBonusUsed),
    disengaged_this_turn: Boolean(state.disengagedThisTurn),
    polearm_bonus_ready: Boolean(state.polearmBonusReady),
    polearm_bonus_used: Boolean(state.polearmBonusUsed),
    ready_prepared: Boolean(state.readyPrepared),
    ready_trigger: state.readyTrigger || '',
    ready_kind: state.readyKind,
    ready_spell_id: state.readySpellId,
    ready_spell_name: state.readySpellName,
    ready_spell_level: state.readySpellLevel,
    gm_locks: [...(state.gmLocks ?? [])],
    surprised: Boolean(state.surprised),
  }
}

/** L-21: игрок не снимает отметку мастера / блок неожиданности. */
export function markClearBlocked(
  state: TurnEconomyState,
  mark: TurnEconomyMarkKey,
  opts: { asGm: boolean },
): boolean {
  if (state.surprised) return true
  if (opts.asGm) return false
  return (state.gmLocks ?? []).includes(mark)
}

export function movementClearBlocked(
  state: TurnEconomyState,
  opts: { asGm: boolean },
): boolean {
  if (state.surprised) return true
  if (opts.asGm) return false
  return (state.gmLocks ?? []).includes('moved')
}

export function markIsSpent(
  state: TurnEconomyState,
  mark: TurnEconomyMarkKey,
): boolean {
  if (mark === 'action') return state.action
  if (mark === 'bonus') return state.bonus
  if (mark === 'reaction') return state.reaction
  return state.objectInteraction
}

export function toggleTurnMark(
  state: TurnEconomyState,
  mark: TurnEconomyMarkKey,
): TurnEconomyState {
  const next = { ...state, castsThisTurn: [...state.castsThisTurn] }
  if (mark === 'action') {
    next.action = !state.action
    if (!next.action) next.actionSpentAs = null
  } else if (mark === 'bonus') {
    next.bonus = !state.bonus
  } else if (mark === 'reaction') {
    next.reaction = !state.reaction
  } else {
    next.objectInteraction = !state.objectInteraction
  }
  return next
}

export function setTurnMark(
  state: TurnEconomyState,
  mark: TurnEconomyMarkKey,
  spent: boolean,
): TurnEconomyState {
  const next = { ...state, castsThisTurn: [...state.castsThisTurn] }
  if (mark === 'action') {
    next.action = spent
    if (!spent) next.actionSpentAs = null
  } else if (mark === 'bonus') {
    next.bonus = spent
  } else if (mark === 'reaction') {
    next.reaction = spent
  } else {
    next.objectInteraction = spent
  }
  return next
}

const SPENT_HINT =
  'уже потрачено — сними отметку вручную'

function block(mark: TurnEconomyMarkKey, reason = SPENT_HINT): TurnSpendBlock {
  return { ok: false, reason, mark }
}

/**
 * Атака: первая в ход тратит действие; следующие атаки, если действие
 * потрачено атакой, не блокируются (Дополнительная атака).
 */
export function canSpendAttack(state: TurnEconomyState): TurnSpendResult {
  if (!state.action) return { ok: true }
  if (state.actionSpentAs === 'attack') return { ok: true }
  if (state.extraActions > 0) return { ok: true }
  return block('action')
}

export function applyAttackSpend(state: TurnEconomyState): TurnEconomyState {
  // L-20: атака после «Точного прицеливания» снимает преимущество
  // (скорость 0 держит эффект на листе до сброса хода).
  const withSteady: TurnEconomyState = state.steadyAim
    ? { ...state, steadyAim: false }
    : state
  const base: TurnEconomyState = {
    ...withSteady,
    attackActionThisTurn: true,
  }
  if (!base.action) {
    return { ...base, action: true, actionSpentAs: 'attack' }
  }
  if (base.actionSpentAs === 'attack') {
    return base
  }
  if (base.extraActions > 0) {
    return {
      ...consumeExtraAction(base),
      actionSpentAs: base.actionSpentAs ?? 'attack',
    }
  }
  return base
}

const STEADY_AIM_HINT =
  'Точное прицеливание: бонусным — преимущество на следующую атаку, если ещё не двигался; скорость 0 до конца хода'

const STEADY_AIM_HINT_INFILTRATION =
  'Точное прицеливание (Мастерство внедрения): бонусным — преимущество на следующую атаку; можно после движения, скорость не 0'

export type SteadyAimOptions = {
  /** Assassin Infiltration Expertise 2024: ignore «already moved» and speed 0. */
  allowsMoved?: boolean
  noSpeedZero?: boolean
}

/** L-20 / T-02: «Точное прицеливание» (TCE / PHB 2024, плут 3+). */
export function canSpendSteadyAim(
  state: TurnEconomyState,
  options?: SteadyAimOptions,
): TurnSpendResult {
  if (state.moved && !options?.allowsMoved) {
    return {
      ok: false,
      reason: 'уже двигался в этот ход',
      mark: 'bonus',
    }
  }
  if (state.steadyAim) {
    return {
      ok: false,
      reason: 'уже прицелился в этот ход',
      mark: 'bonus',
    }
  }
  if (state.bonus) return block('bonus')
  return { ok: true }
}

export function applySteadyAim(
  state: TurnEconomyState,
  options?: SteadyAimOptions,
): TurnEconomyState {
  if (!canSpendSteadyAim(state, options).ok) return state
  return {
    ...state,
    bonus: true,
    steadyAim: true,
  }
}

export function steadyAimHintRu(options?: SteadyAimOptions): string {
  return options?.allowsMoved || options?.noSpeedZero
    ? STEADY_AIM_HINT_INFILTRATION
    : STEADY_AIM_HINT
}

export function setMoved(
  state: TurnEconomyState,
  moved: boolean,
): TurnEconomyState {
  return { ...state, moved: Boolean(moved) }
}

export type CunningBonusKind = 'dash' | 'disengage' | 'hide'

/** L-20: Хитрое действие — Рывок / Отход бонусным (без карты — только отметка). */
export function canSpendCunningBonus(state: TurnEconomyState): TurnSpendResult {
  if (state.bonus) return block('bonus')
  return { ok: true }
}

export function applyCunningBonus(
  state: TurnEconomyState,
  kind?: CunningBonusKind,
): TurnEconomyState {
  if (state.bonus) return state
  const next: TurnEconomyState = { ...state, bonus: true }
  if (kind === 'dash') next.dashedThisTurn = true
  if (kind === 'disengage') next.disengagedThisTurn = true
  return next
}

/** O-05 / O-08: действие «Рывок» (не Хитрое) — только флаг, отметку тратит вызывающий. */
export function markDashed(state: TurnEconomyState): TurnEconomyState {
  return { ...state, dashedThisTurn: true }
}

/** O-07 / O-08: действие «Отход» — флаг для провокаций (Страж обходит на выходе). */
export function markDisengagedThisTurn(state: TurnEconomyState): TurnEconomyState {
  return { ...state, disengagedThisTurn: true }
}

/** O-08: записать подготовку (после траты действия). */
export function markReadyPrepared(
  state: TurnEconomyState,
  opts: {
    trigger: string
    kind: TurnEconomyState['readyKind']
    spellId?: string | null
    spellName?: string | null
    spellLevel?: number | null
  },
): TurnEconomyState {
  return {
    ...state,
    readyPrepared: true,
    readyTrigger: opts.trigger.trim(),
    readyKind: opts.kind,
    readySpellId: opts.spellId ?? null,
    readySpellName: opts.spellName ?? null,
    readySpellLevel:
      typeof opts.spellLevel === 'number' && Number.isFinite(opts.spellLevel)
        ? Math.max(0, Math.floor(opts.spellLevel))
        : null,
  }
}

/** O-08: снять подготовку после «Сработало» или сгорания. */
export function clearReadyPrepared(state: TurnEconomyState): TurnEconomyState {
  return {
    ...state,
    readyPrepared: false,
    readyTrigger: '',
    readyKind: null,
    readySpellId: null,
    readySpellName: null,
    readySpellLevel: null,
  }
}

export { STEADY_AIM_HINT }

/**
 * Время каста → отметка. Ритуал/минута/час → null (не тратит боевую отметку).
 */
export function castingTimeToEconomyMark(
  raw: unknown,
): TurnCastTiming | null {
  if (raw == null) return 'action'
  const text =
    typeof raw === 'string'
      ? raw
      : typeof raw === 'object' && raw && 'condition' in (raw as object)
        ? String((raw as { condition?: string }).condition ?? '')
        : ''
  const lower = text.toLowerCase()
  if (/бонус/.test(lower)) return 'bonus'
  if (/реакц/.test(lower)) return 'reaction'
  if (/минut|минут|час|hour|ритуал|ritual/i.test(lower) && !/действ/.test(lower)) {
    const parsedEarly = parseSpellCastingTime(raw)
    if (parsedEarly.unit === 'minute' || parsedEarly.unit === 'hour') return null
  }
  const parsed = parseSpellCastingTime(raw)
  if (parsed.unit === 'bonus') return 'bonus'
  if (parsed.unit === 'reaction') return 'reaction'
  if (parsed.unit === 'action') return 'action'
  if (parsed.unit === 'minute' || parsed.unit === 'hour') return null
  if (/действ/.test(lower)) return 'action'
  if (parsed.unit === 'special') {
    if (/бонус/.test(lower)) return 'bonus'
    if (/реакц/.test(lower)) return 'reaction'
    if (/действ/.test(lower)) return 'action'
    return null
  }
  return 'action'
}

export function canSpendCast(
  state: TurnEconomyState,
  timing: TurnCastTiming | null,
): TurnSpendResult {
  if (timing == null) return { ok: true }
  if (timing === 'bonus') {
    return state.bonus ? block('bonus') : { ok: true }
  }
  if (timing === 'reaction') {
    return state.reaction ? block('reaction') : { ok: true }
  }
  if (!state.action) return { ok: true }
  if (state.extraActions > 0) return { ok: true }
  return block('action')
}

/**
 * Э6: правило бонусного заклинания (PHB 2014).
 * Реакция не входит. Заговор = уровень 0.
 * — если бонусным уже было заклинание → действием только заговор;
 * — если действием уже было заклинание → бонусно только заговор.
 * Второе заклинание действием через доп. действие (Всплеск) — ок, если бонусного каста не было.
 */
export const BONUS_SPELL_RULE_ACTION_HINT =
  'В этот ход бонусным уже было заклинание — действием можно только заговор'

export const BONUS_SPELL_RULE_BONUS_HINT =
  'После заклинания действием бонусно можно только заговор'

export function canCastByBonusSpellRule(
  state: TurnEconomyState,
  input: { timing: TurnCastTiming | null; level: number },
): TurnSpendResult {
  const timing = input.timing
  if (timing == null || timing === 'reaction') return { ok: true }
  const prior = state.castsThisTurn.filter((c) => c.timing !== 'reaction')
  const hadBonus = prior.some((c) => c.timing === 'bonus')
  const hadAction = prior.some((c) => c.timing === 'action')
  const isCantrip = Math.max(0, Math.floor(input.level)) <= 0
  if (timing === 'bonus') {
    if (hadAction && !isCantrip) {
      return { ok: false, reason: BONUS_SPELL_RULE_BONUS_HINT, mark: 'bonus' }
    }
    return { ok: true }
  }
  // action
  if (hadBonus && !isCantrip) {
    return { ok: false, reason: BONUS_SPELL_RULE_ACTION_HINT, mark: 'action' }
  }
  return { ok: true }
}

/** Отметка + правило двух заклинаний (для каста и режима «только списать»). */
export function canCastSpell(
  state: TurnEconomyState,
  input: { timing: TurnCastTiming | null; level: number },
): TurnSpendResult {
  const markGate = canSpendCast(state, input.timing)
  if (!markGate.ok) return markGate
  return canCastByBonusSpellRule(state, input)
}

/** Э7: «Всплеск действий» — +1 доп. действие, само умение отметку не тратит. */
export function applyActionSurge(
  state: TurnEconomyState,
  opts?: { blocksMagic?: boolean },
): TurnEconomyState {
  return {
    ...state,
    extraActions: state.extraActions + 1,
    blocksMagicExtras:
      (state.blocksMagicExtras || 0) + (opts?.blocksMagic ? 1 : 0),
  }
}

export const ACTION_SURGE_MAGIC_BLOCK_HINT =
  'Всплеск действий (2024) нельзя потратить на действие «Магия»'

function consumeExtraAction(state: TurnEconomyState): TurnEconomyState {
  return {
    ...state,
    extraActions: Math.max(0, state.extraActions - 1),
    blocksMagicExtras: Math.max(0, (state.blocksMagicExtras || 0) - 1),
  }
}

/**
 * P24-M02a: Magic action cannot consume an Action Surge extra.
 * Main action still free → Magic OK; only surge extras left → blocked.
 */
export function canSpendMagicAction2024(state: TurnEconomyState): TurnSpendResult {
  if (!state.action) return { ok: true }
  if (state.extraActions <= 0) return block('action')
  const blocked = Math.max(0, Math.floor(state.blocksMagicExtras || 0))
  if (blocked > 0 && state.extraActions <= blocked) {
    return { ok: false, reason: ACTION_SURGE_MAGIC_BLOCK_HINT, mark: 'action' }
  }
  return { ok: true }
}

export type HideSpendTiming = 'action' | 'bonus'

/**
 * Э9: «Засада» — действие; при «Хитром действии» и свободном бонусном — бонусное;
 * если бонусное занято, а действие свободно — действием.
 */
export function resolveHideTiming(
  state: TurnEconomyState,
  hasCunningAction: boolean,
): TurnSpendResult & { timing?: HideSpendTiming } {
  if (hasCunningAction && !state.bonus) {
    return { ok: true, timing: 'bonus' }
  }
  if (!state.action || state.extraActions > 0) {
    return { ok: true, timing: 'action' }
  }
  return block('action')
}

export function canSpendSearch(state: TurnEconomyState): TurnSpendResult {
  if (!state.action || state.extraActions > 0) return { ok: true }
  return block('action')
}

export function applySearchSpend(state: TurnEconomyState): TurnEconomyState {
  if (!state.action) {
    return { ...state, action: true, actionSpentAs: 'search' }
  }
  if (state.extraActions > 0) {
    return consumeExtraAction(state)
  }
  return state
}

/** P24-02: spend the action mark as Magic / Study / Influence / Utilize. */
export function applyNamedActionSpend(
  state: TurnEconomyState,
  spentAs: Exclude<ActionSpentAs, null>,
): TurnEconomyState {
  if (spentAs === 'magic' || spentAs === 'cast') {
    const gate = canSpendMagicAction2024(state)
    if (!gate.ok) return state
  }
  if (!state.action) {
    return { ...state, action: true, actionSpentAs: spentAs }
  }
  if (state.extraActions > 0) {
    return {
      ...consumeExtraAction(state),
      actionSpentAs: state.actionSpentAs ?? spentAs,
    }
  }
  return state
}

export function applyHideSpend(
  state: TurnEconomyState,
  timing: HideSpendTiming,
): TurnEconomyState {
  if (timing === 'bonus') {
    return { ...state, bonus: true }
  }
  return applySearchSpend(state)
}

export function applyCastSpend(
  state: TurnEconomyState,
  input: {
    timing: TurnCastTiming | null
    id?: string
    name: string
    level: number
    quickened?: boolean
  },
): TurnEconomyState {
  const timing = input.timing
  if (timing == null) return state
  const next: TurnEconomyState = {
    ...state,
    castsThisTurn: [
      ...state.castsThisTurn,
      {
        id:
          input.id ??
          (typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `cast-${Date.now()}`),
        name: input.name,
        level: Math.max(0, Math.floor(input.level)),
        timing,
        ...(input.quickened ? { quickened: true } : {}),
      },
    ],
  }
  if (timing === 'bonus') {
    next.bonus = true
    return next
  }
  if (timing === 'reaction') {
    next.reaction = true
    return next
  }
  if (!next.action) {
    next.action = true
    next.actionSpentAs = 'cast'
    return next
  }
  if (next.extraActions > 0) {
    return consumeExtraAction(next)
  }
  return next
}

/**
 * Умение: из текста «действием / бонусным / реакцией», иначе действие.
 */
export function inferFeatureTiming(
  summaryRu?: string | null,
  explicit?: SpellCastingTimeUnit | TurnCastTiming | null,
): TurnCastTiming {
  if (explicit === 'bonus' || explicit === 'reaction' || explicit === 'action') {
    return explicit
  }
  const text = (summaryRu ?? '').toLowerCase()
  if (/бонусн/.test(text) && /действ/.test(text) === false) {
    // «бонусным действием» without claiming main action
  }
  if (/как бонусн|бонусным действием|бонусное действие|за бонусн/.test(text)) {
    return 'bonus'
  }
  if (/как реакц|реакцией|реакцию|за реакц/.test(text)) {
    return 'reaction'
  }
  if (/бонусн/.test(text) && !/действи/.test(text)) return 'bonus'
  if (/реакц/.test(text) && !/действи/.test(text)) return 'reaction'
  return 'action'
}

export function canSpendFeature(
  state: TurnEconomyState,
  timing: TurnCastTiming,
): TurnSpendResult {
  return canSpendCast(state, timing)
}

export function applyFeatureSpend(
  state: TurnEconomyState,
  timing: TurnCastTiming,
): TurnEconomyState {
  if (timing === 'bonus') {
    return { ...state, bonus: true }
  }
  if (timing === 'reaction') {
    return { ...state, reaction: true }
  }
  if (!state.action) {
    return { ...state, action: true, actionSpentAs: 'feature' }
  }
  if (state.extraActions > 0) {
    return consumeExtraAction(state)
  }
  return state
}

export const TURN_MARK_LABELS: Record<TurnEconomyMarkKey, string> = {
  action: 'Действие',
  bonus: 'Бонусное',
  reaction: 'Реакция',
  object_interaction: 'Взаимодействие',
}

/** Сколько ходов до своей очереди (0 = сейчас). */
export function turnsUntilOwn(
  entries: Array<{ kind?: string; ref_id?: string; initiative_pending?: boolean }>,
  activeIndex: number,
  characterId: string,
): number | null {
  if (!entries.length) return null
  const n = entries.length
  const start = ((activeIndex % n) + n) % n
  for (let i = 0; i < n; i += 1) {
    const idx = (start + i) % n
    const e = entries[idx]
    if (e?.kind === 'pc' && e.ref_id === characterId) return i
  }
  return null
}
