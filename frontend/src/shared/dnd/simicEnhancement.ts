/** GGR Simic Hybrid animal enhancement: level 1 pick and the second pick from level 5. */

import type {
  RaceGrantDef,
  RaceGrantPicks,
  RaceNaturalWeapon,
  RaceRacialResourceDef,
  VariableTraitChoice,
} from './raceGrants'

export const SIMIC_HYBRID_SLUG = 'simic_hybrid'
export const SIMIC_LEVEL5 = 5
export const GRAPPLING_APPENDAGES_ID = 'grappling_appendages'
export const CARAPACE_ID = 'carapace'
export const ACID_SPIT_ID = 'acid_spit'
export const MANTA_GLIDE_ID = 'manta_glide'
export const UNDERWATER_ADAPTATION_ID = 'underwater_adaptation'

export type SimicAppendageKind = 'claws' | 'tentacles'

export function isSimicHybridSlug(slug: string | null | undefined): boolean {
  return (slug || '').trim() === SIMIC_HYBRID_SLUG
}

export function simicLevel5Required(
  def: Pick<RaceGrantDef, 'variableTraitChoicesLevel5'>,
  characterLevel: number,
): boolean {
  return def.variableTraitChoicesLevel5.length > 0 && characterLevel >= SIMIC_LEVEL5
}

function findChoice(
  list: VariableTraitChoice[],
  id: string | null | undefined,
): VariableTraitChoice | null {
  if (!id) return null
  return list.find((row) => row.id === id) ?? null
}

/** Level-1 pick, including a legacy grappling-appendages id stored before the book list. */
export function resolveSimicLevel1Choice(
  def: Pick<RaceGrantDef, 'variableTraitChoices' | 'variableTraitChoicesLevel5'>,
  picks: Pick<RaceGrantPicks, 'variableTraitId'>,
): VariableTraitChoice | null {
  const current = findChoice(def.variableTraitChoices, picks.variableTraitId)
  if (current) return current
  return findChoice(def.variableTraitChoicesLevel5, picks.variableTraitId)
}

export function resolveSimicLevel5Choice(
  def: Pick<RaceGrantDef, 'variableTraitChoicesLevel5'>,
  picks: Pick<RaceGrantPicks, 'variableTraitLevel5Id'>,
  characterLevel: number,
): VariableTraitChoice | null {
  if (characterLevel < SIMIC_LEVEL5) return null
  return findChoice(def.variableTraitChoicesLevel5, picks.variableTraitLevel5Id)
}

export function simicActiveChoices(input: {
  def: Pick<RaceGrantDef, 'slug' | 'variableTraitChoices' | 'variableTraitChoicesLevel5'>
  picks: Pick<RaceGrantPicks, 'variableTraitId' | 'variableTraitLevel5Id'>
  characterLevel: number
}): VariableTraitChoice[] {
  if (!isSimicHybridSlug(input.def.slug) && input.def.variableTraitChoicesLevel5.length === 0) {
    const only = findChoice(input.def.variableTraitChoices, input.picks.variableTraitId)
    return only ? [only] : []
  }
  const out: VariableTraitChoice[] = []
  const first = resolveSimicLevel1Choice(input.def, input.picks)
  if (first) out.push(first)
  const second = resolveSimicLevel5Choice(input.def, input.picks, input.characterLevel)
  if (second && second.id !== first?.id) out.push(second)
  return out
}

export function simicNaturalWeapons(input: {
  def: Pick<RaceGrantDef, 'slug' | 'variableTraitChoices' | 'variableTraitChoicesLevel5' | 'naturalWeapons'>
  picks: Pick<RaceGrantPicks, 'variableTraitId' | 'variableTraitLevel5Id' | 'appendageKind'>
  characterLevel: number
}): RaceNaturalWeapon[] {
  const base = [...input.def.naturalWeapons]
  if (!isSimicHybridSlug(input.def.slug)) return base
  const grappling = simicActiveChoices(input).some((row) => row.id === GRAPPLING_APPENDAGES_ID)
  if (!grappling) return base
  const kind = input.picks.appendageKind
  const nameRu = kind === 'tentacles' ? 'Щупальца' : kind === 'claws' ? 'Клешни' : 'Хватательные придатки'
  base.push({
    id: GRAPPLING_APPENDAGES_ID,
    nameRu,
    damage: '1к6',
    damageType: 'дробящий',
    ability: 'str',
    proficient: true,
    notesRu:
      'Безоружная атака. После попадания бонусным действием можно схватить цель. Придатки не держат оружие и предметы.',
  })
  return base
}

export function simicRacialResources(input: {
  def: Pick<RaceGrantDef, 'slug' | 'racialResources' | 'variableTraitChoices' | 'variableTraitChoicesLevel5'>
  picks: Pick<RaceGrantPicks, 'variableTraitId' | 'variableTraitLevel5Id'>
  characterLevel: number
}): RaceRacialResourceDef[] {
  const base = [...input.def.racialResources]
  if (!isSimicHybridSlug(input.def.slug)) return base
  if (!simicActiveChoices(input).some((row) => row.id === ACID_SPIT_ID)) return base
  if (base.some((row) => row.id === ACID_SPIT_ID)) return base
  base.push({
    id: ACID_SPIT_ID,
    nameRu: 'Кислотный плевок',
    maxFrom: 'constitution_modifier',
    maxFixed: 1,
    reset: 'long',
  })
  return base
}

export function simicCarapaceAcBonus(input: {
  slug: string | null | undefined
  picks: Pick<RaceGrantPicks, 'variableTraitId' | 'variableTraitLevel5Id'> | null
  characterLevel: number
  wearingHeavyArmor: boolean
}): number {
  if (!isSimicHybridSlug(input.slug) || input.wearingHeavyArmor) return 0
  const picks = input.picks
  if (!picks) return 0
  const ids = [picks.variableTraitId]
  if (input.characterLevel >= SIMIC_LEVEL5) ids.push(picks.variableTraitLevel5Id)
  return ids.includes(CARAPACE_ID) ? 1 : 0
}

export function acidSpitDice(characterLevel: number): string {
  if (characterLevel >= 17) return '4к10'
  if (characterLevel >= 11) return '3к10'
  return '2к10'
}

export function acidSpitSaveDc(input: { conMod: number; proficiencyBonus: number }): number {
  return 8 + Math.floor(input.conMod) + Math.max(0, Math.floor(input.proficiencyBonus))
}

export function simicTraitLines(input: {
  def: Pick<RaceGrantDef, 'slug' | 'variableTraitChoices' | 'variableTraitChoicesLevel5'>
  picks: Pick<RaceGrantPicks, 'variableTraitId' | 'variableTraitLevel5Id' | 'appendageKind'>
  characterLevel: number
}): string[] {
  if (!isSimicHybridSlug(input.def.slug)) return []
  const lines: string[] = []
  for (const choice of simicActiveChoices(input)) {
    const when = choice.id === input.picks.variableTraitId ? '1 ур.' : '5 ур.'
    const summary = choice.summaryRu?.trim()
    let line = summary
      ? `Животное усиление (${when}): ${choice.labelRu}. ${summary}`
      : `Животное усиление (${when}): ${choice.labelRu}.`
    if (choice.id === GRAPPLING_APPENDAGES_ID) {
      const kind =
        input.picks.appendageKind === 'tentacles'
          ? 'щупальца'
          : input.picks.appendageKind === 'claws'
            ? 'клешни'
            : null
      if (kind) line = `${line} Вид: ${kind}.`
    }
    lines.push(line)
  }
  return lines
}

export function simicNeedsLevel5Prompt(input: {
  slug: string | null | undefined
  characterLevel: number
  variableTraitLevel5Id: string | null | undefined
  level5ChoiceCount: number
}): boolean {
  if (!isSimicHybridSlug(input.slug)) return false
  if (input.characterLevel < SIMIC_LEVEL5) return false
  if (input.level5ChoiceCount <= 0) return false
  return !input.variableTraitLevel5Id
}
