/**
 * Arcana domain — Arcane Mastery (PHB 2014): one wizard spell per circle 6–9, always prepared.
 */

import {
  emptyFeaturePicks,
  getFeatureChoicePick,
  type FeaturePicksState,
} from './featurePicks'

export const ARCANE_MASTERY_PREPARE_LABEL_2014 = 'Мастерство тайной магии'
export const CLERIC_ARCANE_MASTERY_MIN_LEVEL_2014 = 17

export const CLERIC_ARCANE_MASTERY_SPELLS_BY_CIRCLE_2014: Record<6 | 7 | 8 | 9, readonly string[]> = {
  6: ['disintegrate', 'globe_of_invulnerability', 'mass_suggestion', 'true_seeing', 'chain_lightning'],
  7: ['teleport', 'finger_of_death', 'forcecage', 'plane_shift', 'etherealness'],
  8: ['dominate_monster', 'maze', 'mind_blank', 'power_word_stun', 'sunburst'],
  9: ['wish', 'foresight', 'time_stop', 'true_polymorph', 'power_word_kill'],
}

export const CLERIC_ARCANE_MASTERY_SPELL_LABELS_RU_2014: Record<string, string> = {
  disintegrate: 'Дезинтеграция',
  globe_of_invulnerability: 'Шар неуязвимости',
  mass_suggestion: 'Массовое внушение',
  true_seeing: 'Истинное зрение',
  chain_lightning: 'Цепная молния',
  teleport: 'Телепортация',
  finger_of_death: 'Перст смерти',
  forcecage: 'Силовая клетка',
  plane_shift: 'Уход в иной мир',
  etherealness: 'Эфирность',
  dominate_monster: 'Подчинение чудовища',
  maze: 'Лабиринт',
  mind_blank: 'Чистый разум',
  power_word_stun: 'Слово силы: оглушение',
  sunburst: 'Солнечный ожог',
  wish: 'Исполнение желаний',
  foresight: 'Предвидение',
  time_stop: 'Остановка времени',
  true_polymorph: 'Истинное превращение',
  power_word_kill: 'Слово силы: смерть',
}

export function clericArcaneMasteryWizardOptions2014(circle: 6 | 7 | 8 | 9): string[] {
  return [...CLERIC_ARCANE_MASTERY_SPELLS_BY_CIRCLE_2014[circle]]
}

export function arcaneMasteryFeatureId2014(circle: 6 | 7 | 8 | 9): string {
  return `arcane_mastery_${circle}`
}

export function arcaneMasteryChoiceId2014(circle: 6 | 7 | 8 | 9): string {
  return `arcane_mastery_${circle}_pick`
}

export function readArcaneMasteryWizardSlug2014(
  picks: FeaturePicksState | null | undefined,
  classEntryId: string,
  circle: 6 | 7 | 8 | 9,
): string | null {
  const raw = getFeatureChoicePick(
    picks ?? emptyFeaturePicks(),
    classEntryId,
    arcaneMasteryFeatureId2014(circle),
    arcaneMasteryChoiceId2014(circle),
  )
  const slug = raw?.trim().toLowerCase()
  if (!slug) return null
  if (!CLERIC_ARCANE_MASTERY_SPELLS_BY_CIRCLE_2014[circle].includes(slug)) return null
  return slug
}

export function clericArcaneMasterySlugs2014(
  picks: FeaturePicksState | null | undefined,
  classEntryId: string,
  clericLevel: number,
): Array<{ circle: 6 | 7 | 8 | 9; slug: string }> {
  if (Math.floor(clericLevel) < CLERIC_ARCANE_MASTERY_MIN_LEVEL_2014) return []
  const out: Array<{ circle: 6 | 7 | 8 | 9; slug: string }> = []
  for (const circle of [6, 7, 8, 9] as const) {
    const slug = readArcaneMasteryWizardSlug2014(picks, classEntryId, circle)
    if (slug) out.push({ circle, slug })
  }
  return out
}

export type ArcaneMasteryResolvedSpell2014 = {
  slug: string
  circle: number
  nameRu: string
  catalogId?: string | null
  school?: string
  ritual?: boolean
}

export type ArcaneMasterySheetSpell = {
  id: string
  name: string
  level: number
  prepared?: boolean
  prepared_locked?: boolean
  prepare_source_label?: string
  catalog_id?: string | null
  class_slug?: string | null
  class_entry_id?: string | null
  source_kind?: string
  school?: string
  ritual?: boolean
  damage?: string
  range?: string
  attack_or_save?: string
}

export function arcaneMasteryManagedSpellId(circle: number, slug: string): string {
  return `feature-spell:${arcaneMasteryFeatureId2014(circle as 6 | 7 | 8 | 9)}:${slug}`
}

export function isArcaneMasteryManagedSpellId(id: string): boolean {
  return [6, 7, 8, 9].some((circle) =>
    id.startsWith(`feature-spell:arcane_mastery_${circle}:`),
  )
}

/** Sync always-prepared wizard picks onto the cleric spell list (2014 Arcana). */
export function syncClericArcaneMasterySpells2014<T extends ArcaneMasterySheetSpell>(input: {
  known: T[]
  featurePicks: FeaturePicksState
  classEntryId: string
  clericLevel: number
  resolveSpell: (slug: string, circle: number) => ArcaneMasteryResolvedSpell2014 | null
  createBase: () => T
  enrich?: (spell: T, nameRu: string) => T
}): { known: T[]; changed: boolean } {
  let known = input.known.filter((row) => !isArcaneMasteryManagedSpellId(row.id))
  let changed = known.length !== input.known.length
  const enrich = input.enrich ?? ((spell: T) => spell)
  for (const row of clericArcaneMasterySlugs2014(
    input.featurePicks,
    input.classEntryId,
    input.clericLevel,
  )) {
    const resolved = input.resolveSpell(row.slug, row.circle)
    if (!resolved) continue
    const id = arcaneMasteryManagedSpellId(row.circle, row.slug)
    const existing = input.known.find((spell) => spell.id === id)
    const base = existing ?? input.createBase()
    const next = enrich(
      {
        ...base,
        id,
        name: resolved.nameRu,
        level: row.circle,
        prepared: true,
        prepared_locked: true,
        prepare_source_label: ARCANE_MASTERY_PREPARE_LABEL_2014,
        catalog_id: resolved.catalogId ?? base.catalog_id ?? row.slug,
        class_slug: 'cleric',
        class_entry_id: input.classEntryId,
        source_kind: 'feature',
        school: resolved.school ?? base.school,
        ritual: resolved.ritual ?? base.ritual,
      },
      resolved.nameRu,
    )
    if (
      !existing ||
      existing.name !== next.name ||
      existing.level !== next.level ||
      existing.prepared !== next.prepared
    ) {
      changed = true
    }
    known.push(next)
  }
  return { known, changed }
}