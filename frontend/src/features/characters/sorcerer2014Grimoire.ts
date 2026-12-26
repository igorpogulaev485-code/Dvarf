import {
  resolveClassCasterSlug,
  spellLearnModeForSlug,
} from '../../shared/dnd/casterProgression'
import type { ClassLevelEntry } from '../../shared/dnd/classLevels'
import type { RulesEdition } from '../../shared/api/characters'
import type { SheetSpell } from './spells'
import { isSorcererOriginManagedSheetSpell } from './sorcererOriginSpells'

/** UIS-07: sorcerer 2014 known list — spells only via level-up, not grimoire manual add/remove. */
export function sorcerer2014GrimoireManualBlocked(input: {
  edition: RulesEdition
  classes: ClassLevelEntry[]
  spell: SheetSpell
  acquisitionClassSlug?: string | null
}): boolean {
  if (input.edition !== '2014') return false
  if (spellLearnModeForSlug('sorcerer') !== 'known') return false
  const sorcRow = input.classes.find(
    (row) => row.level > 0 && resolveClassCasterSlug(row.name) === 'sorcerer',
  )
  if (!sorcRow) return false
  const slug = (input.acquisitionClassSlug ?? input.spell.class_slug ?? '')
    .trim()
    .toLowerCase()
  const onSorc =
    slug === 'sorcerer' || (input.spell.class_entry_id && input.spell.class_entry_id === sorcRow.id)
  if (!onSorc) return false
  if (isSorcererOriginManagedSheetSpell(input.spell)) return true
  return true
}

export function sorcerer2014GrimoireAddBlocked(input: {
  edition: RulesEdition
  classes: ClassLevelEntry[]
  acquisitionClassSlug?: string | null
}): boolean {
  if (input.edition !== '2014') return false
  if (spellLearnModeForSlug('sorcerer') !== 'known') return false
  const sorcRow = input.classes.find(
    (row) => row.level > 0 && resolveClassCasterSlug(row.name) === 'sorcerer',
  )
  if (!sorcRow) return false
  const slug = (input.acquisitionClassSlug ?? '').trim().toLowerCase()
  return slug === 'sorcerer'
}