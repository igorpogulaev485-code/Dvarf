#!/usr/bin/env node
/**
 * Stage 3 screenshots: live /characters/:id route with mocked API (viewport, not fullPage).
 */
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const OUT =
  process.argv[2] ||
  '/cursor/stores/bc-5518b5bc-aeac-5297-b73f-246f7738ae4b/media/stage-3'
const BASE = process.env.VITE_DEV_URL || 'http://127.0.0.1:5173'
const API = process.env.VITE_API_URL || 'http://127.0.0.1:8000'

const __dir = dirname(fileURLToPath(import.meta.url))
const fixturePath = join(__dir, '../src/features/classicSheet/sampleClassicCharacter.ts')

const WIDTHS = [
  { w: 1440, label: '1440' },
  { w: 1024, label: '1024' },
  { w: 768, label: '768' },
  { w: 390, label: '390' },
]
const THEMES = [
  { theme: 'light-designer3', tag: 'l3', bg: 'parchment' },
  { theme: 'leaf-classic', tag: 'i2', bg: 'ink' },
]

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
}

function quackFixture(edition) {
  return {
    id: edition === '2024' ? 'stage3-live-2024' : 'stage3-live-2014',
    name: 'Квакк-Арканист',
    avatar_url: null,
    level: 12,
    class_name: 'Изобретатель / Колдун',
    race_name: 'Грунг',
    hp_current: 99,
    hp_max: 99,
    rules_edition: edition,
    sheet_version: 3,
    is_draft: false,
    can_edit: true,
    open_session_id: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    sheet: {
      identity: {
        background: 'Ремесленник',
        alignment: 'Хаотично-нейтральный',
        player_name: 'Игорь',
        subclass_name: 'Артиллерист / Исчадие',
        armor: { light: true, medium: true, heavy: false, shields: true },
        weapons: { simple: true, martial: false },
        tools: ['инструменты ремесленника'],
        languages: ['общий', 'грунг'],
      },
      proficiency: { bonus: 4 },
      abilities: { str: 8, dex: 12, con: 14, int: 20, wis: 10, cha: 19 },
      saves: { str: false, dex: false, con: true, int: true, wis: false, cha: false },
      skills: {},
      combat: { ac: 17, initiative: 1, speed: 25, hp_temp: 0, hit_die: 'к8' },
      sheetUi: {
        abilityOrder: ['str', 'dex', 'con', 'int', 'wis', 'cha'],
        collapsedAbilities: [],
        deskMode: 'combat',
        deskSplit: true,
        combatConsumableFavoriteIds: [],
        forgeBlessingPinnedItemId: null,
        xpHistory: [],
        rollHistory: [],
        diceOnTablePref: false,
      },
      play: {
        exhaustion: 0,
        concentration: null,
        resources: [],
        effects: [],
      },
      inventory: { items: [], coins: { cp: 0, sp: 5, ep: 0, gp: 120, pp: 0 } },
      weapons: { attacks: [] },
      spells: {
        casting_ability: 'int',
        known: [],
        slots: { '1': { max: 4, used: 1 } },
      },
      companions: [],
      text_blocks: [],
      features: [],
    },
  }
}

function isApiRequest(route) {
  const type = route.request().resourceType()
  if (type === 'document') return false
  const accept = (route.request().headers().accept || '').toLowerCase()
  if (accept.includes('text/html') && !accept.includes('application/json')) return false
  return true
}

function apiPathname(pathname) {
  return (
    pathname === '/health' ||
    pathname.startsWith('/auth/') ||
    pathname === '/characters' ||
    pathname.startsWith('/characters/') ||
    pathname === '/catalog' ||
    pathname.startsWith('/catalog/')
  )
}

async function installMocks(page, edition) {
  const char = quackFixture(edition)
  await page.route((url) => apiPathname(url.pathname), (route) => {
    if (!isApiRequest(route)) return route.continue()
    const path = new URL(route.request().url()).pathname
    if (path === '/health') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
    }
    if (path === '/auth/refresh') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'stage3-test-token',
          refresh_token: 'stage3-test-refresh',
        }),
      })
    }
    if (path === '/auth/me') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'user-stage3',
          email: 'stage3@example.com',
          display_name: 'Игорь',
          theme_id: 'wis',
          ability_colors: 'unique',
          appearance_theme: 'light-designer3',
          appearance_bg_light: 'parchment',
          appearance_bg_dark: 'ink',
          appearance_font: 'antikva',
        }),
      })
    }
    if (path === '/catalog' || path.startsWith('/catalog/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    }
    if (path === `/characters/${char.id}`) {
      if (route.request().method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(char),
        })
      }
      if (route.request().method() === 'PATCH') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ...char, sheet_version: char.sheet_version + 1 }),
        })
      }
    }
    if (path === '/characters' && route.request().method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: char.id,
            name: char.name,
            level: char.level,
            class_name: char.class_name,
            race_name: char.race_name,
            hp_current: char.hp_current,
            hp_max: char.hp_max,
            rules_edition: char.rules_edition,
          },
        ]),
      })
    }
    return route.continue()
  })
  return char
}

async function preparePage(page, theme, bg) {
  await page.addInitScript(
    ([t, b, onboarding]) => {
      localStorage.setItem('dvarf.v2', '1')
      localStorage.setItem('dvarf.access_token', 'stage3-test-token')
      localStorage.setItem('dvarf.refresh_token', 'stage3-test-refresh')
      localStorage.setItem('creed20.onboarding.v1', onboarding)
      localStorage.setItem('creed20.onboarding.v1:user-stage3', onboarding)
      document.documentElement.setAttribute('data-v2', '')
      document.documentElement.setAttribute('data-theme', t)
      document.documentElement.setAttribute('data-bg', b)
      document.documentElement.setAttribute('data-accent', 'foliage')
    },
    [theme, bg, JSON.stringify(ONBOARDING_DONE)],
  )
}

async function dismissOverlays(page) {
  await page.getByRole('button', { name: /Пропустить подсказки/i }).click({ timeout: 2000 }).catch(() => {})
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(200)
}

async function setScene(page, label) {
  const btn = page.locator(`.ui-segmented__item`, { hasText: label }).first()
  if (await btn.count()) await btn.click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(350)
}

async function shot(page, name) {
  const path = join(OUT, `${name}.png`)
  await page.screenshot({ path, fullPage: false })
  console.log('wrote', path)
}

async function main() {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  for (const edition of ['2014', '2024']) {
    for (const { theme, tag, bg } of THEMES) {
      for (const { w, label } of WIDTHS) {
        const page = await browser.newPage({ viewport: { width: w, height: w >= 768 ? 900 : 844 } })
        const char = await installMocks(page, edition)
        await preparePage(page, theme, bg)
        await page.goto(`${BASE}/characters/${char.id}?v2=1`, {
          waitUntil: 'domcontentloaded',
          timeout: 90_000,
        })
        try {
          await page.waitForSelector('[data-v2-sheet]', { state: 'visible', timeout: 60_000 })
        } catch (err) {
          const snippet = await page.locator('body').innerText().catch(() => '')
          console.error('sheet missing', { edition, theme, w, url: page.url(), snippet: snippet.slice(0, 400) })
          throw err
        }
        await dismissOverlays(page)
        await page.waitForTimeout(400)
        await shot(page, `live-v2-${edition}-combat-${label}-${tag}`)
        await setScene(page, 'Исследование')
        await shot(page, `live-v2-${edition}-inventory-${label}-${tag}`)
        await setScene(page, 'Способности')
        await shot(page, `live-v2-${edition}-features-${label}-${tag}`)
        const spellsBtn = page.getByRole('tab', { name: /Заклинания/i }).or(
          page.locator('.ui-segmented__item', { hasText: 'Бой' }),
        )
        await setScene(page, 'Бой')
        if (edition === '2014' || edition === '2024') {
          const magia = page.getByRole('button', { name: /^Магия$/ })
          if (await magia.count()) await magia.click().catch(() => {})
        }
        await shot(page, `live-v2-${edition}-spells-${label}-${tag}`)
        await setScene(page, 'Общение')
        await shot(page, `live-v2-${edition}-personality-${label}-${tag}`)
        await page.close()
      }
    }
    const modalPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const char = await installMocks(modalPage, edition)
    await preparePage(modalPage, 'light-designer3', 'parchment')
    await modalPage.goto(`${BASE}/characters/${char.id}?v2=1`, { waitUntil: 'domcontentloaded' })
    await modalPage.waitForSelector('[data-v2-sheet]', { timeout: 60_000 })
    await dismissOverlays(modalPage)
    const rest = modalPage.getByRole('button', { name: /^Отдых$/ }).first()
    if (await rest.count()) {
      await rest.click({ force: true })
      await modalPage.waitForTimeout(500)
      await shot(modalPage, `live-v2-${edition}-modal-rest-1440-l3`)
      await modalPage.keyboard.press('Escape')
      await modalPage.waitForTimeout(300)
    }
    const shellDice = modalPage.locator('.ui-tab-bar__dice, [data-testid="shell-dice-fab"]').first()
    await shellDice.click({ force: true, timeout: 8000 }).catch(() => {})
    await modalPage.waitForTimeout(500)
    await shot(modalPage, `live-v2-${edition}-modal-dice-1440-l3`)
    await modalPage.keyboard.press('Escape').catch(() => {})
    const identity = modalPage.locator('.play-desk-header__identity, [data-testid="sheet-identity"]').first()
    if (await identity.count()) {
      await identity.click({ force: true }).catch(() => {})
      await modalPage.waitForTimeout(500)
      await shot(modalPage, `live-v2-${edition}-modal-identity-1440-l3`)
    }
    await modalPage.close()

    const prodPage = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await prodPage.addInitScript(() => {
      localStorage.setItem('dvarf.access_token', 'stage3-test-token')
      localStorage.removeItem('dvarf.v2')
      document.documentElement.removeAttribute('data-v2')
    })
    await installMocks(prodPage, edition)
    await prodPage.addInitScript(([onboarding]) => {
      localStorage.setItem('creed20.onboarding.v1', onboarding)
      localStorage.setItem('creed20.onboarding.v1:user-stage3', onboarding)
    }, [JSON.stringify(ONBOARDING_DONE)])
    await prodPage.goto(`${BASE}/characters/${quackFixture(edition).id}`, {
      waitUntil: 'domcontentloaded',
    })
    await prodPage.waitForSelector('.play-desk, .sheet-play-stack', { timeout: 45_000 })
    await shot(prodPage, `live-prod-${edition}-390-wave-a`)
    await prodPage.close()
  }
  await browser.close()
  console.log('done', OUT)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})