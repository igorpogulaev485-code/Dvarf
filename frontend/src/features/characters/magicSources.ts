/**
 * Whether the character has any magic capability worth showing the spells panel.
 * Capability-based — not class-name-based (EK / AT / race / feat / gear count).
 */

import { bonusCantripGrants } from '../../shared/dnd/bonusCantrips'
import { characterHasCasterClass } from '../../shared/dnd/casterProgression'
import type { ClassLevelEntry } from '../../shared/dnd/classLevels'
import type { PactSlotState, SpellSlotState } from '../../shared/dnd/spells'
import {
  isFeatSheetSpell,
  isRaceSheetSpell,
  isSubclassSheetSpell,
  type SheetSpell,
} from './spells'

function hasPositiveSlots(slots: Record<string, SpellSlotState> | undefined): boolean {
  if (!slots) return false
  return Object.values(slots).some((slot) => slot && slot.max > 0)
}

function isGrantedOrKnownMagicSpell(spell: SheetSpell): boolean {
  if (isRaceSheetSpell(spell) || isFeatSheetSpell(spell) || isSubclassSheetSpell(spell)) {
    return true
  }
  if (spell.source_kind === 'feature') return true
  if (spell.id.startsWith('gear-spell:') || spell.id.startsWith('feature-spell:')) {
    return true
  }
  // Manually learned / catalog spells on the sheet also mean magic is in play.
  if (spell.catalog_id || spell.name.trim()) return true
  return false
}

function subclassHasBonusCantrips(
  slugs: ReadonlyArray<string | null | undefined> | undefined,
): boolean {
  if (!slugs?.length) return false
  for (const raw of slugs) {
    const slug = String(raw || '')
      .trim()
      .toLowerCase()
    if (!slug) continue
    if (bonusCantripGrants(slug, { values: {} }).length > 0) return true
  }
  return false
}

/**
 * True when the play desk should treat the character as having magic access:
 * caster class (incl. Eldritch Knight / Arcane Trickster), racial / feat /
 * subclass / gear grants, known spells, or any spell / pact slots.
 *
 * Subclass bonus cantrips (Way of Shadow Minor Illusion, …) count even before
 * the grant sync has written them into `known` — otherwise the spells split
 * stays hidden on a freshly created monk of shadow.
 */
export type MagicSourcesInput = {
  classes: ClassLevelEntry[]
  known: SheetSpell[]
  slots?: Record<string, SpellSlotState>
  pactSlots?: PactSlotState | null
  /** Active archetype slugs (from subclassGrants / subclassSlugByEntryId). */
  subclassSlugs?: ReadonlyArray<string | null | undefined>
}

export function characterHasFeatSheetSpells(known: SheetSpell[]): boolean {
  return known.some(isFeatSheetSpell)
}

/**
 * UF-23: non-caster whose combat magic is mainly feat grants (Magic Initiate, Fey Touched, …).
 * Spell panel should open by default — not hide behind a collapsed «Магия» split.
 */
export function characterProminentFeatMagic(input: MagicSourcesInput): boolean {
  if (!characterHasFeatSheetSpells(input.known)) return false
  if (characterHasCasterClass(input.classes)) return false
  if (input.pactSlots && input.pactSlots.max > 0) return false
  if (hasPositiveSlots(input.slots)) return false
  return characterHasMagicSources(input)
}

export function characterHasMagicSources(input: MagicSourcesInput): boolean {
  if (characterHasCasterClass(input.classes)) return true
  if (input.pactSlots && input.pactSlots.max > 0) return true
  if (hasPositiveSlots(input.slots)) return true
  if (input.known.some(isGrantedOrKnownMagicSpell)) return true
  if (subclassHasBonusCantrips(input.subclassSlugs)) return true
  return false
}
