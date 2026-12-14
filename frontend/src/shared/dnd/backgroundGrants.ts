/** PHB+official 2014 background grants: catalog.data → picks → ledger. */

import {
  ARTISAN_TOOL_CHOICES,
  MUSICAL_INSTRUMENT_CHOICES,
  type StartingEquipmentPackage,
  type StartingGearItem,
} from './classGrants'
import { withStartingGearWeight } from './startingGearWeights'

export type SkillChoice = {
  count: number
  from: string[] | 'any'
}

export type ToolChoice = {
  count: number
  from: string[]
}

/** Kit granted when an OR option stands for a whole equipment package. */
export type EquipmentOrGrant = {
  items: StartingGearItem[]
  coinsGp: number
  coinsSp: number
  coinsPp: number
  equipmentOrChoices: EquipmentOrChoice[]
}

/** «Молитвенник или молитвенный барабан» style forks inside background gear. */
export type EquipmentOrChoice = {
  id: string
  labelRu: string
  options: string[]
  /** Option label → full kit (Dimir second guild). Absent for a single named item. */
  grantsByOption?: Record<string, EquipmentOrGrant>
}

/** Extra flavor tables: амплуа, специализация, культура, … */
export type BackgroundChoiceTable = {
  id: string
  labelRu: string
  count: number
  options: string[]
}

export type BackgroundGrantDef = {
  slug: string
  labelRu: string
  source: string
  skillProficiencies: string[]
  skillChoices: SkillChoice | null
  toolProficiencies: string[]
  toolChoices: ToolChoice | null
  languages: string[]
  languagesChoose: number
  languagesChooseNoteRu: string | null
  /** Closed language list from the book. Empty means the usual preset list. */
  languagesFrom: string[]
  /** Haunted One: at least one chosen language must be exotic. */
  languagesFromExotic: string[]
  /** Guild merchant: navigator's tools, or one extra language instead. */
  navigatorOrLanguage: boolean
  /** House agent: house first, then that row of the ERLW table. */
  houseAgent: boolean
  featureNameRu: string | null
  featureTextRu: string | null
  featNoteRu: string | null
  equipment: StartingEquipmentPackage[]
  equipmentOrChoices: EquipmentOrChoice[]
  equipmentNoteRu: string | null
  choiceTables: BackgroundChoiceTable[]
  /** Suggested characteristics tables (optional RP picks). */
  personalityTraits: string[]
  ideals: string[]
  bonds: string[]
  flaws: string[]
  isVariant: boolean
  variantOf: string | null
  notesRu: string | null
}

export type BackgroundGrantPicks = {
  skills: string[]
  tools: string[]
  languages: string[]
  equipmentPackageId: string | null
  /** choiceId → selected option name */
  equipmentOrPicks: Record<string, string>
  /** tableId → selected option labels */
  choiceTablePicks: Record<string, string[]>
  /** 0 or personalityPickCount (usually 2). */
  personalityTraits: string[]
  ideal: string | null
  bond: string | null
  flaw: string | null
}

export type AppliedBackgroundGrant = {
  backgroundCatalogId: string
  slug: string
  skills: string[]
  tools: string[]
  languages: string[]
  /** Specific weapon proficiencies granted (e.g. gladiator exotic weapon). */
  weaponExtras: string[]
  featureNameRu: string | null
  featureTextRu: string | null
  featNoteRu: string | null
  equipmentPackageId: string | null
  equipmentOrPicks: Record<string, string>
  equipmentItemIds: string[]
  /** Attack cards from background gear weapons. */
  equipmentAttackIds: string[]
  equipmentCoinsGp: number
  equipmentCoinsSp: number
  equipmentCoinsPp: number
  choiceTablePicks: Record<string, string[]>
  personalityTraits: string[]
  ideal: string | null
  bond: string | null
  flaw: string | null
}

export const GAMING_SET_CHOICES = [
  'Кости',
  'Карты',
  'Драконьи шахматы',
  'Ставка трёх драконов',
] as const

export const HOUSE_CHOICE_TABLE_ID = 'house'
export const NAVIGATOR_OR_LANGUAGE_ID = 'navigator_or_language'
export const NAVIGATOR_TOOLS = 'Инструменты навигатора'
export const EXTRA_LANGUAGE = 'Ещё один язык'
export const DWARVISH_LANGUAGE = 'Дварфийский'

export type HouseAgentRow = {
  id: string
  labelRu: string
  fixed: string[]
  /** One gaming set or one musical instrument from this house row. */
  chooseFrom: string[] | null
}

/** ERLW House Tool Proficiencies. */
export const HOUSE_AGENT_ROWS: HouseAgentRow[] = [
  {
    id: 'cannith',
    labelRu: 'Каннит',
    fixed: ['Инструменты алхимика', 'Инструменты ремонтника'],
    chooseFrom: null,
  },
  {
    id: 'deneith',
    labelRu: 'Денейт',
    fixed: ['Транспорт (наземный)'],
    chooseFrom: [...GAMING_SET_CHOICES],
  },
  {
    id: 'ghallanda',
    labelRu: 'Галланда',
    fixed: ['Инструменты пивовара', 'Инструменты повара'],
    chooseFrom: null,
  },
  {
    id: 'jorasco',
    labelRu: 'Джораско',
    fixed: ['Инструменты алхимика', 'Набор травника'],
    chooseFrom: null,
  },
  {
    id: 'kundarak',
    labelRu: 'Кундарак',
    fixed: ['Воровские инструменты', 'Инструменты ремонтника'],
    chooseFrom: null,
  },
  {
    id: 'lyrandar',
    labelRu: 'Лирандар',
    fixed: ['Инструменты навигатора', 'Транспорт (водный)', 'Транспорт (воздушный)'],
    chooseFrom: null,
  },
  {
    id: 'medani',
    labelRu: 'Медани',
    fixed: ['Набор для грима', 'Воровские инструменты'],
    chooseFrom: null,
  },
  {
    id: 'orien',
    labelRu: 'Ориен',
    fixed: ['Транспорт (наземный)'],
    chooseFrom: [...GAMING_SET_CHOICES],
  },
  {
    id: 'phiarlan',
    labelRu: 'Фиарлан',
    fixed: ['Набор для грима'],
    chooseFrom: [...MUSICAL_INSTRUMENT_CHOICES],
  },
  {
    id: 'sivis',
    labelRu: 'Сивис',
    fixed: ['Инструменты каллиграфа', 'Набор для фальсификации'],
    chooseFrom: null,
  },
  {
    id: 'tharashk',
    labelRu: 'Тарашк',
    fixed: ['Воровские инструменты'],
    chooseFrom: [...GAMING_SET_CHOICES],
  },
  {
    id: 'thuranni',
    labelRu: 'Туранни',
    fixed: ['Набор отравителя'],
    chooseFrom: [...MUSICAL_INSTRUMENT_CHOICES],
  },
  {
    id: 'vadalis',
    labelRu: 'Вадалис',
    fixed: ['Набор травника', 'Транспорт (наземный)'],
    chooseFrom: null,
  },
]

export function houseAgentRow(labelRu: string | null | undefined): HouseAgentRow | null {
  const key = (labelRu || '').trim().toLowerCase()
  if (!key) return null
  return HOUSE_AGENT_ROWS.find((row) => row.labelRu.toLowerCase() === key) ?? null
}

export function houseAgentToolsFor(labelRu: string | null | undefined, chosen: string[]): string[] {
  const row = houseAgentRow(labelRu)
  if (!row) return []
  const picked = chosen.filter((name) =>
    (row.chooseFrom ?? []).some((item) => item.toLowerCase() === name.trim().toLowerCase()),
  )
  return [...row.fixed, ...picked.slice(0, row.chooseFrom ? 1 : 0)]
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
}

function readStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const value = item.trim()
    if (!value) continue
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(value)
  }
  return out
}

function readNumber(raw: unknown, fallback = 0): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback
}

function readSkillChoice(raw: unknown): SkillChoice | null {
  const row = asRecord(raw)
  const count = Math.max(0, Math.floor(readNumber(row.count, 0)))
  if (count <= 0) return null
  if (row.from === 'any') return { count, from: 'any' }
  const from = readStringList(row.from)
  if (from.length === 0) return { count, from: 'any' }
  return { count, from }
}

function expandToolToken(token: string): string[] {
  switch (token) {
    case 'artisan_tools':
      return [...ARTISAN_TOOL_CHOICES]
    case 'musical_instruments':
      return [...MUSICAL_INSTRUMENT_CHOICES]
    case 'gaming_sets':
      return [...GAMING_SET_CHOICES]
    case 'thieves_tools':
      return ['Воровские инструменты']
    case 'cartographer_or_navigator':
      return ['Инструменты картографа', 'Инструменты навигатора']
    case 'disguise_or_musical':
      return ['Набор для грима', ...MUSICAL_INSTRUMENT_CHOICES]
    case 'house_agent_tools': {
      const names: string[] = []
      const seen = new Set<string>()
      for (const row of HOUSE_AGENT_ROWS) {
        for (const name of [...row.fixed, ...(row.chooseFrom ?? [])]) {
          const key = name.toLowerCase()
          if (seen.has(key)) continue
          seen.add(key)
          names.push(name)
        }
      }
      return names
    }
    default:
      return [token]
  }
}

function readToolChoice(raw: unknown): ToolChoice | null {
  const row = asRecord(raw)
  const count = Math.max(0, Math.floor(readNumber(row.count, 0)))
  if (count <= 0) return null
  const tokens = readStringList(row.from)
  if (tokens.length === 0) return null
  const from: string[] = []
  const seen = new Set<string>()
  for (const token of tokens) {
    for (const name of expandToolToken(token)) {
      const key = name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      from.push(name)
    }
  }
  return from.length > 0 ? { count, from } : null
}

function readGearItem(raw: unknown): StartingGearItem | null {
  const row = asRecord(raw)
  if (typeof row.name !== 'string' || !row.name.trim()) return null
  const item: StartingGearItem = {
    name: row.name.trim(),
    qty: Math.max(1, Math.floor(readNumber(row.qty, 1))),
    armor_kind:
      row.armor_kind === 'light' ||
      row.armor_kind === 'medium' ||
      row.armor_kind === 'heavy' ||
      row.armor_kind === 'shield' ||
      row.armor_kind === 'none'
        ? row.armor_kind
        : 'none',
    base_ac: typeof row.base_ac === 'number' ? row.base_ac : null,
    weight_lb: typeof row.weight_lb === 'number' ? row.weight_lb : null,
    notes: typeof row.notes === 'string' ? row.notes : 'Снаряжение предыстории',
  }
  return withStartingGearWeight(item)
}

function readEquipmentPackages(raw: unknown): StartingEquipmentPackage[] {
  if (!Array.isArray(raw)) return []
  const packs: StartingEquipmentPackage[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : 'pack'
    const labelRu =
      typeof row.labelRu === 'string' && row.labelRu.trim()
        ? row.labelRu.trim()
        : 'Снаряжение предыстории'
    const summary = typeof row.summary === 'string' ? row.summary : ''
    const items = Array.isArray(row.items)
      ? row.items.map(readGearItem).filter((x): x is StartingGearItem => Boolean(x))
      : []
    const coinsGp = Math.max(0, Math.floor(readNumber(row.coinsGp, 0)))
    const coinsSp = Math.max(0, Math.floor(readNumber(row.coinsSp, 0)))
    const coinsPp = Math.max(0, Math.floor(readNumber(row.coinsPp, 0)))
    if (items.length === 0 && coinsGp <= 0 && coinsSp <= 0 && coinsPp <= 0) continue
    packs.push({ id, labelRu, summary, items, coinsGp, coinsSp, coinsPp })
  }
  return packs
}

function readEquipmentOrChoices(raw: unknown): EquipmentOrChoice[] {
  if (!Array.isArray(raw)) return []
  const out: EquipmentOrChoice[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : ''
    const labelRu =
      typeof row.labelRu === 'string' && row.labelRu.trim()
        ? row.labelRu.trim()
        : ''
    const options = readStringList(row.options)
    if (!id || options.length < 2) continue
    const choice: EquipmentOrChoice = {
      id,
      labelRu: labelRu || options.join(' или '),
      options,
    }
    const grants = readEquipmentOrGrants(row.grantsByOption)
    if (grants) choice.grantsByOption = grants
    out.push(choice)
  }
  return out
}

function readEquipmentOrGrants(raw: unknown): Record<string, EquipmentOrGrant> | null {
  const row = asRecord(raw)
  const out: Record<string, EquipmentOrGrant> = {}
  for (const [option, value] of Object.entries(row)) {
    const grant = asRecord(value)
    const items = Array.isArray(grant.items)
      ? grant.items.map(readGearItem).filter((item): item is StartingGearItem => Boolean(item))
      : []
    out[option] = {
      items,
      coinsGp: Math.max(0, Math.floor(readNumber(grant.coinsGp, 0))),
      coinsSp: Math.max(0, Math.floor(readNumber(grant.coinsSp, 0))),
      coinsPp: Math.max(0, Math.floor(readNumber(grant.coinsPp, 0))),
      equipmentOrChoices: readEquipmentOrChoices(grant.equipment_or_choices),
    }
  }
  return Object.keys(out).length > 0 ? out : null
}

/** OR forks that apply after the current option picks, including nested guild forks. */
export function equipmentOrChoicesForPicks(
  def: BackgroundGrantDef,
  picks: Pick<BackgroundGrantPicks, 'equipmentOrPicks'>,
): EquipmentOrChoice[] {
  const out: EquipmentOrChoice[] = []
  const walk = (choices: EquipmentOrChoice[]) => {
    for (const choice of choices) {
      out.push(choice)
      const picked = picks.equipmentOrPicks[choice.id]
      const nested = picked ? choice.grantsByOption?.[picked]?.equipmentOrChoices : undefined
      if (nested?.length) walk(nested)
    }
  }
  walk(def.equipmentOrChoices)
  return out
}

export function equipmentOrGrantForPick(
  choice: EquipmentOrChoice,
  picked: string | undefined,
): EquipmentOrGrant | null {
  if (!picked || !choice.grantsByOption) return null
  return choice.grantsByOption[picked] ?? null
}

function readChoiceTables(raw: unknown): BackgroundChoiceTable[] {
  if (!Array.isArray(raw)) return []
  const out: BackgroundChoiceTable[] = []
  for (const item of raw) {
    const row = asRecord(item)
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : ''
    const labelRu =
      typeof row.labelRu === 'string' && row.labelRu.trim()
        ? row.labelRu.trim()
        : id
    const options = readStringList(row.options)
    const count = Math.max(1, Math.floor(readNumber(row.count, 1)))
    if (!id || options.length < 2) continue
    out.push({ id, labelRu, count, options })
  }
  return out
}

/** Root backgrounds in combobox (variants open inside the setup popup). */
export function isBackgroundComboboxRoot(entry: {
  parent_id?: string | null
  data?: Record<string, unknown> | null
}): boolean {
  if (entry.parent_id) return false
  const data = entry.data ?? {}
  if (data.is_variant === true) return false
  if (typeof data.variant_of === 'string' && data.variant_of.trim()) return false
  return true
}

/** PHB variants (spy/gladiator/…) for a root catalog row. */
export function backgroundVariantsForRoot<
  T extends {
    id: string
    slug: string
    parent_id?: string | null
    sort_order: number
    name_ru: string
    data?: Record<string, unknown> | null
  },
>(root: { id: string; slug: string }, catalog: T[]): T[] {
  return catalog
    .filter((row) => {
      if (row.id === root.id) return false
      if (row.parent_id === root.id) return true
      const data = row.data ?? {}
      if (typeof data.variant_of === 'string' && data.variant_of === root.slug) {
        return true
      }
      return false
    })
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order || a.name_ru.localeCompare(b.name_ru, 'ru'),
    )
}

export function backgroundGrantDefFromCatalog(input: {
  slug: string
  nameRu: string
  data: Record<string, unknown> | null | undefined
}): BackgroundGrantDef | null {
  if (!input.slug || !input.data) return null
  const data = input.data
  return {
    slug: input.slug,
    labelRu: input.nameRu || input.slug,
    source: typeof data.source === 'string' ? data.source : 'phb',
    skillProficiencies: readStringList(data.skill_proficiencies),
    skillChoices: readSkillChoice(data.skill_choices),
    toolProficiencies: readStringList(data.tool_proficiencies),
    toolChoices: readToolChoice(data.tool_choices),
    languages: readStringList(data.languages),
    languagesChoose: Math.max(0, Math.floor(readNumber(data.languages_choose, 0))),
    languagesChooseNoteRu:
      typeof data.languages_choose_note_ru === 'string'
        ? data.languages_choose_note_ru
        : null,
    languagesFrom: readStringList(data.languages_from),
    languagesFromExotic: readStringList(data.languages_from_exotic),
    navigatorOrLanguage: data.navigator_or_language === true,
    houseAgent:
      input.slug === 'house-agent' ||
      readStringList(asRecord(data.tool_choices).from).includes('house_agent_tools'),
    featureNameRu:
      typeof data.feature_name_ru === 'string' ? data.feature_name_ru : null,
    featureTextRu:
      typeof data.feature_text_ru === 'string' ? data.feature_text_ru : null,
    featNoteRu: typeof data.feat_note_ru === 'string' ? data.feat_note_ru : null,
    equipment: readEquipmentPackages(data.starting_equipment),
    equipmentOrChoices: readEquipmentOrChoices(data.equipment_or_choices),
    equipmentNoteRu:
      typeof data.equipment_note_ru === 'string' ? data.equipment_note_ru : null,
    choiceTables: readChoiceTables(data.choice_tables),
    personalityTraits: readStringList(data.personality_traits),
    ideals: readStringList(data.ideals),
    bonds: readStringList(data.bonds),
    flaws: readStringList(data.flaws),
    isVariant: data.is_variant === true,
    variantOf: typeof data.variant_of === 'string' ? data.variant_of : null,
    notesRu: typeof data.notes_ru === 'string' ? data.notes_ru : null,
  }
}

/** PHB: usually two personality traits when the table exists. */
export function personalityPickCount(def: BackgroundGrantDef): number {
  if (def.personalityTraits.length >= 2) return 2
  if (def.personalityTraits.length === 1) return 1
  return 0
}

export function backgroundHasRoleplayTables(def: BackgroundGrantDef): boolean {
  return (
    def.personalityTraits.length > 0 ||
    def.ideals.length > 0 ||
    def.bonds.length > 0 ||
    def.flaws.length > 0
  )
}

export function resolveBackgroundGrantDef(input: {
  backgroundName: string
  catalogSlug?: string | null
  catalogData?: Record<string, unknown> | null
  nameRu?: string | null
}): BackgroundGrantDef | null {
  const slug = (input.catalogSlug && input.catalogSlug.trim()) || ''
  const label =
    (input.nameRu && input.nameRu.trim()) ||
    input.backgroundName.trim() ||
    slug ||
    ''
  if (!slug || !input.catalogData) return null
  return backgroundGrantDefFromCatalog({
    slug,
    nameRu: label || slug,
    data: input.catalogData,
  })
}

export function emptyBackgroundPicks(): BackgroundGrantPicks {
  return {
    skills: [],
    tools: [],
    languages: [],
    equipmentPackageId: null,
    equipmentOrPicks: {},
    choiceTablePicks: {},
    personalityTraits: [],
    ideal: null,
    bond: null,
    flaw: null,
  }
}

/** PHB 2014 «своя предыстория»: 2 навыка и 2 пункта инструментов/языков. */
export const CUSTOM_BACKGROUND_SLUG = 'custom'
export const CUSTOM_BACKGROUND_SKILL_COUNT = 2
export const CUSTOM_BACKGROUND_PROFICIENCY_COUNT = 2

export type CustomBackgroundChoice = {
  name: string
  skills: string[]
  tools: string[]
  languages: string[]
  featureSlug: string
  equipmentPackageId: string | null
  equipmentOrPicks: Record<string, string>
  personalityTraits: string[]
  ideal: string | null
  bond: string | null
  flaw: string | null
}

export function customBackgroundBlockingReasons(
  choice: CustomBackgroundChoice,
  featureDef: BackgroundGrantDef | null,
): string[] {
  const reasons: string[] = []
  if (!choice.name.trim()) reasons.push('Введи название предыстории.')
  if (choice.skills.length !== CUSTOM_BACKGROUND_SKILL_COUNT) {
    reasons.push(
      `Выбери навыки: нужно ${CUSTOM_BACKGROUND_SKILL_COUNT}, сейчас ${choice.skills.length}.`,
    )
  }
  if (new Set(choice.skills).size !== choice.skills.length) {
    reasons.push('Нельзя выбрать один навык дважды.')
  }
  const profCount = choice.tools.length + choice.languages.length
  if (profCount !== CUSTOM_BACKGROUND_PROFICIENCY_COUNT) {
    reasons.push(
      `Выбери инструменты и языки: нужно ${CUSTOM_BACKGROUND_PROFICIENCY_COUNT} в любом сочетании, сейчас ${profCount}.`,
    )
  }
  if (!choice.featureSlug.trim() || !featureDef?.featureNameRu) {
    reasons.push('Выбери умение из справочника предысторий.')
  }
  if (!choice.equipmentPackageId) {
    reasons.push('Выбери снаряжение похожей предыстории или «Без снаряжения».')
  } else if (
    choice.equipmentPackageId !== 'skip' &&
    featureDef &&
    !featureDef.equipment.some((pack) => pack.id === choice.equipmentPackageId)
  ) {
    reasons.push('Неизвестный пакет снаряжения.')
  } else   if (choice.personalityTraits.length > 0 && choice.personalityTraits.length !== 2) {
    reasons.push('Черты характера: выбери две или ни одной.')
  }
  if (
    choice.equipmentPackageId &&
    choice.equipmentPackageId !== 'skip' &&
    featureDef
  ) {
    for (const fork of equipmentOrChoicesForPicks(featureDef, choice)) {
      const picked = choice.equipmentOrPicks[fork.id]
      if (!picked) reasons.push(`Выбери вариант: ${fork.labelRu}.`)
      else if (!fork.options.includes(picked)) {
        reasons.push(`Неизвестный вариант снаряжения: ${fork.labelRu}.`)
      }
    }
  }
  return reasons
}

export function customBackgroundGrantDef(input: {
  name: string
  skills: string[]
  tools: string[]
  languages: string[]
  featureDef: BackgroundGrantDef
}): BackgroundGrantDef {
  return {
    slug: CUSTOM_BACKGROUND_SLUG,
    labelRu: input.name.trim(),
    source: 'custom',
    skillProficiencies: [...input.skills],
    skillChoices: null,
    toolProficiencies: [...input.tools],
    toolChoices: null,
    languages: [...input.languages],
    languagesChoose: 0,
    languagesChooseNoteRu: null,
    languagesFrom: [],
    languagesFromExotic: [],
    navigatorOrLanguage: false,
    houseAgent: false,
    featureNameRu: input.featureDef.featureNameRu,
    featureTextRu: input.featureDef.featureTextRu,
    featNoteRu: null,
    equipment: input.featureDef.equipment,
    equipmentOrChoices: input.featureDef.equipmentOrChoices,
    equipmentNoteRu: input.featureDef.equipmentNoteRu,
    choiceTables: [],
    personalityTraits: input.featureDef.personalityTraits,
    ideals: input.featureDef.ideals,
    bonds: input.featureDef.bonds,
    flaws: input.featureDef.flaws,
    isVariant: false,
    variantOf: null,
    notesRu: null,
  }
}

export function customBackgroundCatalogData(def: BackgroundGrantDef): Record<string, unknown> {
  return {
    source: def.source,
    skill_proficiencies: def.skillProficiencies,
    skill_choices: null,
    tool_proficiencies: def.toolProficiencies,
    tool_choices: null,
    languages: def.languages,
    languages_choose: 0,
    feature_name_ru: def.featureNameRu,
    feature_text_ru: def.featureTextRu,
    feat_note_ru: null,
    starting_equipment: def.equipment.map((pack) => ({
      id: pack.id,
      labelRu: pack.labelRu,
      summary: pack.summary,
      items: pack.items,
      coinsGp: pack.coinsGp ?? 0,
      coinsSp: pack.coinsSp ?? 0,
      coinsPp: pack.coinsPp ?? 0,
    })),
    equipment_or_choices: def.equipmentOrChoices,
    equipment_note_ru: def.equipmentNoteRu,
    personality_traits: def.personalityTraits,
    ideals: def.ideals,
    bonds: def.bonds,
    flaws: def.flaws,
    choice_tables: [],
  }
}

export function picksFromAppliedGrant(
  grant: AppliedBackgroundGrant,
): BackgroundGrantPicks {
  return {
    skills: [],
    tools: [],
    languages: [],
    equipmentPackageId: grant.equipmentPackageId,
    equipmentOrPicks: { ...grant.equipmentOrPicks },
    choiceTablePicks: { ...grant.choiceTablePicks },
    personalityTraits: [...grant.personalityTraits],
    ideal: grant.ideal,
    bond: grant.bond,
    flaw: grant.flaw,
  }
}

export function backgroundGrantNeedsSetupDialog(def: BackgroundGrantDef): boolean {
  if ((def.skillChoices?.count ?? 0) > 0) return true
  if ((def.toolChoices?.count ?? 0) > 0) return true
  if (def.languagesChoose > 0) return true
  if (def.equipment.length > 0) return true
  // Confirm feature text even without forks.
  return true
}

export function skillOptionsForBackground(def: BackgroundGrantDef): string[] {
  const choice = def.skillChoices
  if (!choice) return []
  if (choice.from === 'any') {
    return [
      'acrobatics',
      'animal_handling',
      'arcana',
      'athletics',
      'deception',
      'history',
      'insight',
      'intimidation',
      'investigation',
      'medicine',
      'nature',
      'perception',
      'performance',
      'persuasion',
      'religion',
      'sleight_of_hand',
      'stealth',
      'survival',
    ]
  }
  return [...choice.from]
}

/**
 * Human-readable blockers for background setup Apply.
 * Returns **all** open forks (not only the first) so the dialog can list them.
 * Shared by UI and `validateBackgroundGrantPicks` — one source of truth.
 */
function languageKey(name: string): string {
  return name.trim().toLowerCase()
}

export function clanCrafterDwarvishKnown(knownLanguages: string[] | undefined): boolean {
  return (knownLanguages ?? []).some((name) => languageKey(name) === languageKey(DWARVISH_LANGUAGE))
}

export function effectiveLanguageNeed(def: BackgroundGrantDef, picks: BackgroundGrantPicks): number {
  if (!def.navigatorOrLanguage) return def.languagesChoose
  const fork = picks.choiceTablePicks[NAVIGATOR_OR_LANGUAGE_ID]?.[0]
  if (fork === EXTRA_LANGUAGE) return def.languagesChoose + 1
  return def.languagesChoose
}

export function effectiveToolNeed(def: BackgroundGrantDef, picks: BackgroundGrantPicks): number {
  if (def.houseAgent) {
    const house = houseAgentRow(picks.choiceTablePicks[HOUSE_CHOICE_TABLE_ID]?.[0])
    if (!house) return 0
    return house.fixed.length + (house.chooseFrom ? 1 : 0)
  }
  if (def.navigatorOrLanguage) {
    const fork = picks.choiceTablePicks[NAVIGATOR_OR_LANGUAGE_ID]?.[0]
    if (fork === EXTRA_LANGUAGE) return 0
    if (fork === NAVIGATOR_TOOLS) return 1
    return def.toolChoices?.count ?? 0
  }
  return def.toolChoices?.count ?? 0
}

export function languageOptionsForBackground(
  def: BackgroundGrantDef,
  presets: readonly string[],
  knownLanguages: string[] | undefined,
): string[] {
  const fixed = new Set(def.languages.map((item) => languageKey(item)))
  const base = (def.languagesFrom.length > 0 ? def.languagesFrom : [...presets]).filter((name) => {
    const key = languageKey(name)
    if (key === 'общий') return false
    if (fixed.has(key)) return false
    return true
  })
  if (def.slug !== 'clan-crafter') return base
  if (!clanCrafterDwarvishKnown(knownLanguages)) return [DWARVISH_LANGUAGE]
  return base.filter((name) => languageKey(name) !== languageKey(DWARVISH_LANGUAGE))
}

export function toolOptionsForBackground(def: BackgroundGrantDef, picks: BackgroundGrantPicks): string[] {
  if (def.houseAgent) {
    const house = houseAgentRow(picks.choiceTablePicks[HOUSE_CHOICE_TABLE_ID]?.[0])
    if (!house?.chooseFrom) return []
    return [...house.chooseFrom]
  }
  if (def.navigatorOrLanguage) {
    const fork = picks.choiceTablePicks[NAVIGATOR_OR_LANGUAGE_ID]?.[0]
    if (fork === NAVIGATOR_TOOLS) return [NAVIGATOR_TOOLS]
    return []
  }
  return def.toolChoices?.from ?? []
}

export function backgroundSetupBlockingReasons(input: {
  def: BackgroundGrantDef | null
  picks: BackgroundGrantPicks
  /** True while a parent with variants is open and nothing chosen yet. */
  variantPending?: boolean
  /** Languages already known from race. Clan crafter uses this for the Dwarvish rule. */
  knownLanguages?: string[]
}): string[] {
  const reasons: string[] = []
  if (input.variantPending) {
    reasons.push('Выбери базовый вариант или ответвление.')
    return reasons
  }
  const { def, picks } = input
  if (!def) {
    reasons.push(
      'Для этой записи пока нет пакета эффектов — закрой и заполни вручную.',
    )
    return reasons
  }

  const skillNeed = def.skillChoices?.count ?? 0
  if (picks.skills.length !== skillNeed) {
    reasons.push(
      `Выбери навыки: нужно ${skillNeed}, сейчас ${picks.skills.length}.`,
    )
  } else if (def.skillChoices && def.skillChoices.from !== 'any') {
    const allowed = new Set(def.skillChoices.from)
    if (picks.skills.some((key) => !allowed.has(key))) {
      reasons.push('Навык вне списка предыстории.')
    }
  }
  if (new Set(picks.skills).size !== picks.skills.length) {
    reasons.push('Нельзя выбрать один навык дважды.')
  }

  if (def.houseAgent) {
    const houseName = picks.choiceTablePicks[HOUSE_CHOICE_TABLE_ID]?.[0]
    const house = houseAgentRow(houseName)
    if (!house) {
      reasons.push('Выбери дом.')
    } else {
      const expected = houseAgentToolsFor(house.labelRu, picks.tools)
      const got = [...picks.tools].map((item) => item.trim().toLowerCase()).sort()
      const want = expected.map((item) => item.toLowerCase()).sort()
      if (got.join('|') !== want.join('|')) {
        reasons.push(
          house.chooseFrom
            ? `Инструменты дома ${house.labelRu}: выбери недостающее из строки дома.`
            : `Инструменты дома ${house.labelRu} выдаются по таблице домов.`,
        )
      }
    }
  } else if (def.navigatorOrLanguage) {
    const fork = picks.choiceTablePicks[NAVIGATOR_OR_LANGUAGE_ID]?.[0]
    if (fork !== NAVIGATOR_TOOLS && fork !== EXTRA_LANGUAGE) {
      reasons.push('Выбери инструменты навигатора или ещё один язык.')
    }
  }

  const toolNeed = effectiveToolNeed(def, picks)
  if (!def.houseAgent && picks.tools.length !== toolNeed) {
    reasons.push(
      `Выбери инструменты: нужно ${toolNeed}, сейчас ${picks.tools.length}.`,
    )
  } else if (!def.houseAgent && toolNeed > 0) {
    const allowed = new Set(
      toolOptionsForBackground(def, picks).map((item) => item.toLowerCase()),
    )
    if (picks.tools.some((name) => !allowed.has(name.trim().toLowerCase()))) {
      reasons.push('Инструмент вне списка предыстории.')
    }
  }
  if (
    new Set(picks.tools.map((item) => item.toLowerCase())).size !==
    picks.tools.length
  ) {
    reasons.push('Нельзя выбрать один инструмент дважды.')
  }

  const langNeed = effectiveLanguageNeed(def, picks)
  if (picks.languages.length !== langNeed) {
    reasons.push(
      `Выбери языки: нужно ${langNeed}, сейчас ${picks.languages.length}.`,
    )
  }
  if (
    new Set(picks.languages.map((item) => item.toLowerCase())).size !==
    picks.languages.length
  ) {
    reasons.push('Нельзя выбрать один язык дважды.')
  }
  if (def.languagesFrom.length > 0) {
    const allowed = new Set(def.languagesFrom.map((item) => languageKey(item)))
    if (picks.languages.some((name) => !allowed.has(languageKey(name)))) {
      reasons.push('Язык вне списка предыстории.')
    }
  }
  if (def.languagesFromExotic.length > 0 && picks.languages.length === langNeed) {
    const exotic = new Set(def.languagesFromExotic.map((item) => languageKey(item)))
    if (!picks.languages.some((name) => exotic.has(languageKey(name)))) {
      reasons.push('Один из языков должен быть экзотическим.')
    }
  }
  if (def.slug === 'clan-crafter' && picks.languages.length === langNeed) {
    const dwarvishKnown = clanCrafterDwarvishKnown(input.knownLanguages)
    const picked = picks.languages[0] ? languageKey(picks.languages[0]) : ''
    if (!dwarvishKnown && picked !== languageKey(DWARVISH_LANGUAGE)) {
      reasons.push('Клановый ремесленник: дварфийский, пока этот язык ещё не известен.')
    }
    if (dwarvishKnown && picked === languageKey(DWARVISH_LANGUAGE)) {
      reasons.push('Дварфийский уже известен: выбери другой язык.')
    }
  }

  if (def.equipment.length > 0) {
    const id = picks.equipmentPackageId
    if (!id) {
      reasons.push('Выбери снаряжение предыстории или «Без снаряжения».')
    } else if (id !== 'skip' && !def.equipment.some((pack) => pack.id === id)) {
      reasons.push('Неизвестный пакет снаряжения.')
    } else if (id !== 'skip') {
      for (const choice of equipmentOrChoicesForPicks(def, picks)) {
        const picked = picks.equipmentOrPicks[choice.id]
        if (!picked) {
          reasons.push(`Выбери вариант: ${choice.labelRu}.`)
        } else if (!choice.options.includes(picked)) {
          reasons.push(`Неизвестный вариант снаряжения: ${choice.labelRu}.`)
        }
      }
    }
  }

  for (const table of def.choiceTables) {
    const picked = picks.choiceTablePicks[table.id] ?? []
    if (picked.length !== table.count) {
      reasons.push(
        `Выбери «${table.labelRu}»: нужно ${table.count}, сейчас ${picked.length}.`,
      )
    } else {
      const allowed = new Set(table.options)
      if (picked.some((row) => !allowed.has(row))) {
        reasons.push(`Вариант вне таблицы «${table.labelRu}».`)
      }
      if (new Set(picked).size !== picked.length) {
        reasons.push(`Нельзя выбрать один пункт «${table.labelRu}» дважды.`)
      }
    }
  }

  // RP tables are optional (0 = skip), but partial picks must be complete/valid.
  const traitNeed = personalityPickCount(def)
  if (picks.personalityTraits.length > 0) {
    if (picks.personalityTraits.length !== traitNeed) {
      reasons.push(
        `Черты характера: нужно ${traitNeed}, сейчас ${picks.personalityTraits.length} (или сними все — заполнишь позже).`,
      )
    } else {
      const allowed = new Set(def.personalityTraits)
      if (picks.personalityTraits.some((row) => !allowed.has(row))) {
        reasons.push('Черта характера вне таблицы предыстории.')
      }
      if (
        new Set(picks.personalityTraits).size !== picks.personalityTraits.length
      ) {
        reasons.push('Нельзя выбрать одну черту дважды.')
      }
    }
  }
  if (picks.ideal && !def.ideals.includes(picks.ideal)) {
    reasons.push('Идеал вне таблицы предыстории.')
  }
  if (picks.bond && !def.bonds.includes(picks.bond)) {
    reasons.push('Привязанность вне таблицы предыстории.')
  }
  if (picks.flaw && !def.flaws.includes(picks.flaw)) {
    reasons.push('Слабость вне таблицы предыстории.')
  }

  return reasons
}

export function validateBackgroundGrantPicks(input: {
  def: BackgroundGrantDef
  picks: BackgroundGrantPicks
  knownLanguages?: string[]
}): string | null {
  const reasons = backgroundSetupBlockingReasons({
    def: input.def,
    picks: input.picks,
    knownLanguages: input.knownLanguages,
  })
  return reasons[0] ?? null
}

export function formatBackgroundGrantSummary(input: {
  def: BackgroundGrantDef
  picks: BackgroundGrantPicks
}): string {
  const skills = [...input.def.skillProficiencies, ...input.picks.skills]
  const tools = [...input.def.toolProficiencies, ...input.picks.tools]
  const langs = [...input.def.languages, ...input.picks.languages]
  const bits = [
    skills.length ? `навыки: ${skills.length}` : null,
    tools.length ? `инструменты: ${tools.length}` : null,
    langs.length ? `языки: ${langs.join(', ')}` : null,
    input.def.featureNameRu ? `умение: ${input.def.featureNameRu}` : null,
    input.picks.equipmentPackageId && input.picks.equipmentPackageId !== 'skip'
      ? 'снаряжение'
      : null,
    input.picks.personalityTraits.length ||
    input.picks.ideal ||
    input.picks.bond ||
    input.picks.flaw
      ? 'черты/идеалы'
      : null,
  ]
  return bits.filter(Boolean).join(' · ')
}

export function readAppliedBackgroundGrant(raw: unknown): AppliedBackgroundGrant | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  if (
    typeof row.backgroundCatalogId !== 'string' ||
    typeof row.slug !== 'string'
  ) {
    return null
  }
  return {
    backgroundCatalogId: row.backgroundCatalogId,
    slug: row.slug,
    skills: readStringList(row.skills),
    tools: readStringList(row.tools),
    languages: readStringList(row.languages),
    featureNameRu:
      typeof row.featureNameRu === 'string' ? row.featureNameRu : null,
    featureTextRu:
      typeof row.featureTextRu === 'string' ? row.featureTextRu : null,
    featNoteRu: typeof row.featNoteRu === 'string' ? row.featNoteRu : null,
    equipmentPackageId:
      typeof row.equipmentPackageId === 'string' ? row.equipmentPackageId : null,
    equipmentOrPicks: readStringMap(row.equipmentOrPicks),
    equipmentItemIds: readStringList(row.equipmentItemIds),
    equipmentAttackIds: readStringList(row.equipmentAttackIds),
    equipmentCoinsGp: Math.max(0, Math.floor(readNumber(row.equipmentCoinsGp, 0))),
    equipmentCoinsSp: Math.max(0, Math.floor(readNumber(row.equipmentCoinsSp, 0))),
    equipmentCoinsPp: Math.max(0, Math.floor(readNumber(row.equipmentCoinsPp, 0))),
    weaponExtras: readStringList(row.weaponExtras),
    choiceTablePicks: readStringListMap(row.choiceTablePicks),
    personalityTraits: readStringList(row.personalityTraits),
    ideal: typeof row.ideal === 'string' ? row.ideal : null,
    bond: typeof row.bond === 'string' ? row.bond : null,
    flaw: typeof row.flaw === 'string' ? row.flaw : null,
  }
}

function readStringListMap(raw: unknown): Record<string, string[]> {
  const row = asRecord(raw)
  const out: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(row)) {
    const list = readStringList(value)
    if (list.length) out[key] = list
  }
  return out
}

export function formatChoiceTableSummary(
  def: BackgroundGrantDef,
  picks: BackgroundGrantPicks,
): string {
  const bits: string[] = []
  const house = picks.choiceTablePicks[HOUSE_CHOICE_TABLE_ID]?.[0]
  if (def.houseAgent && house) bits.push(`Дом: ${house}`)
  const fork = picks.choiceTablePicks[NAVIGATOR_OR_LANGUAGE_ID]?.[0]
  if (def.navigatorOrLanguage && fork) bits.push(fork)
  for (const table of def.choiceTables) {
    const selected = picks.choiceTablePicks[table.id] ?? []
    if (selected.length) bits.push(`${table.labelRu}: ${selected.join('; ')}`)
  }
  return bits.join('\n')
}

function readStringMap(raw: unknown): Record<string, string> {
  const row = asRecord(raw)
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === 'string' && value.trim()) out[key] = value.trim()
  }
  return out
}

const RP_MARKERS: Record<
  'personality' | 'ideals' | 'bonds' | 'flaws' | 'backgroundStory',
  { start: string; end: string }
> = {
  personality: {
    start: '<!-- dvarf-bg-personality -->',
    end: '<!-- /dvarf-bg-personality -->',
  },
  ideals: {
    start: '<!-- dvarf-bg-ideals -->',
    end: '<!-- /dvarf-bg-ideals -->',
  },
  bonds: {
    start: '<!-- dvarf-bg-bonds -->',
    end: '<!-- /dvarf-bg-bonds -->',
  },
  flaws: {
    start: '<!-- dvarf-bg-flaws -->',
    end: '<!-- /dvarf-bg-flaws -->',
  },
  backgroundStory: {
    start: '<!-- dvarf-bg-story -->',
    end: '<!-- /dvarf-bg-story -->',
  },
}

/** text_blocks.key → RP marker used when applying background grants. */
export const TEXT_BLOCK_RP_MARKER: Partial<
  Record<string, keyof typeof RP_MARKERS>
> = {
  personality: 'personality',
  ideals: 'ideals',
  bonds: 'bonds',
  flaws: 'flaws',
  background: 'backgroundStory',
}

/**
 * Internal HTML comments (`<!-- dvarf-… -->`) mark grant-owned slices so
 * re-apply can replace them. Never show them in Play Desk / classic UI.
 */
export function stripDvarfInternalMarkers(text: string): string {
  if (!text || !text.includes('<!--')) return text
  return text
    .replace(/<!--\s*\/?dvarf\b[\s\S]*?-->/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function upsertMarkedTextBlock(
  current: string,
  markerKey: keyof typeof RP_MARKERS,
  body: string,
): string {
  const { start, end } = RP_MARKERS[markerKey]
  const text = body.trim()
  const block = text ? `${start}\n${text}\n${end}` : ''
  const from = current.indexOf(start)
  const to = current.indexOf(end)
  if (from >= 0 && to > from) {
    const afterEnd = to + end.length
    const before = current.slice(0, from).trimEnd()
    const after = current.slice(afterEnd).trimStart()
    return [before, block, after].filter(Boolean).join('\n\n').trim()
  }
  if (!block) return current.trim()
  if (!current.trim()) return block
  return `${current.trim()}\n\n${block}`
}

/** Editor write-back: keep RP markers so background re-apply still finds the slice. */
export function storeTextBlockFromEditor(
  blockKey: string,
  previous: string,
  editedVisible: string,
): string {
  const markerKey = TEXT_BLOCK_RP_MARKER[blockKey]
  if (markerKey) {
    return upsertMarkedTextBlock(previous, markerKey, editedVisible)
  }
  if (/<!--\s*\/?dvarf\b/i.test(previous)) {
    // Mixed grant fields (traits / race / feat): keep user-visible text only.
    return editedVisible.trim()
  }
  return editedVisible
}

const FEATURE_START = '<!-- dvarf-background-feature -->'
const FEATURE_END = '<!-- /dvarf-background-feature -->'

/** Structured card for the abilities panel (and backfill helpers). */
export type BackgroundFeatureCard = {
  id: string
  nameRu: string
  summaryRu: string
}

export function buildBackgroundFeatureText(def: {
  featureNameRu?: string | null
  featureTextRu?: string | null
  featNoteRu?: string | null
}): string {
  const name = (def.featureNameRu || '').trim()
  const body = (def.featureTextRu || '').trim()
  const feat = (def.featNoteRu || '').trim()
  const parts = [
    name ? `Умение предыстории: ${name}` : 'Умение предыстории',
    body,
    feat,
  ].filter(Boolean)
  return parts.join('\n')
}

/** Glance card from an applied grant / catalog feature fields. */
export function backgroundFeatureCardFromGrant(input: {
  slug?: string | null
  featureNameRu?: string | null
  featureTextRu?: string | null
  featNoteRu?: string | null
}): BackgroundFeatureCard | null {
  const nameRu = (input.featureNameRu || '').trim()
  if (!nameRu) return null
  const summaryRu = [input.featureTextRu, input.featNoteRu]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join('\n\n')
  const slug = (input.slug || 'background').trim() || 'background'
  return {
    id: `background-feature:${slug}`,
    nameRu,
    summaryRu: summaryRu || nameRu,
  }
}

export function upsertBackgroundFeatureBlock(
  current: string,
  featureText: string,
): string {
  const body = featureText.trim()
  const block = body ? `${FEATURE_START}\n${body}\n${FEATURE_END}` : ''
  const start = current.indexOf(FEATURE_START)
  const end = current.indexOf(FEATURE_END)
  if (start >= 0 && end > start) {
    const afterEnd = end + FEATURE_END.length
    const before = current.slice(0, start).trimEnd()
    const after = current.slice(afterEnd).trimStart()
    return [before, block, after].filter(Boolean).join('\n\n').trim()
  }
  if (!block) return current.trim()
  if (!current.trim()) return block
  return `${current.trim()}\n\n${block}`
}

export function mergeBackgroundLanguages(input: {
  current: string[]
  previousApplied: string[]
  next: string[]
}): string[] {
  const remove = new Set(input.previousApplied.map((item) => item.toLowerCase()))
  const kept = input.current.filter((item) => !remove.has(item.toLowerCase()))
  const seen = new Set(kept.map((item) => item.toLowerCase()))
  const result = [...kept]
  for (const lang of input.next) {
    const key = lang.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(lang)
  }
  return result
}
