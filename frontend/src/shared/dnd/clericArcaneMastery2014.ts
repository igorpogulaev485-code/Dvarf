/**
 * Arcana domain — Arcane Mastery (PHB 2014): one wizard spell per circle 6–9, always prepared.
 */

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