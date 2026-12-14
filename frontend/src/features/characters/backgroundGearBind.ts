/** Bind chosen background tools and item-table picks onto inventory names. */

import {
  ARTISAN_TOOL_CHOICES,
  MUSICAL_INSTRUMENT_CHOICES,
} from '../../shared/dnd/classGrants'
import {
  GAMING_SET_CHOICES,
  type BackgroundChoiceTable,
  type BackgroundGrantDef,
  type BackgroundGrantPicks,
  type EquipmentOrChoice,
} from '../../shared/dnd/backgroundGrants'

export type GearToolCategory = 'musical' | 'gaming' | 'artisan' | 'any-tool'

const ARTISAN_LIKE = new Set(
  [
    ...ARTISAN_TOOL_CHOICES,
    'Инструменты картографа',
    'Инструменты навигатора',
    'Инструменты алхимика',
    'Инструменты ремонтника',
    'Набор травника',
  ].map((name) => name.toLowerCase()),
)

const MUSICAL = new Set(MUSICAL_INSTRUMENT_CHOICES.map((name) => name.toLowerCase()))
const GAMING = new Set(GAMING_SET_CHOICES.map((name) => name.toLowerCase()))

function norm(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Story knives from the book are carried gear, not a dagger attack. */
export function isStoryKnifeName(name: string): boolean {
  const key = norm(name)
  return key === 'небольшой нож' || key === 'маленький нож' || key.includes('небольшой нож')
}

export function genericGearCategory(name: string): GearToolCategory | null {
  const key = norm(name)
  if (!key) return null
  if (key === 'музыкальный инструмент' || key === 'музыкальные инструменты') return 'musical'
  if (key === 'игровой набор' || key === 'игровые наборы') return 'gaming'
  if (
    key === 'набор ремесленных инструментов' ||
    key === 'ремесленные инструменты' ||
    key === 'набор ремесленных инструментов (любой)'
  ) {
    return 'artisan'
  }
  if (
    key === 'инструмент или игровой набор' ||
    key === 'ремесленные инструменты или музыкальный инструмент'
  ) {
    return 'any-tool'
  }
  return null
}

export function chosenToolCategory(name: string): GearToolCategory | null {
  const key = norm(name)
  if (MUSICAL.has(key)) return 'musical'
  if (GAMING.has(key)) return 'gaming'
  if (ARTISAN_LIKE.has(key)) return 'artisan'
  return null
}

function toolFits(tool: string, category: GearToolCategory): boolean {
  const found = chosenToolCategory(tool)
  if (!found) return false
  if (category === 'any-tool') return true
  if (category === 'artisan' && found === 'artisan') return true
  return found === category
}

/** Chosen tools that can replace a generic pack line. Fixed kits stay as named. */
export function bindableChosenTools(def: BackgroundGrantDef, picks: BackgroundGrantPicks): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const name of [...def.toolProficiencies, ...picks.tools]) {
    const trimmed = name.trim()
    if (!trimmed || !chosenToolCategory(trimmed)) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
  }
  return out
}

export function packItemCoveredByEquipmentOr(
  name: string,
  choices: EquipmentOrChoice[],
): boolean {
  const key = norm(name)
  return choices.some((choice) => norm(choice.labelRu) === key)
}

/**
 * Turn a pack or OR label into the specific tool the player chose.
 * One generic slot takes one unused matching tool.
 */
export function resolveBoundGearNames(
  rawName: string,
  chosenTools: string[],
  usedTools: Set<string>,
): string[] {
  const category = genericGearCategory(rawName)
  if (!category) return [rawName]
  const match = chosenTools.find(
    (tool) => !usedTools.has(tool.toLowerCase()) && toolFits(tool, category),
  )
  if (!match) return [rawName]
  usedTools.add(match.toLowerCase())
  return [match]
}

/** OR pick that is only a tool category should not become a second proficiency. */
export function equipmentOrPickAddsToolProficiency(picked: string): boolean {
  if (genericGearCategory(picked)) return false
  return /инструмент/i.test(picked)
}

export function choiceTableGrantsInventoryItem(table: BackgroundChoiceTable): boolean {
  const id = table.id.trim().toLowerCase()
  const label = table.labelRu.trim().toLowerCase()
  if (id === 'signature_item' || id === 'trinket') return true
  return label === 'предмет' || label === 'безделушка' || label === 'объект или предмет'
}

/** Tattoo marks stay on the body. Clade and project tables are not item tables. */
export function choiceTablePickIsCarriedItem(option: string): boolean {
  const key = norm(option)
  if (!key) return false
  if (key.includes('татуиров') || key.includes('отметка на теле')) return false
  return true
}

export function inventoryNamesFromChoiceTables(
  def: BackgroundGrantDef,
  picks: BackgroundGrantPicks,
): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const table of def.choiceTables) {
    if (!choiceTableGrantsInventoryItem(table)) continue
    for (const option of picks.choiceTablePicks[table.id] ?? []) {
      if (!choiceTablePickIsCarriedItem(option)) continue
      const key = option.trim().toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      out.push(option.trim())
    }
  }
  return out
}
