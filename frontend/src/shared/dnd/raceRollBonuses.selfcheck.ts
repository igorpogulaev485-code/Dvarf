/**
 * Race roll_bonuses (ERLW marks d4 / pale elf advantage).
 * Run: npx tsx src/shared/dnd/raceRollBonuses.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveRaceGrantDef } from './raceGrants.ts'
import {
  raceAdvantageSkillKeys,
  raceBonusDiceForCheck,
  raceRollBonusesForProficiency,
  readRaceRollBonuses,
  vedalkenChoicesForSheet,
  vedalkenRollBonuses,
} from './raceRollBonuses.ts'
import {
  rollBonusDiceParts,
  rollSkillCheck,
} from '../../features/characters/deskRolls.ts'

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const here = dirname(fileURLToPath(import.meta.url))
const specPath = join(
  here,
  '../../../../backend/data/races/phb2014_race_catalog_spec.json',
)
const spec = JSON.parse(readFileSync(specPath, 'utf8')) as {
  races: Array<Record<string, unknown> & { slug: string; name_ru: string }>
}

function defFor(slug: string) {
  const row = spec.races.find((race) => race.slug === slug)
  assert(row, `missing ${slug}`)
  const def = resolveRaceGrantDef({
    raceName: row.name_ru,
    catalogSlug: row.slug,
    catalogData: row,
    nameRu: row.name_ru,
  })
  assert(def, `resolve failed for ${slug}`)
  return def
}

const MARK_SLUGS = [
  'mark_of_warding',
  'mark_of_shadow',
  'mark_of_healing',
  'mark_of_hospitality',
  'mark_of_finding_human',
  'mark_of_handling',
  'mark_of_making',
  'mark_of_passage',
  'mark_of_sentinel',
  'mark_of_scribing',
  'mark_of_detection',
  'mark_of_storm',
  'mark_of_finding_half_orc',
] as const

for (const slug of MARK_SLUGS) {
  const def = defFor(slug)
  assert(def.rollBonuses.length >= 1, `${slug} has roll_bonuses`)
  assert(
    def.rollBonuses.every((row) => row.dice === '1d4'),
    `${slug} d4`,
  )
}

{
  const shadow = defFor('mark_of_shadow')
  const stealth = raceBonusDiceForCheck({
    rollBonuses: shadow.rollBonuses,
    skillKey: 'stealth',
    rulesEdition: '2014',
  })
  assert(stealth.length === 1 && stealth[0]?.dice === '1d4', 'shadow stealth d4')
  assert(
    /лукавого/i.test(stealth[0]?.label ?? ''),
    `shadow label got ${stealth[0]?.label}`,
  )
  const athletics = raceBonusDiceForCheck({
    rollBonuses: shadow.rollBonuses,
    skillKey: 'athletics',
    rulesEdition: '2014',
  })
  assert(athletics.length === 0, 'shadow athletics no d4')
  const as2024 = raceBonusDiceForCheck({
    rollBonuses: shadow.rollBonuses,
    skillKey: 'stealth',
    rulesEdition: '2024',
  })
  assert(as2024.length === 0, '2024 edition gated')
}

{
  const pale = defFor('pale_elf')
  const keys = raceAdvantageSkillKeys({
    rollBonuses: pale.rollBonuses,
    rulesEdition: '2014',
  })
  assert(keys.has('investigation') && keys.has('insight'), 'pale elf adv skills')
  assert(
    raceBonusDiceForCheck({
      rollBonuses: pale.rollBonuses,
      skillKey: 'investigation',
      rulesEdition: '2014',
    }).length === 0,
    'pale elf is advantage not die',
  )
}

{
  const human = defFor('human')
  assert((human.rollBonuses ?? []).length === 0, 'plain human no roll_bonuses')
}

{
  const parsed = readRaceRollBonuses([
    {
      id: 'x',
      name_ru: 'Тест',
      dice: '1к4',
      skills: ['stealth'],
    },
  ])
  assert(parsed[0]?.dice === '1d4', 'к normalized to d')
  const rolled = rollBonusDiceParts(
    [{ dice: '1d4', label: 'Интуиция лукавого' }],
    () => 0.99,
  )
  assert(rolled.total === 4, 'forced d4=4')
  assert(/\+1к4 \(Интуиция лукавого\)/.test(rolled.text), `text ${rolled.text}`)
}

{
  let calls = 0
  const rng = () => {
    // 1st: d20 → 11 (0.5); 2nd: d4 → 3 (0.5)
    calls += 1
    return 0.5
  }
  const payload = rollSkillCheck(
    'Скрытность',
    5,
    'normal',
    rng,
    null,
    null,
    [{ dice: '1d4', label: 'Интуиция лукавого' }],
  )
  assert(calls >= 2, 'rolled d20 and d4')
  assert(payload.total === 11 + 5 + 3, `total ${payload.total}`)
  assert(payload.modifierTotal === 5, `mod-only chip ${payload.modifierTotal}`)
  const rider = payload.diceFaces.find((face) => face.sides === 4)
  assert(rider?.value === 3, 'd4 face value')
  assert(rider?.label === 'Интуиция лукавого', `label ${rider?.label}`)
}

{
  const bonuses = vedalkenRollBonuses({
    skills: ['arcana'],
    tools: ['Инструменты кузнеца'],
  })
  const arcana = raceBonusDiceForCheck({
    rollBonuses: bonuses,
    skillKey: 'arcana',
    rulesEdition: '2014',
  })
  assert(arcana.length === 1 && arcana[0]?.dice === '1d4', 'vedalken arcana d4')
  const history = raceBonusDiceForCheck({
    rollBonuses: bonuses,
    skillKey: 'history',
    rulesEdition: '2014',
  })
  assert(history.length === 0, 'vedalken unchosen skill has no d4')
  const smith = raceBonusDiceForCheck({
    rollBonuses: bonuses,
    toolName: 'Инструменты кузнеца',
    rulesEdition: '2014',
  })
  assert(smith.length === 1 && smith[0]?.dice === '1d4', 'vedalken chosen tool d4')
  const luteBonus = vedalkenRollBonuses({
    skills: ['performance'],
    tools: ['Музыкальный инструмент'],
  })
  const lute = raceBonusDiceForCheck({
    rollBonuses: luteBonus,
    toolName: 'Лютня',
    rulesEdition: '2014',
  })
  assert(lute.length === 1, 'musical instrument choice matches lute')
  const blocked = raceBonusDiceForCheck({
    rollBonuses: raceRollBonusesForProficiency({
      rollBonuses: bonuses,
      skillKey: 'arcana',
      skillProficient: false,
    }),
    skillKey: 'arcana',
    rulesEdition: '2014',
  })
  assert(blocked.length === 0, 'vedalken d4 needs the chosen proficiency')
  const recovered = vedalkenChoicesForSheet({
    skills: {
      arcana: { is_proficient: true },
      history: { is_proficient: false },
    },
    tools: ['Инструменты кузнеца', 'Воровские инструменты'],
    skillFrom: ['arcana', 'history', 'investigation', 'medicine', 'performance', 'sleight_of_hand'],
    toolFrom: ['Инструменты кузнеца', 'Воровские инструменты'],
  })
  assert(recovered.skills.join(',') === 'arcana', 'old sheet recovers the one proficient vedalken skill')
  assert(recovered.tools.length === 0, 'two owned tools are not guessed')
  const kept = vedalkenChoicesForSheet({
    pickSkills: ['medicine'],
    pickTools: ['Набор целителя'],
    skills: { medicine: { is_proficient: false } },
    tools: [],
    skillFrom: ['arcana', 'history', 'investigation', 'medicine', 'performance', 'sleight_of_hand'],
    toolFrom: ['Набор целителя'],
  })
  assert(kept.skills.join(',') === 'medicine', 'stored choice stays even if later unchecked')
}

console.log('raceRollBonuses.selfcheck: ok')
