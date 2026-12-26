/** PHB 2014 starting-weapon presets (RU names from class equipment packages). */

import type { AbilityScoreKey } from './classFeatures'

export type WeaponProfGroup = 'simple' | 'martial'

export type WeaponPreset = {
  /** Canonical RU name as used on the sheet. */
  labelRu: string
  damage: string
  damageType: string
  ability: AbilityScoreKey
  /** PHB weapon table group — for «any simple/martial» pickers. */
  group: WeaponProfGroup
  /** Alternate RU labels that resolve to this preset. */
  aliases?: string[]
  /** PHB light — dual-wield / held hands (qty≥2 costs 2 hands when drawn). */
  light?: boolean
  /** Thrown/ammo flavour flag; attack rows always stack qty the same way. */
  ammoStack?: boolean
  /** Ranged weapon table row (bows, crossbows, sling, dart, net, blowgun). */
  ranged?: boolean
  /** PHB two-handed — occupies both hands while drawn. */
  twoHanded?: boolean
  /** PHB versatile — one-hand die in `damage`, two-hand die here. */
  versatileDamage?: string
  /** PHB heavy — Great Weapon Master / longbow / heavy crossbow. */
  heavy?: boolean
  /** PHB loading — crossbows / firearms; ignored by Crossbow Expert / Gunner. */
  loading?: boolean
  /** PHB starting-equipment «any martial/simple» pickers only (exclude magic catalog names). */
  startingPick?: boolean
}

const PRESETS: WeaponPreset[] = [
  { labelRu: 'Секира', damage: '1к12', damageType: 'рубящий', ability: 'str',
  group: 'martial', aliases: ['большое топорище', 'greataxe'], twoHanded: true, heavy: true },
  { labelRu: 'Боевой топор', damage: '1к8', damageType: 'рубящий', ability: 'str',
  group: 'martial', aliases: ['battleaxe'], versatileDamage: '1к10' },
  { labelRu: 'Молот', damage: '2к6', damageType: 'дробящий', ability: 'str',
  group: 'martial', aliases: ['maul', 'двуручный молот'], twoHanded: true, heavy: true },
  { labelRu: 'Ручной топор', damage: '1к6', damageType: 'рубящий', ability: 'str',
  group: 'simple', aliases: ['handaxe'], light: true },
  {
    labelRu: 'Метательное копьё',
    damage: '1к6',
    damageType: 'колющий',
    ability: 'str',
  group: 'simple',
    aliases: ['метательное копье', 'javelin'],
    ammoStack: true,
  },
  { labelRu: 'Длинный меч', damage: '1к8', damageType: 'рубящий', ability: 'str',
  group: 'martial', aliases: ['длинный меч', 'longsword'], versatileDamage: '1к10' },
  { labelRu: 'Короткий меч', damage: '1к6', damageType: 'колющий', ability: 'dex',
  group: 'martial', aliases: ['shortsword'], light: true },
  { labelRu: 'Рапира', damage: '1к8', damageType: 'колющий', ability: 'dex',
  group: 'martial', aliases: ['rapier'] },
  {
    labelRu: 'Двуклинковый скимитар',
    damage: '2к4',
    damageType: 'рубящий',
    ability: 'str',
    group: 'martial',
    aliases: [
      'двойной скимитар',
      'double-bladed scimitar',
      'double bladed scimitar',
      'double scimitar',
    ],
    twoHanded: true,
  },
  {
    labelRu: 'Ятаган',
    damage: '1к6',
    damageType: 'рубящий',
    ability: 'dex',
  group: 'martial',
    aliases: ['scimitar', 'скимитар'],
    light: true,
  },
  { labelRu: 'Кинжал', damage: '1к4', damageType: 'колющий', ability: 'dex',
  group: 'simple', aliases: ['dagger'], light: true },
  { labelRu: 'Булава', damage: '1к6', damageType: 'дробящий', ability: 'str',
  group: 'simple', aliases: ['mace'] },
  { labelRu: 'Боевой молот', damage: '1к8', damageType: 'дробящий', ability: 'str',
  group: 'martial', aliases: ['warhammer'], versatileDamage: '1к10' },
  { labelRu: 'Боевой посох', damage: '1к6', damageType: 'дробящий', ability: 'str',
  group: 'simple', aliases: ['посох', 'quarterstaff'], versatileDamage: '1к8' },
  { labelRu: 'Дубинка', damage: '1к4', damageType: 'дробящий', ability: 'str',
  group: 'simple', aliases: ['club'], light: true },
  { labelRu: 'Дротик', damage: '1к4', damageType: 'колющий', ability: 'dex',
  group: 'simple', aliases: ['dart'], ammoStack: true, ranged: true },
  { labelRu: 'Копьё', damage: '1к6', damageType: 'колющий', ability: 'str',
  group: 'simple', aliases: ['копье', 'spear'], ammoStack: true, versatileDamage: '1к8' },
  { labelRu: 'Лёгкий арбалет', damage: '1к8', damageType: 'колющий', ability: 'dex',
  group: 'simple', aliases: ['легкий арбалет', 'light crossbow'], ranged: true, twoHanded: true, loading: true },
  {
    labelRu: 'Лёгкий многозарядный арбалет',
    damage: '1к10',
    damageType: 'колющий',
    ability: 'dex',
    group: 'martial',
    aliases: [
      'легкий многозарядный арбалет',
      'light repeating crossbow',
      'light_repeating_crossbow',
    ],
    ranged: true,
    twoHanded: true,
    heavy: true,
  },
  {
    labelRu: 'Ручной арбалет',
    damage: '1к6',
    damageType: 'колющий',
    ability: 'dex',
  group: 'martial',
    aliases: ['hand crossbow', 'handcrossbow'],
    light: true,
    ranged: true,
    loading: true,
  },
  { labelRu: 'Короткий лук', damage: '1к6', damageType: 'колющий', ability: 'dex',
  group: 'simple', aliases: ['shortbow'], ranged: true, twoHanded: true },
  { labelRu: 'Длинный лук', damage: '1к8', damageType: 'колющий', ability: 'dex',
  group: 'martial', aliases: ['longbow'], ranged: true, twoHanded: true, heavy: true },
  {
    labelRu: 'Сверкающий Лунный Лук',
    startingPick: false,
    damage: '1к8+1к6',
    damageType: 'колющий + излучение',
    ability: 'dex',
    group: 'martial',
    aliases: [
      'glimmering moonbow',
      'glimmering_moonbow',
      'moonbow',
      'лунный лук',
      'сверкающий лунный лук',
    ],
    ranged: true,
  },
  {
    labelRu: 'Лук пожара',
    startingPick: false,
    damage: '1к8+1к6',
    damageType: 'колющий + огонь',
    ability: 'dex',
    group: 'martial',
    aliases: ['bow of conflagration', 'bow_of_conflagration'],
    ranged: true,
  },
  {
    labelRu: 'Лук мелодий',
    startingPick: false,
    damage: '1к8',
    damageType: 'колющий',
    ability: 'dex',
    group: 'martial',
    aliases: ['bow of melodies', 'bow_of_melodies'],
    ranged: true,
  },
  {
    labelRu: 'Звёздный арбалет',
    startingPick: false,
    damage: '1к10',
    damageType: 'колющий',
    ability: 'dex',
    group: 'martial',
    aliases: ['starshot crossbow', 'starshot_crossbow'],
    ranged: true,
  },
  {
    labelRu: 'Секира кровавой ярости',
    startingPick: false,
    damage: '1к12',
    damageType: 'рубящий',
    ability: 'str',
    group: 'martial',
    aliases: ['bloodrage greataxe', 'bloodrage_greataxe'],
  },
  {
    labelRu: 'Губительный цеп',
    startingPick: false,
    damage: '1к8',
    damageType: 'дробящий',
    ability: 'str',
    group: 'martial',
    aliases: ['ruinous flail', 'ruinous_flail'],
  },
  {
    labelRu: 'Хватающий кнут',
    startingPick: false,
    damage: '1к4',
    damageType: 'рубящий',
    ability: 'dex',
    group: 'martial',
    aliases: ['grasping whip', 'grasping_whip'],
    light: false,
  },
  {
    labelRu: 'Клинок шута',
    startingPick: false,
    damage: '1к8',
    damageType: 'рубящий',
    ability: 'str',
    group: 'martial',
    aliases: ["fool's blade", 'fools_blade'],
  },
  {
    labelRu: 'Меч планов',
    startingPick: false,
    damage: '1к8',
    damageType: 'рубящий',
    ability: 'str',
    group: 'martial',
    aliases: ['sword of the planes', 'sword_of_the_planes'],
  },
  {
    labelRu: 'Трезубец призыва прилива',
    startingPick: false,
    damage: '1к6',
    damageType: 'колющий',
    ability: 'str',
    group: 'martial',
    aliases: ['tidecaller trident', 'tidecaller_trident'],
  },
  { labelRu: 'Трезубец', damage: '1к6', damageType: 'колющий', ability: 'str',
  group: 'martial', aliases: ['trident'], versatileDamage: '1к8' },
  { labelRu: 'Сеть', damage: '—', damageType: 'особый', ability: 'dex',
  group: 'martial', aliases: ['net'], ranged: true },
  {
    labelRu: 'Лёгкий молот',
    damage: '1к4',
    damageType: 'дробящий',
    ability: 'str',
  group: 'simple',
    aliases: ['легкий молот', 'light hammer', 'lighthammer'],
    light: true,
  },
  { labelRu: 'Палица', damage: '1к8', damageType: 'дробящий', ability: 'str',
  group: 'simple', aliases: ['двуручная дубина', 'greatclub'], twoHanded: true },
  { labelRu: 'Серп', damage: '1к4', damageType: 'рубящий', ability: 'str',
  group: 'simple', aliases: ['sickle'], light: true },
  { labelRu: 'Праща', damage: '1к4', damageType: 'дробящий', ability: 'dex',
  group: 'simple', aliases: ['sling'], ranged: true },
  { labelRu: 'Алебарда', damage: '1к10', damageType: 'рубящий', ability: 'str',
  group: 'martial', aliases: ['halberd'], twoHanded: true, heavy: true },
  { labelRu: 'Глефа', damage: '1к10', damageType: 'рубящий', ability: 'str',
  group: 'martial', aliases: ['glaive'], twoHanded: true, heavy: true },
  { labelRu: 'Двуручный меч', damage: '2к6', damageType: 'рубящий', ability: 'str',
  group: 'martial', aliases: ['greatsword'], twoHanded: true, heavy: true },
  { labelRu: 'Пика', damage: '1к10', damageType: 'колющий', ability: 'str',
  group: 'martial', aliases: ['pike'], twoHanded: true, heavy: true },
  { labelRu: 'Цеп', damage: '1к8', damageType: 'дробящий', ability: 'str',
  group: 'martial', aliases: ['flail'] },
  { labelRu: 'Моргенштерн', damage: '1к8', damageType: 'колющий', ability: 'str',
  group: 'martial', aliases: ['morningstar'] },
  { labelRu: 'Кнут', damage: '1к4', damageType: 'рубящий', ability: 'dex',
  group: 'martial', aliases: ['whip'] },
  { labelRu: 'Боевая кирка', damage: '1к8', damageType: 'колющий', ability: 'str',
  group: 'martial', aliases: ['клевец', 'war pick', 'war_pick'] },
  { labelRu: 'Длинное копьё', damage: '1к12', damageType: 'колющий', ability: 'str',
  group: 'martial', aliases: ['длинное копье', 'lance'] },
  { labelRu: 'Тяжёлый арбалет', damage: '1к10', damageType: 'колющий', ability: 'dex',
  group: 'martial', aliases: ['тяжелый арбалет', 'heavy crossbow'], ranged: true, twoHanded: true, heavy: true, loading: true },
  { labelRu: 'Духовая трубка', damage: '1', damageType: 'колющий', ability: 'dex',
  group: 'martial', aliases: ['blowgun'], ranged: true },
]

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

/** Strip trailing « +1/+2/+3 » so magic variants resolve to the PHB base. */
function stripMagicBonusSuffix(name: string): string {
  return name.replace(/\s*\+\s*[123]\s*$/u, '').trim()
}

/** Resolve a starting-gear name to a weapon preset, or null for non-weapons. */
export function findWeaponPreset(name: string): WeaponPreset | null {
  const key = normalize(name)
  if (!key) return null
  const stripped = stripMagicBonusSuffix(key)
  for (const candidate of [key, stripped]) {
    if (!candidate) continue
    for (const preset of PRESETS) {
      if (normalize(preset.labelRu) === candidate) return preset
    }
    for (const preset of PRESETS) {
      if (preset.aliases?.some((alias) => normalize(alias) === candidate)) return preset
    }
  }
  // Do not substring-match («Солнечный молот» must not become maul «Молот»).
  // Magic +N is handled above; fancy magic names use catalog base_weapon_slug.
  return null
}

export type WeaponPickGroup =
  | WeaponProfGroup
  | 'simple_melee'
  | 'martial_melee'

function isStartingWeaponPreset(row: WeaponPreset): boolean {
  return row.startingPick !== false
}

/** PHB simple / martial lists for class equipment «any … weapon» picks. */
export function listWeaponPresetsByGroup(group: WeaponPickGroup): WeaponPreset[] {
  if (group === 'simple_melee') {
    return PRESETS.filter(
      (row) => row.group === 'simple' && !row.ranged && isStartingWeaponPreset(row),
    )
  }
  if (group === 'martial_melee') {
    return PRESETS.filter(
      (row) => row.group === 'martial' && !row.ranged && isStartingWeaponPreset(row),
    )
  }
  return PRESETS.filter((row) => row.group === group && isStartingWeaponPreset(row))
}
