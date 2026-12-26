#!/usr/bin/env npx
/**
 * Stage 3 screenshots: live /characters/:id route with mocked API (viewport, not fullPage).
 * Run: npx tsx scripts/capture-stage-3-live.mjs
 */
import { mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { stage3CaptureCharacter } from './stage3LiveFixtures.ts'

const OUT =
  process.argv[2] ||
  '/cursor/stores/bc-5518b5bc-aeac-5297-b73f-246f7738ae4b/media/stage-3'
const BASE = process.env.VITE_DEV_URL || 'http://127.0.0.1:5173'
const API = process.env.VITE_API_URL || 'http://127.0.0.1:8000'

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

function appearancePayload(theme, bg) {
  return {
    theme,
    bgLight: 'parchment',
    bgDark: 'ink',
    accent: 'foliage',
    font: 'antiqua',
    abilityColors: 'identity',
    bg,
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

async function installMocks(page, edition, theme, bg) {
  const char = stage3CaptureCharacter(edition)
  const appearance = appearancePayload(theme, bg)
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
          ability_colors: appearance.abilityColors,
          appearance_theme: appearance.theme,
          appearance_bg_light: appearance.bgLight,
          appearance_bg_dark: appearance.bgDark,
          appearance_font: appearance.font,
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
  const appearance = appearancePayload(theme, bg)
  await page.addInitScript(
    ([onboarding, appearanceJson, dataTheme, dataBg]) => {
      localStorage.setItem('dvarf.v2', '1')
      localStorage.setItem('dvarf.access_token', 'stage3-test-token')
      localStorage.setItem('dvarf.refresh_token', 'stage3-test-refresh')
      localStorage.setItem('creed20.onboarding.v1', onboarding)
      localStorage.setItem('creed20.onboarding.v1:user-stage3', onboarding)
      localStorage.setItem('dvarf.v2Appearance.v1', appearanceJson)
      document.documentElement.setAttribute('data-v2', '')
      document.documentElement.setAttribute('data-theme', dataTheme)
      document.documentElement.setAttribute('data-bg', dataBg)
      document.documentElement.setAttribute('data-accent', 'foliage')
    },
    [JSON.stringify(ONBOARDING_DONE), JSON.stringify(appearance), theme, bg],
  )
}

async function dismissOverlays(page) {
  await page.getByRole('button', { name: /Пропустить подсказки/i }).click({ timeout: 2000 }).catch(() => {})
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(200)
}

async function setScene(page, labelPrefix) {
  const options = String(labelPrefix).split('|')
  for (const prefix of options) {
    const btn = page
      .locator('.v2-sheet-toolbar__scenes .ui-segmented__item')
      .filter({ hasText: new RegExp(`^${prefix}`) })
      .first()
    if (await btn.count()) {
      await btn.click({ timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(400)
      return
    }
  }
}

async function ensureSpellsVisible(page) {
  await setScene(page, 'Бой')
  const width = page.viewportSize()?.width ?? 1440
  const magia = page.locator('.v2-sheet-toolbar__tools button', { hasText: /^Магия$/ }).first()
  if (width >= 768 && (await magia.count())) {
    if ((await magia.getAttribute('aria-pressed')) !== 'true') {
      await magia.click({ timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(400)
    }
  }
  const tabSpells = page.locator('.v2-sheet-desk__stage .ui-segmented__item', { hasText: /^Заклинания$/ })
  if (await tabSpells.count()) {
    await tabSpells.click({ timeout: 8000 }).catch(() => {})
  }
  const spellLine = page.getByText(/Огненн|Мистическ|заряд|заклинани/i).first()
  await spellLine.waitFor({ state: 'visible', timeout: 12_000 }).catch(() => {})
  await spellLine.scrollIntoViewIfNeeded().catch(() => {})
  await page.waitForTimeout(400)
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
        const char = await installMocks(page, edition, theme, bg)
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
        await setScene(page, 'Исслед')
        await shot(page, `live-v2-${edition}-inventory-${label}-${tag}`)
        await setScene(page, 'Черты|Способн')
        await shot(page, `live-v2-${edition}-features-${label}-${tag}`)
        await ensureSpellsVisible(page)
        await shot(page, `live-v2-${edition}-spells-${label}-${tag}`)
        await setScene(page, 'Общение')
        await shot(page, `live-v2-${edition}-personality-${label}-${tag}`)
        await page.close()
      }
    }
    const modalPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const char = await installMocks(modalPage, edition, 'light-designer3', 'parchment')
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
    await installMocks(prodPage, edition, 'light-designer3', 'parchment')
    await prodPage.addInitScript(([onboarding]) => {
      localStorage.setItem('creed20.onboarding.v1', onboarding)
      localStorage.setItem('creed20.onboarding.v1:user-stage3', onboarding)
    }, [JSON.stringify(ONBOARDING_DONE)])
    await prodPage.goto(`${BASE}/characters/${stage3CaptureCharacter(edition).id}`, {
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