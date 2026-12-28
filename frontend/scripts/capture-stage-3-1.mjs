/**
 * Этап 3.1: скриншоты каркаса и шапки листа v2 на живом маршруте /characters/:id с подменённым API.
 * Запуск: npx tsx scripts/capture-stage-3-1.mjs <out-dir>
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { sampleClassic2014Character } from '../src/features/classicSheet/sampleClassicCharacter.ts'

const OUT = process.argv[2] || '/tmp/stage-3-1'
const BASE = process.env.VITE_DEV_URL || 'http://127.0.0.1:5173'
const ONLY = process.env.ONLY || ''

const THEMES = [
  { theme: 'light-designer3', tag: 'L3', bg: 'parchment' },
  { theme: 'leaf-classic', tag: 'I2', bg: 'ink' },
]
const HEIGHTS = { 1440: 900, 1024: 768, 768: 1024, 390: 844 }

const ONBOARDING_DONE = {
  version: 1,
  segment: 'skip',
  welcomeDone: true,
  createHintVersion: 1,
  sheetTourDone: true,
  lobbyTourDone: true,
  dismissedPanelHelp: [],
  seenSceneIntros: ['combat', 'explore', 'social', 'features', 'companions'],
  helpOpened: true,
  pendingReadyBridge: false,
  pendingSheetTour: false,
  pendingLobbyTour: false,
  lobbyTourSeenSteps: [],
  joinIntroDone: true,
  edition2024DiffDone: true,
}

function fixture(kind) {
  const base = structuredClone(sampleClassic2014Character)
  const sheet = base.sheet
  const edition = kind === '2014' ? '2014' : '2024'
  const classes =
    kind === 'multiclass'
      ? [
          { id: 'c1', name: 'Жрец', level: 5, subclass_name: 'Домен жизни' },
          { id: 'c2', name: 'Воин', level: 3, subclass_name: 'Мастер боевых искусств' },
          { id: 'c3', name: 'Паладин', level: 3, subclass_name: 'Клятва преданности' },
        ]
      : [{ id: 'c1', name: 'Жрец', level: 5, subclass_name: 'Домен жизни' }]
  const level = classes.reduce((sum, row) => sum + row.level, 0)
  const hp = kind === 'multiclass' ? 88 : 38
  sheet.identity = {
    ...sheet.identity,
    alignment: 'Законно-добрый',
    experience: kind === 'multiclass' ? 90000 : 6500,
    armor: { light: true, medium: true, heavy: true, shields: true },
    weapons: { simple: true, martial: true },
  }
  sheet.classes = classes
  sheet.abilities = {
    str: { score: 16 },
    dex: { score: 12 },
    con: { score: 14 },
    int: { score: 10 },
    wis: { score: 16 },
    cha: { score: 12 },
  }
  sheet.proficiency = { bonus: kind === 'multiclass' ? 4 : 3 }
  sheet.combat = {
    ...sheet.combat,
    ac: 19,
    initiative: 1,
    speed: 25,
    inspiration: false,
    hit_die: 'к8',
    is_dying: kind === 'dying',
    death_successes: kind === 'dying' ? 1 : 0,
    death_fails: kind === 'dying' ? 1 : 0,
  }
  sheet.inventory = {
    coins: { cp: 0, sp: 0, ep: 0, gp: 12, pp: 0 },
    items: [
      { id: 'ar', name: 'Кольчуга', qty: 1, armor_kind: 'heavy', base_ac: 16, wear_slot: 'armor', equipped: true },
      { id: 'sh', name: 'Щит', qty: 1, armor_kind: 'shield', base_ac: 2, wear_slot: 'shield', equipped: true },
      { id: 'pot', name: 'Зелье лечения', qty: 2 },
    ],
    notes: '',
  }
  sheet.weapons = [
    { id: 'a1', name: 'Боевой молот', attack_bonus: '+6', damage: '1к8+3', damage_type: 'дробящий' },
    { id: 'a2', name: 'Копьё', attack_bonus: '+6', damage: '1к6+3', damage_type: 'колющий' },
  ]
  sheet.spells = {
    casting_ability: 'wis',
    max_prepared: 8,
    slots: { 1: { max: 4, used: 0 }, 2: { max: 3, used: 0 }, 3: { max: 2, used: 0 } },
    known: [
      { id: 's1', name: 'Священное пламя', level: 0, prepared: true, class_slug: 'cleric', damage: '2к8 излучение' },
      { id: 's2', name: 'Благословение', level: 1, prepared: true, class_slug: 'cleric' },
      { id: 's3', name: 'Лечение ран', level: 1, prepared: true, class_slug: 'cleric' },
    ],
  }
  sheet.ui = { desk_mode: 'combat', desk_split: true, roll_history: [] }
  return {
    ...base,
    id: '3a1f0c2e-5b7d-4e8a-9c10-2f3e4d5a6b7c',
    name: 'Каэдрин Солнечный Щит',
    race_name: 'Горный дварф',
    class_name: classes.map((row) => row.name).join(' / '),
    level,
    hp_current: kind === 'dying' ? 0 : hp,
    hp_max: hp,
    rules_edition: edition,
    sheet_version: 3,
    can_edit: true,
    open_session_id: null,
    sheet,
  }
}

async function open(browser, { kind, width, theme, bg, expanded }) {
  const page = await browser.newPage({ viewport: { width, height: HEIGHTS[width] } })
  const errors = []
  page.on('pageerror', (err) => errors.push(String(err)))
  const char = fixture(kind)
  const appearance = {
    theme,
    bgLight: 'parchment',
    bgDark: 'ink',
    accent: 'foliage',
    font: 'antiqua',
    abilityColors: 'identity',
    bg,
  }
  const json = (route, body) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route(
    (url) => /^\/(health|auth|characters|catalog|lobbies|sessions|channels|letters|notes|journal|settings)(\/|$)/.test(url.pathname),
    (route) => {
      const req = route.request()
      if (req.resourceType() === 'document') return route.continue()
      const path = new URL(req.url()).pathname
      if (path === '/health') return json(route, { status: 'ok' })
      if (path === '/auth/refresh') return json(route, { access_token: 't', refresh_token: 'r' })
      if (path === '/auth/me') {
        return json(route, {
          id: 'user-stage3',
          email: 'stage3@example.com',
          display_name: 'Игорь Погуляев',
          theme_id: 'wis',
          ability_colors: appearance.abilityColors,
          appearance_theme: theme,
          appearance_bg_light: 'parchment',
          appearance_bg_dark: 'ink',
          appearance_font: 'antiqua',
        })
      }
      if (path === `/characters/${char.id}`) {
        return json(route, req.method() === 'GET' ? char : { ...char, sheet_version: char.sheet_version + 1 })
      }
      if (path === '/characters') return json(route, [char])
      return json(route, [])
    },
  )
  await page.addInitScript(
    ([onboarding, look, collapsed]) => {
      localStorage.setItem('dvarf.v2', '1')
      localStorage.setItem('dvarf.access_token', 't')
      localStorage.setItem('dvarf.refresh_token', 'r')
      localStorage.setItem('creed20.onboarding.v1', onboarding)
      localStorage.setItem('creed20.onboarding.v1:user-stage3', onboarding)
      localStorage.setItem('dvarf.v2Appearance.v1', look)
      localStorage.setItem('dvarf.v2AppearanceSurvey.v1', 'done')
      localStorage.setItem('dvarf.v2ShellTour.v1', '1')
      localStorage.setItem('dvarf.mobileVitals.collapsed.v2', collapsed)
    },
    [JSON.stringify(ONBOARDING_DONE), JSON.stringify(appearance), expanded ? '0' : '1'],
  )
  await page.goto(`${BASE}/characters/${char.id}?v2=1`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  try {
    await page.waitForSelector('.v2-sheet-head, .v2-sheet-phead', { timeout: 60_000 })
  } catch (err) {
    console.error(errors, (await page.locator('body').innerText()).slice(0, 500))
    throw err
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
  return { page, errors }
}

const SHOTS = [
  ...[1440, 1024, 768, 390].map((width) => ({ name: `sheet-shell-${width}`, kind: '2024', width })),
  ...[1440, 390].map((width) => ({ name: `sheet-header-2014-${width}`, kind: '2014', width, expanded: true })),
  ...[1440, 768, 390].map((width) => ({
    name: `sheet-header-multiclass-${width}`,
    kind: 'multiclass',
    width,
    expanded: true,
  })),
  ...[1440, 390].map((width) => ({ name: `sheet-header-dying-${width}`, kind: 'dying', width, expanded: true })),
]

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
)
let failed = 0
for (const shot of SHOTS) {
  for (const { theme, tag, bg } of THEMES) {
    const name = `${shot.name}-${tag}`
    if (ONLY && !name.includes(ONLY)) continue
    const { page, errors } = await open(browser, { ...shot, theme, bg })
    await page.screenshot({ path: join(OUT, `${name}.png`) })
    if (errors.length) {
      failed += 1
      console.error(name, errors)
    }
    console.log('wrote', name)
    await page.close()
  }
}
await browser.close()
if (failed) process.exit(1)
