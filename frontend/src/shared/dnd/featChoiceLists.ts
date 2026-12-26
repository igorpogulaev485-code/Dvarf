/** Choice lists inside the feat setup window. */

import { sourceMatchesAllowed } from '../../features/lobby/campaignRules'
import { ARTISAN_TOOL_CHOICES } from './classGrants'
import type { FeatChoiceDef, FeatGrantDef } from './featGrants'

import { FIGHTER_FIGHTING_STYLES, fightingStyleById, isTceFightingStyle } from './fightingStyles'
import { WARLOCK_INVOCATIONS, warlockInvocationBookVisible } from './warlockInvocations'
import { campaignBookVisible } from '../../features/lobby/catalogStartRulesFilter'
import { SKILL_DEFS } from '../../features/characters/sheetTypes'

const BLAST_INVOCATIONS = new Set([
  'agonizing_blast',
  'eldritch_spear',
  'repelling_blast',
])

export type FeatChoiceListContext = {
  proficientSkills?: string[]
  knownLanguages?: string[]
  knownTools?: string[]
  takenFightingStyles?: string[]
  classSlugs?: string[]
  characterLevel?: number
  knownSpellSlugs?: string[]
  pactBoon?: string | null
  ownedInvocationIds?: string[]
  /** Null: character is outside a lobby, Tasha options stay visible. */
  allowedSources?: string[] | null
}

export type FeatChoiceOption = { id: string; label_ru: string }

function norm(value: string): string {
  return value.trim().toLowerCase()
}

function knownSet(values: string[] | undefined): Set<string> {
  return new Set((values ?? []).map(norm).filter(Boolean))
}

export function skillToolQuota(choice: Extract<FeatChoiceDef, { type: 'skill_or_tool' }>): {
  skillCount: number | null
  toolCount: number | null
} {
  const skillCount =
    typeof choice.skillCount === 'number' ? Math.max(0, Math.floor(choice.skillCount)) : null
  const toolCount =
    typeof choice.toolCount === 'number' ? Math.max(0, Math.floor(choice.toolCount)) : null
  return { skillCount, toolCount }
}

export function visibleSkillChoices(
  proficientSkills: string[] | undefined,
): Array<{ key: string; label: string }> {
  const owned = knownSet(proficientSkills)
  return SKILL_DEFS.filter((skill) => !owned.has(norm(skill.key))).map((skill) => ({
    key: skill.key,
    label: skill.label,
  }))
}

export function visibleLanguageChoices(
  languages: string[],
  knownLanguages: string[] | undefined,
): string[] {
  const known = knownSet(knownLanguages)
  return languages.filter((name) => !known.has(norm(name)))
}

export function artisanToolChoices(knownTools: string[] | undefined): string[] {
  const known = knownSet(knownTools)
  return ARTISAN_TOOL_CHOICES.filter((name) => !known.has(norm(name)))
}

export function toolAlreadyKnown(name: string, knownTools: string[] | undefined): boolean {
  return knownSet(knownTools).has(norm(name))
}

function bookAllowsTce(allowedSources: string[] | null | undefined): boolean {
  if (allowedSources == null) return true
  return sourceMatchesAllowed('tce', allowedSources)
}

export function fightingInitiateStyleOptions(
  context: FeatChoiceListContext,
): FeatChoiceOption[] {
  const taken = knownSet(context.takenFightingStyles)
  const tceOk = bookAllowsTce(context.allowedSources)
  const out: FeatChoiceOption[] = []
  for (const id of FIGHTER_FIGHTING_STYLES) {
    if (taken.has(norm(id))) continue
    if (isTceFightingStyle(id) && !tceOk) continue
    const style = fightingStyleById(id)
    if (!style) continue
    out.push({ id, label_ru: style.nameRu })
  }
  return out
}

function spellKnown(slugs: string[] | undefined, spell: string): boolean {
  const want = norm(spell)
  return (slugs ?? []).some((slug) => {
    const value = norm(slug)
    return value === want || value.endsWith(`:${want}`)
  })
}

function invocationNeedsBlast(row: (typeof WARLOCK_INVOCATIONS)[number]): boolean {
  if (row.requiresCantrip === 'eldritch_blast') return true
  if (BLAST_INVOCATIONS.has(row.id)) return true
  return false
}

function invocationNeedsCurseOrHex(context: FeatChoiceListContext): boolean {
  return (
    spellKnown(context.knownSpellSlugs, 'hex') ||
    spellKnown(context.knownSpellSlugs, 'bestow_curse') ||
    (context.classSlugs ?? []).some((slug) => norm(slug) === 'warlock')
  )
}

export function eldritchAdeptInvocationOptions(
  context: FeatChoiceListContext,
): FeatChoiceOption[] {
  const warlock = (context.classSlugs ?? []).some((slug) => norm(slug) === 'warlock')
  const level = Math.max(1, Math.floor(context.characterLevel ?? 1))
  const pact = context.pactBoon?.trim().toLowerCase() ?? ''
  const owned = knownSet(context.ownedInvocationIds)
  const tceOk = bookAllowsTce(context.allowedSources)
  const xgteOk =
    context.allowedSources == null ||
    campaignBookVisible({ allowedSources: context.allowedSources, source: 'xgte' })
  const hasBlast = spellKnown(context.knownSpellSlugs, 'eldritch_blast')
  const hasCurseGate = invocationNeedsCurseOrHex(context)
  const out: FeatChoiceOption[] = []
  for (const row of WARLOCK_INVOCATIONS) {
    if (row.deprecatedAsInvocation) continue
    if (owned.has(norm(row.id))) continue
    if (
      !warlockInvocationBookVisible({
        invocationId: row.id,
        allowedSources: context.allowedSources ?? null,
        alreadySelected: false,
      })
    ) {
      continue
    }
    if (row.sourceBook === 'xgte' && !xgteOk) continue
    if (row.sourceBook === 'tce' && !tceOk) continue
    const needsBlast = invocationNeedsBlast(row)
    const hasPrereq =
      row.minLevel != null ||
      Boolean(row.requiresPact) ||
      needsBlast ||
      Boolean(row.requiresCurseOrHex)
    if (hasPrereq && !warlock) continue
    if (row.minLevel != null && level < row.minLevel) continue
    if (row.requiresPact && row.requiresPact !== pact) continue
    if (needsBlast && !hasBlast) continue
    if (row.requiresCurseOrHex && !hasCurseGate) continue
    out.push({ id: row.id, label_ru: row.nameRu })
  }
  return out
}

export function enumOptionsForFeatChoice(
  def: FeatGrantDef,
  choice: Extract<FeatChoiceDef, { type: 'enum' }>,
  context: FeatChoiceListContext,
): FeatChoiceOption[] {
  if (def.slug === 'fighting_initiate' && choice.id === 'style') {
    return fightingInitiateStyleOptions(context)
  }
  return choice.options
}

export function enumMultiOptionsForFeatChoice(
  def: FeatGrantDef,
  choice: Extract<FeatChoiceDef, { type: 'enum_multi' }>,
  context: FeatChoiceListContext,
): FeatChoiceOption[] {
  if (def.slug === 'eldritch_adept' && choice.id === 'invocation') {
    return eldritchAdeptInvocationOptions(context)
  }
  return choice.options.map((opt) => ({ id: opt.id, label_ru: opt.label_ru }))
}
