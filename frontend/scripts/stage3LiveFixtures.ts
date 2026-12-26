/**
 * Hydrated characters for Stage 3 live-route captures (API mock shape).
 */
import type { CharacterDetail } from '../src/shared/api/characters'
import { sampleQuackClassicCharacter } from '../src/features/classicSheet/sampleClassicCharacter'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** Full sheet JSON for Квакк — scores as `{ score }`, skills, spells, gear. */
export function stage3CaptureCharacter(edition: '2014' | '2024'): CharacterDetail {
  const base = clone(sampleQuackClassicCharacter)
  const id = edition === '2024' ? 'stage3-live-2024' : 'stage3-live-2014'
  const sheet = clone(base.sheet ?? {}) as Record<string, unknown>

  const identity = (sheet.identity as Record<string, unknown>) ?? {}
  identity.armor = { light: true, medium: true, heavy: false, shields: true }
  identity.weapons = { simple: true, martial: true }
  identity.tools = ['инструменты ремесленника', 'инструменты алхимика']
  identity.languages = ['общий', 'грунг', 'драконий']

  sheet.identity = identity
  sheet.proficiency = { bonus: edition === '2024' ? 6 : 6 }
  sheet.skills = {
    arcana: { is_proficient: true },
    history: { is_proficient: true },
    investigation: { is_proficient: true, is_expertise: true },
    perception: { is_proficient: true },
    medicine: { is_proficient: true },
    stealth: { is_proficient: true },
  }
  sheet.saves = {
    con: { is_proficient: true },
    int: { is_proficient: true },
  }
  sheet.inventory = {
    coins: { cp: 0, sp: 5, ep: 0, gp: 120, pp: 2 },
    items: [
      { id: 'inf-1', name: 'Инфузия — резонирующая руда', qty: 1 },
      { id: 'pot-1', name: 'Зелье лечения', qty: 2 },
      { id: 'tool-1', name: 'Алхимический набор', qty: 1 },
      { id: 'armor-1', name: 'Магический доспех', qty: 1 },
    ],
    notes: '',
  }
  sheet.weapons = {
    attacks: [
      {
        id: 'atk-unarmed',
        name: 'Безоружный удар',
        attack_bonus: '+5',
        damage: '1к4+1',
        damage_type: 'дробящий',
        action_cost: 'action',
      },
      {
        id: 'atk-staff',
        name: 'Боевой посох',
        attack_bonus: '+5',
        damage: '1к8+1',
        damage_type: 'дробящий',
        action_cost: 'action',
      },
    ],
  }
  sheet.features = [
    {
      id: 'f1',
      title: 'Восстановление магии',
      source: 'изобретатель',
      text: 'Восстановить ячейки заклинаний изорбретателя по отдыху.',
    },
    {
      id: 'f2',
      title: 'Договор исчадия',
      source: 'колдун',
      text: 'Мистический заряд и договор.',
    },
  ]
  sheet.text_blocks = [
    { id: 'tb1', title: 'Черты характера', body: 'Грунг-оптимист с кислотной шуткой.' },
  ]
  sheet.play = {
    exhaustion: 0,
    concentration: { spell_name: 'Огненный шар', remaining_rounds: 3 },
    resources: [{ id: 'infusion', label: 'Инфузии', current: 4, max: 4 }],
    effects: [],
  }
  sheet.sheetUi = {
    abilityOrder: ['int', 'cha', 'con', 'dex', 'wis', 'str'],
    collapsedAbilities: ['cha', 'wis'],
    deskMode: 'combat',
    deskSplit: true,
    combatConsumableFavoriteIds: [],
    forgeBlessingPinnedItemId: null,
    xpHistory: [],
    rollHistory: [],
    diceOnTablePref: false,
  }

  const combat = (sheet.combat as Record<string, unknown>) ?? {}
  combat.ac = edition === '2024' ? 18 : 17
  combat.initiative = 1
  combat.speed = 25
  combat.hp_temp = 0
  combat.hit_die = 'к8'
  if (edition === '2024') {
    combat.heroic_inspiration = true
  }
  sheet.combat = combat

  return {
    ...base,
    id,
    level: 20,
    hp_current: edition === '2024' ? 143 : 99,
    hp_max: edition === '2024' ? 143 : 99,
    rules_edition: edition,
    sheet_version: 3,
    can_edit: true,
    open_session_id: null,
    sheet,
  }
}