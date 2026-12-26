/**
 * PHB 2014 barbarian passive glance outcomes (UC-20).
 */

export function barbarian2014CardOutcomeRu(input: {
  featureId: string
  barbarianLevel: number
}): string | null {
  const lv = Math.max(1, Math.floor(input.barbarianLevel) || 1)
  switch (input.featureId) {
    case 'extra_attack':
      return 'Атаки за действие: 2'
    case 'fast_movement':
      return '+10 фт. к скорости'
    case 'feral_instinct':
      return 'Преимущество на инициативу'
    case 'brutal_critical':
      return lv >= 17 ? 'Доп. кости урона: 3' : lv >= 13 ? '2' : '1'
    case 'relentless_rage':
      return `Порог спаса Тел: 10${lv >= 13 ? ' / 15' : ''}`
    case 'persistent_rage':
      return 'Ярость без концентрации'
    case 'indomitable_might':
      return 'Проверки Силы: мин. = значение Силы'
    case 'danger_sense':
      return 'Преимущество на спас Ловкости (видимые)'
    case 'reckless_attack':
      return 'Преимущество / помеха на атаки'
    default:
      return null
  }
}