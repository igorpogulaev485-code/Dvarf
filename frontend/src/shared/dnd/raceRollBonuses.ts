/**
 * Race roll_bonuses (ERLW dragonmarks, pale elf, …) — structured skill/tool dice
 * and unconditional check advantage. Edition 2014 only; never parse traits_text.
 */

export type RaceRollBonus = {
  id: string
  nameRu: string
  /** Extra die on matching skill/tool checks, e.g. `1d4`. */
  dice: string | null
  skills: string[]
  /** Tool display names (RU) or tokens like `artisan_tools` / `land_vehicles`. */
  tools: string[]
  /** Unconditional advantage on listed skill checks. */
  advantage: boolean
}

const ARTISAN_TOOL_RE =
  /инструмент(?:ы)?\s+(?:алхимика|пивовара|каллиграфа|плотника|картографа|сапожника|повара|стеклодува|ювелира|кожевника|каменщика|живописца|гончара|кузнеца|жестянщика|ткача|резчика|фальсификатора)|набор\s+травника/i

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function readStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const t = item.trim()
    if (!t) continue
    const key = t.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(t)
  }
  return out
}

function normalizeDice(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const t = raw.trim().toLowerCase().replace('к', 'd')
  const m = t.match(/^(\d*)d(\d+)$/i)
  if (!m) return null
  const count = m[1] ? Math.max(1, Number(m[1])) : 1
  const sides = Math.max(2, Number(m[2]))
  if (!Number.isFinite(count) || !Number.isFinite(sides)) return null
  return `${count}d${sides}`
}

/** Parse catalog / ledger `roll_bonuses` / `rollBonuses`. */
export function readRaceRollBonuses(raw: unknown): RaceRollBonus[] {
  if (!Array.isArray(raw)) return []
  const out: RaceRollBonus[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    const row = asRecord(item)
    const id =
      typeof row.id === 'string'
        ? row.id.trim()
        : typeof row.slug === 'string'
          ? row.slug.trim()
          : ''
    const nameRu =
      typeof row.name_ru === 'string'
        ? row.name_ru.trim()
        : typeof row.nameRu === 'string'
          ? row.nameRu.trim()
          : ''
    if (!id || !nameRu || seen.has(id)) continue
    const skills = readStringList(row.skills).map((s) => s.toLowerCase())
    const tools = readStringList(row.tools)
    const dice = normalizeDice(row.dice)
    const advantage = Boolean(row.advantage)
    if (!dice && !advantage) continue
    if (!skills.length && !tools.length) continue
    seen.add(id)
    out.push({ id, nameRu, dice, skills, tools, advantage })
  }
  return out
}

function toolMatches(spec: string, toolName: string): boolean {
  const needle = spec.trim().toLowerCase()
  const hay = toolName.trim().toLowerCase()
  if (!needle || !hay) return false
  if (needle === 'artisan_tools' || needle === 'artisan') {
    return ARTISAN_TOOL_RE.test(toolName) || /ремеслен/i.test(toolName)
  }
  if (
    needle === 'land_vehicles' ||
    needle === 'наземный транспорт' ||
    needle === 'транспорт (наземный)'
  ) {
    return /наземн|land\s*vehicle|транспорт\s*\(наземный\)/i.test(toolName)
  }
  if (hay === needle) return true
  if (needle === 'музыкальный инструмент' && MUSICAL_TOOL_RE.test(toolName)) return true
  if (needle === 'игровой набор' && GAME_SET_RE.test(toolName)) return true
  return hay.includes(needle) || needle.includes(hay)
}

export function raceRollBonusMatches(input: {
  bonus: RaceRollBonus
  skillKey?: string | null
  toolName?: string | null
}): boolean {
  const skill = (input.skillKey || '').trim().toLowerCase()
  if (skill && input.bonus.skills.includes(skill)) return true
  const tool = (input.toolName || '').trim()
  if (tool) {
    for (const spec of input.bonus.tools) {
      if (toolMatches(spec, tool)) return true
    }
  }
  return false
}

/** Extra dice chips for a skill/tool check from race roll_bonuses. */
export function raceBonusDiceForCheck(input: {
  rollBonuses: RaceRollBonus[] | null | undefined
  skillKey?: string | null
  toolName?: string | null
  /** Gate: never apply on 2024 sheets. */
  rulesEdition?: string | null
}): Array<{ dice: string; label: string }> {
  const edition = (input.rulesEdition || '2014').trim()
  if (edition === '2024') return []
  const rows = input.rollBonuses ?? []
  const out: Array<{ dice: string; label: string }> = []
  for (const bonus of rows) {
    if (!bonus.dice) continue
    if (!raceRollBonusMatches({ bonus, skillKey: input.skillKey, toolName: input.toolName })) {
      continue
    }
    out.push({ dice: bonus.dice, label: bonus.nameRu })
  }
  return out
}

/** Skills that always roll with advantage from race roll_bonuses. */
export function raceAdvantageSkillKeys(input: {
  rollBonuses: RaceRollBonus[] | null | undefined
  rulesEdition?: string | null
}): Set<string> {
  const edition = (input.rulesEdition || '2014').trim()
  if (edition === '2024') return new Set()
  const out = new Set<string>()
  for (const bonus of input.rollBonuses ?? []) {
    if (!bonus.advantage) continue
    for (const skill of bonus.skills) out.add(skill)
  }
  return out
}

export const VEDALKEN_TIRELESS_ID = 'tireless_precision'
export const VEDALKEN_TIRELESS_NAME = 'Неутомимая сосредоточенность'

const VEDALKEN_SKILLS = new Set([
  'arcana',
  'history',
  'investigation',
  'medicine',
  'performance',
  'sleight_of_hand',
])

const MUSICAL_TOOL_RE =
  /музыкальн|лютн|лир|арф|флейт|рожок|свирел|волын|барабан|цитр|шалме|виолон|скрипк/i
const GAME_SET_RE = /игровой набор|игральн|кости|карты|драконьи шахматы|три дракона/i

function skillAllowed(skill: string, allowed: ReadonlySet<string>): boolean {
  return allowed.has(skill)
}

function toolAllowed(tool: string, allowed: readonly string[]): boolean {
  const name = tool.trim()
  if (!name) return false
  const key = name.toLowerCase()
  for (const spec of allowed) {
    const needle = spec.trim().toLowerCase()
    if (!needle) continue
    if (key === needle) return true
    if (needle === 'музыкальный инструмент' && MUSICAL_TOOL_RE.test(name)) return true
    if (needle === 'игровой набор' && GAME_SET_RE.test(name)) return true
  }
  return false
}

function uniqueLower(values: readonly string[] | null | undefined): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of values ?? []) {
    const value = raw.trim().toLowerCase()
    if (!value || seen.has(value)) continue
    seen.add(value)
    out.push(value)
  }
  return out
}

function uniqueNames(values: readonly string[] | null | undefined): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of values ?? []) {
    const value = raw.trim()
    const key = value.toLowerCase()
    if (!value || seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

/**
 * Chosen skill and tool for Tireless Precision.
 * Stored picks win. An older sheet with no choice recovers a choice only when
 * exactly one catalog skill is proficient, or exactly one catalog tool is owned.
 * A removed proficiency is not restored.
 */
export function vedalkenChoicesForSheet(input: {
  pickSkills?: readonly string[] | null
  pickTools?: readonly string[] | null
  grantSkills?: readonly string[] | null
  grantTools?: readonly string[] | null
  skills?: Record<string, { is_proficient?: boolean; is_expertise?: boolean } | undefined> | null
  tools?: readonly string[] | null
  skillFrom?: readonly string[] | null
  toolFrom?: readonly string[] | null
}): { skills: string[]; tools: string[] } {
  const skillFrom = new Set(
    (input.skillFrom && input.skillFrom.length > 0
      ? input.skillFrom
      : [...VEDALKEN_SKILLS]
    ).map((skill) => skill.trim().toLowerCase()),
  )
  const toolFrom =
    input.toolFrom && input.toolFrom.length > 0 ? [...input.toolFrom] : []

  const storedSkills = uniqueLower([
    ...(input.pickSkills ?? []),
    ...(input.grantSkills ?? []),
  ]).filter((skill) => skillAllowed(skill, skillFrom))
  const storedTools = uniqueNames([...(input.pickTools ?? []), ...(input.grantTools ?? [])])

  let skills = storedSkills
  if (skills.length === 0 && input.skills) {
    const proficient = uniqueLower(
      Object.entries(input.skills)
        .filter(([, state]) => Boolean(state?.is_proficient || state?.is_expertise))
        .map(([key]) => key),
    ).filter((skill) => skillAllowed(skill, skillFrom))
    if (proficient.length === 1) skills = proficient
  }

  let tools = storedTools
  if (tools.length === 0 && toolFrom.length > 0) {
    const owned = uniqueNames(input.tools).filter((tool) => toolAllowed(tool, toolFrom))
    if (owned.length === 1) tools = owned
  }

  return { skills, tools }
}

/** Tireless Precision follows the skill and tool chosen at create, not the whole list. */
export function vedalkenRollBonuses(input: {
  skills?: readonly string[] | null
  tools?: readonly string[] | null
}): RaceRollBonus[] {
  const skills = uniqueLower(input.skills).filter((skill) => VEDALKEN_SKILLS.has(skill))
  const tools = uniqueNames(input.tools)
  if (skills.length === 0 && tools.length === 0) return []
  return [
    {
      id: VEDALKEN_TIRELESS_ID,
      nameRu: VEDALKEN_TIRELESS_NAME,
      dice: '1d4',
      skills,
      tools,
      advantage: false,
    },
  ]
}

/** Drop Tireless Precision when the rolled skill or tool is no longer proficient. */
export function raceRollBonusesForProficiency(input: {
  rollBonuses: RaceRollBonus[] | null | undefined
  skillKey?: string | null
  toolName?: string | null
  skillProficient?: boolean
  toolOwned?: boolean
}): RaceRollBonus[] {
  const rows = input.rollBonuses ?? []
  const skill = (input.skillKey || '').trim().toLowerCase()
  const tool = (input.toolName || '').trim()
  return rows.filter((bonus) => {
    if (bonus.id !== VEDALKEN_TIRELESS_ID) return true
    if (skill) {
      if (input.skillProficient === false) return false
      return bonus.skills.includes(skill)
    }
    if (tool) {
      if (input.toolOwned === false) return false
      return raceRollBonusMatches({ bonus, toolName: tool })
    }
    return false
  })
}

/** Format expression fragment for journal: `+1к4`. */
export function formatRaceBonusDiceExpr(dice: string): string {
  const t = dice.trim().toLowerCase().replace('к', 'd')
  const m = t.match(/^(\d*)d(\d+)$/i)
  if (!m) return ''
  const count = m[1] || '1'
  return `+${count}к${m[2]}`
}
