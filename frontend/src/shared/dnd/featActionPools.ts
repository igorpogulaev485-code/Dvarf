/**
 * Feat action pools that the sheet can count.
 * Catalog `resource` stays the primary pool; extras are added by slug
 * so an already granted feat still gets the counter when the sheet opens.
 */
import type { AppliedFeatGrant, FeatResourceGrant } from './featGrants'

const EXTRA_POOLS: Record<string, FeatResourceGrant[]> = {
  fade_away: [
    {
      pool_id: 'fade_away',
      pool_name_ru: 'Исчезновение',
      uses: 1,
      usesProficiencyBonus: false,
      recovery: 'short_rest',
    },
  ],
  second_chance: [
    {
      pool_id: 'second_chance',
      pool_name_ru: 'Второй шанс',
      uses: 1,
      usesProficiencyBonus: false,
      recovery: 'short_rest',
    },
  ],
  orcish_fury: [
    {
      pool_id: 'orcish_fury',
      pool_name_ru: 'Орочье буйство',
      uses: 1,
      usesProficiencyBonus: false,
      recovery: 'short_rest',
    },
  ],
  cartomancer: [
    {
      pool_id: 'cartomancer_ace',
      pool_name_ru: 'Туз в рукаве',
      uses: 1,
      usesProficiencyBonus: false,
      recovery: 'long_rest',
    },
  ],
  gift_of_the_chromatic_dragon: [
    {
      pool_id: 'chromatic_infusion',
      pool_name_ru: 'Хроматическое насыщение',
      uses: 1,
      usesProficiencyBonus: false,
      recovery: 'long_rest',
    },
  ],
}

export function featResourcePools(grant: AppliedFeatGrant): FeatResourceGrant[] {
  const listed = grant.applied.resources?.length
    ? grant.applied.resources
    : grant.applied.resource
      ? [grant.applied.resource]
      : []
  const seen = new Set(listed.map((row) => row.pool_id))
  const extra = EXTRA_POOLS[String(grant.slug || '').toLowerCase()] ?? []
  const out = [...listed]
  for (const pool of extra) {
    if (seen.has(pool.pool_id)) continue
    seen.add(pool.pool_id)
    out.push(pool)
  }
  return out
}

export const ABERRANT_FLAWS_RU = [
  'Метка — источник постоянной физической боли.',
  'Метка шепчет вам. Смысл может быть неясен.',
  'Когда вы в стрессе, метка слышно шипит.',
  'Кожа вокруг метки обожжена, чешуйчатая или иссохшая.',
  'Животные рядом с вами беспокоятся.',
  'Всякий раз, когда вы используете метку, у вас меняется настроение.',
  'Ваша внешность слегка меняется, когда вы используете метку.',
  'После использования метки вам снятся кошмары.',
] as const

export function rollAberrantFlaw(rng: () => number = Math.random): {
  die: number
  text: string
} {
  const die = 1 + Math.floor(rng() * 8)
  return { die, text: ABERRANT_FLAWS_RU[die - 1] ?? ABERRANT_FLAWS_RU[0] }
}

export function isDoubleBladedScimitarName(name: string): boolean {
  return /двуклинк|двойн\w*\s*скимитар|double[- ]?bladed\s*scimitar|double[- ]?scimitar/i.test(
    name,
  )
}
