/** Racial combat actions shown on the Play Desk turn strip. */

import type { TurnCastTiming } from './turnEconomy'

export type RaceCombatAction = {
  featureId: string
  nameRu: string
  summaryRu: string
  group: TurnCastTiming
  /** race-res pool id; null means the action has no rest pool. */
  poolId: string | null
  slugs: string[]
  /** Hide on Combat until character level reaches this (e.g. aasimar L3 traits). */
  fromLevel?: number
}

const KOBOLD = [
  'kobold',
  'kobold_craftiness',
  'kobold_defiance',
  'kobold_draconic_sorcery',
]

const SHIFTER = [
  'shifter',
  'shifter_beasthide',
  'shifter_longtooth',
  'shifter_swiftstride',
  'shifter_wildhunt',
]

export const RACE_COMBAT_ACTIONS: RaceCombatAction[] = [
  {
    featureId: 'rabbit_hop',
    nameRu: 'Кроличий прыжок',
    summaryRu: 'Бонусным: прыжок без провоцированной атаки (ПБ раз / длинный отдых)',
    group: 'bonus',
    poolId: 'rabbit_hop',
    slugs: ['harengon'],
  },
  {
    featureId: 'lucky_footwork',
    nameRu: 'Удачливая поступь',
    summaryRu:
      'Реакция при провале спасброска Ловкости: +1к4 к результату (ПБ раз / длинный отдых)',
    group: 'reaction',
    poolId: 'lucky_footwork',
    slugs: ['harengon'],
  },
  {
    featureId: 'draconic_cry',
    nameRu: 'Драконий рёв',
    summaryRu:
      'Бонусным: вы и союзники получаете преимущество на атаки по врагам рядом. ПБ раз / длинный отдых',
    group: 'bonus',
    poolId: 'draconic_cry',
    slugs: KOBOLD,
  },
  {
    featureId: 'hidden_step',
    nameRu: 'Скрытый шаг',
    summaryRu: 'Бонусным: невидимость до начала следующего хода. ПБ раз',
    group: 'bonus',
    poolId: 'hidden_step',
    slugs: ['firbolg'],
  },
  {
    featureId: 'fey_step',
    nameRu: 'Шаг фей',
    summaryRu: 'Бонусным: телепорт до 30 фт',
    group: 'bonus',
    poolId: 'fey_step',
    slugs: ['eladrin', 'eladrin_mpmm'],
  },
  {
    featureId: 'blessing_of_the_raven_queen',
    nameRu: 'Благословение Королевы воронов',
    summaryRu: 'Бонусным: телепорт',
    group: 'bonus',
    poolId: 'blessing_of_the_raven_queen',
    slugs: ['shadar_kai', 'shadar_kai_mpmm'],
  },
  {
    featureId: 'shifting',
    nameRu: 'Смена облика',
    summaryRu: 'Бонусным: смена облика на 1 минуту. ПБ раз / короткий или длинный отдых',
    group: 'bonus',
    poolId: 'shifting',
    slugs: SHIFTER,
  },
  {
    featureId: 'hungry_jaws',
    nameRu: 'Голодная пасть',
    summaryRu: 'Бонусным: особый укус. 1 / короткий или длинный отдых',
    group: 'bonus',
    poolId: 'hungry_jaws',
    slugs: ['lizardfolk'],
  },
  {
    featureId: 'charge',
    nameRu: 'Заряд',
    summaryRu:
      'Если в этот ход вы прошли не меньше 30 фт к цели и попали, бонусным действием удар копытами',
    group: 'bonus',
    poolId: null,
    slugs: ['centaur'],
  },
  {
    featureId: 'nimble_escape',
    nameRu: 'Проворный побег',
    summaryRu: 'Бонусным: Отход или Засада',
    group: 'bonus',
    poolId: null,
    slugs: ['goblin'],
  },
  {
    featureId: 'adrenaline_rush',
    nameRu: 'Прилив адреналина',
    summaryRu: 'Бонусным: Рывок и временные хиты = ПБ. ПБ раз / короткий отдых',
    group: 'bonus',
    poolId: 'adrenaline_rush',
    slugs: ['orc'],
  },
  {
    featureId: 'fey_gift',
    nameRu: 'Дар фей',
    summaryRu: 'Бонусным: помощь существу в 30 фт. ПБ раз / длинный отдых',
    group: 'bonus',
    poolId: 'fey_gift',
    slugs: ['hobgoblin'],
  },
  {
    featureId: 'stones_endurance',
    nameRu: 'Каменная стойкость',
    summaryRu: 'Реакцией снизить урон на 1к12 + Тел. ПБ раз / длинный отдых',
    group: 'reaction',
    poolId: 'stones_endurance',
    slugs: ['goliath'],
  },
  {
    featureId: 'hadozee_dodge',
    nameRu: 'Уклонение хадози',
    summaryRu: 'Реакцией снизить урон на 1к6 + ПБ. ПБ раз / длинный отдых',
    group: 'reaction',
    poolId: 'hadozee_dodge',
    slugs: ['hadozee'],
  },
  {
    featureId: 'shell_defense',
    nameRu: 'Укрытие в панцире',
    summaryRu: 'Бонусным: +4 КД, скорость 0',
    group: 'bonus',
    poolId: null,
    slugs: ['tortle'],
  },
  {
    featureId: 'feline_agility',
    nameRu: 'Кошачья ловкость',
    summaryRu: 'В свой ход удвоить скорость. Снова доступно после хода без перемещения',
    group: 'action',
    poolId: null,
    slugs: ['tabaxi'],
  },
  {
    featureId: 'shapechanger',
    nameRu: 'Перевёртыш',
    summaryRu: 'Действием сменить внешность',
    group: 'action',
    poolId: null,
    slugs: ['changeling'],
  },
  {
    featureId: 'vampiric_bite',
    nameRu: 'Укус вампира',
    summaryRu: 'Укус. ПБ усиленных использований / длинный отдых',
    group: 'action',
    poolId: 'vampiric_bite',
    slugs: ['dhampir'],
  },
  {
    featureId: 'starlight_step',
    nameRu: 'Звёздный шаг',
    summaryRu: 'Бонусным: телепорт. ПБ раз / длинный отдых',
    group: 'bonus',
    poolId: 'starlight_step',
    slugs: ['astral_elf'],
  },
  {
    featureId: 'astral_spark',
    nameRu: 'Астральная искра',
    summaryRu: 'При попадании оружием: +ПБ силового. ПБ раз / длинный отдых',
    group: 'action',
    poolId: 'astral_spark',
    slugs: ['giff'],
  },
  {
    featureId: 'healing_hands',
    nameRu: 'Исцеляющие руки',
    summaryRu: 'Действием: ПБк4 хитов. 1 / длинный отдых',
    group: 'action',
    poolId: 'healing_hands',
    slugs: ['aasimar'],
  },
  {
    featureId: 'healing_hands',
    nameRu: 'Целительные руки',
    summaryRu: 'Действием: хиты = уровень. 1 / длинный отдых',
    group: 'action',
    poolId: 'healing_hands',
    slugs: ['aasimar_protector', 'aasimar_scourge', 'aasimar_fallen', 'aasimar_vgtm'],
  },
  {
    featureId: 'celestial_revelation',
    nameRu: 'Небесное откровение',
    summaryRu: 'Бонусным: трансформация на 1 минуту (с 3 ур.). 1 / длинный отдых',
    group: 'bonus',
    poolId: 'celestial_revelation',
    slugs: ['aasimar'],
    fromLevel: 3,
  },
  {
    featureId: 'radiant_soul',
    nameRu: 'Сияющая душа',
    summaryRu:
      'Действием (с 3 ур.): полёт = ходьба 1 мин; доп. излучение = уровень. 1 / длинный отдых',
    group: 'action',
    poolId: 'radiant_soul',
    slugs: ['aasimar_protector'],
    fromLevel: 3,
  },
  {
    featureId: 'radiant_consumption',
    nameRu: 'Сияющее поглощение',
    summaryRu:
      'Действием (с 3 ур.): свет и излучение себе/рядом 1 мин; доп. излучение = уровень. 1 / длинный отдых',
    group: 'action',
    poolId: 'radiant_consumption',
    slugs: ['aasimar_scourge'],
    fromLevel: 3,
  },
  {
    featureId: 'necrotic_shroud',
    nameRu: 'Некротическая пелена',
    summaryRu:
      'Действием (с 3 ур.): испуг рядом 1 мин; доп. некротика = уровень. 1 / длинный отдых',
    group: 'action',
    poolId: 'necrotic_shroud',
    slugs: ['aasimar_fallen'],
    fromLevel: 3,
  },
  {
    featureId: 'forceful_presence',
    nameRu: 'Властное присутствие',
    summaryRu: 'Преимущество на одну проверку Харизмы. 1 / короткий отдых',
    group: 'action',
    poolId: 'forceful_presence',
    slugs: ['dragonborn_draconblood_egw'],
  },
  {
    featureId: 'vengeful_assault',
    nameRu: 'Мстительный удар',
    summaryRu: 'Реакцией атаковать того, кто вас ранил. 1 / короткий отдых',
    group: 'reaction',
    poolId: 'vengeful_assault',
    slugs: ['dragonborn_ravenite_egw'],
  },
  {
    featureId: 'vigilant_guardian',
    nameRu: 'Бдительный страж',
    summaryRu: 'Реакцией поменяться местами с союзником в 5 фт. 1 / длинный отдых',
    group: 'reaction',
    poolId: 'vigilant_guardian',
    slugs: ['mark_of_sentinel'],
  },
]

const ACID_SPIT_ACTION: RaceCombatAction = {
  featureId: 'acid_spit',
  nameRu: 'Кислотный плевок',
  summaryRu:
    'Действие: струя кислоты в существо в 30 фт. Спас Ловкости, Сл 8 + Тел + ПБ. 2к10 кислоты, половина при успехе. 3к10 с 11 ур., 4к10 с 17 ур. Использований: модификатор Телосложения, минимум 1, длинный отдых.',
  group: 'action',
  poolId: 'acid_spit',
  slugs: ['simic_hybrid'],
}

export function raceCombatActionsFor(
  slug: string | null | undefined,
  parentSlug?: string | null,
): RaceCombatAction[] {
  const keys = new Set(
    [slug, parentSlug].map((value) => (value || '').trim()).filter(Boolean),
  )
  if (keys.size === 0) return []
  const rows = RACE_COMBAT_ACTIONS.filter((row) => row.slugs.some((id) => keys.has(id)))
  if (keys.has('simic_hybrid')) rows.push(ACID_SPIT_ACTION)
  return rows
}

export function raceHasSavageAttacks(
  slug: string | null | undefined,
  parentSlug?: string | null,
): boolean {
  const keys = [slug, parentSlug].map((value) => (value || '').trim())
  if (keys.includes('mark_of_finding_half_orc')) return false
  return keys.some((key) => key === 'half_orc' || key.startsWith('half_orc'))
}

export const SAVAGE_ATTACKS_HINT =
  'Свирепые атаки: при критическом попадании рукопашным оружием добавьте ещё одну кость урона оружия. Кость сама не бросается.'

export const RACE_ACTIVATABLE_TRAIT_IDS = new Set([
  'healing_hands',
  'celestial_revelation',
  'radiant_soul',
  'radiant_consumption',
  'necrotic_shroud',
  'fey_step',
  'blessing_of_the_raven_queen',
  'stones_endurance',
  'shifting',
  'hungry_jaws',
  'feline_agility',
  'hidden_step',
  'fey_gift',
  'built_for_success',
  'starlight_step',
  'lucky_footwork',
  'rabbit_hop',
  'mingle_with_the_wind',
  'merge_with_stone',
  'forceful_presence',
  'vengeful_assault',
  'chromatic_warding',
  'gem_flight',
  'breath_weapon',
  'metallic_breath_weapon',
  'githzerai_shield',
  'draconic_cry',
  'adrenaline_rush',
  'hadozee_dodge',
  'astral_spark',
  'shell_defense',
  'shapechanger',
  'vampiric_bite',
  'charge',
  'nimble_escape',
  'fortune_from_the_many',
  'vigilant_guardian',
  // firbolg_magic: uses live on spell grant_cast badges, not a race-res pool
])
