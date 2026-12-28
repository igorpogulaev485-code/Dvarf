#!/usr/bin/env npx
/**
 * Stage 4 screenshots: live /characters/create (viewport, no scroll fudge).
 * Run: npx tsx scripts/capture-stage-4-live.mjs
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import {
  catalog2014,
  catalog2024,
  filterCatalog,
  languages2024,
} from './stage4CatalogFixtures.ts'

const OUT =
  process.argv[2] ||
  '/cursor/stores/bc-5518b5bc-aeac-5297-b73f-246f7738ae4b/media/stage-4'
const BASE = process.env.VITE_DEV_URL || 'http://127.0.0.1:5173'

const WIDTHS = [
  { w: 1440, h: 900, label: '1440' },
  { w: 1024, h: 900, label: '1024' },
  { w: 768, h: 1024, label: '768' },
  { w: 390, h: 844, label: '390' },
].filter((row) => !process.env.CAPTURE_ONLY || process.env.CAPTURE_ONLY.split(',').includes(row.label))
const THEMES = [
  { theme: 'light-designer3', tag: 'l3', bg: 'parchment' },
  { theme: 'leaf-classic', tag: 'i2', bg: 'ink' },
].filter((row) => !process.env.CAPTURE_THEME || process.env.CAPTURE_THEME.split(',').includes(row.tag))

const ONBOARDING_DONE = {
  version: 1,
  segment: 'skip',
  welcomeDone: true,
  createHintVersion: 0,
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

const ONBOARDING_BRIDGE = {
  ...ONBOARDING_DONE,
  segment: 'product_new',
  createHintVersion: 1,
  sheetTourDone: false,
}

const ABILITY_KEYS = ['str', 'dex', 'con', 'int', 'wis', 'cha']

function abilityBlocks(scores) {
  return Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, { score: Number(scores[key] ?? 10) }]),
  )
}

function sheetFrom2024Payload(body = {}) {
  const base = body.base_abilities && typeof body.base_abilities === 'object' ? body.base_abilities : {}
  const asi = body.background_asi && typeof body.background_asi === 'object' ? body.background_asi : {}
  const scores = Object.fromEntries(
    ABILITY_KEYS.map((key) => [key, Number(base[key] ?? 10) + Number(asi[key] ?? 0)]),
  )
  const skills = {}
  for (const id of body.class_skill_ids || []) {
    if (typeof id === 'string' && id) skills[id] = { is_proficient: true }
  }
  return {
    rules_edition: '2024',
    identity: {
      background: 'Солдат',
      species: 'Человек',
    },
    abilities: abilityBlocks(scores),
    skills,
    saves: {
      str: { is_proficient: true },
      con: { is_proficient: true },
    },
    combat: { hit_die: 'к10', ac: 16 },
    proficiency: { bonus: 2 },
  }
}

function characterDetail(edition, body = {}, previous = null) {
  const sameEdition = previous?.rules_edition === edition
  const sheet =
    body.sheet && typeof body.sheet === 'object'
      ? body.sheet
      : edition === '2024' && body.base_abilities
        ? sheetFrom2024Payload(body)
        : sameEdition && previous?.sheet && typeof previous.sheet === 'object'
          ? previous.sheet
          : { rules_edition: edition }
  return {
    id: 'char-stage4',
    name: body.name || (sameEdition ? previous?.name : null) || 'Криган',
    avatar_url: null,
    level: body.level || (sameEdition ? previous?.level : null) || 1,
    class_name: body.class_name || (sameEdition ? previous?.class_name : null) || 'Воин',
    race_name:
      body.race_name ||
      (sameEdition ? previous?.race_name : null) ||
      (edition === '2024' ? 'Человек' : 'Дварф'),
    hp_current: body.hp_current ?? (sameEdition ? previous?.hp_current : null) ?? 12,
    hp_max: body.hp_max ?? (sameEdition ? previous?.hp_max : null) ?? 12,
    rules_edition: edition,
    sheet_version:
      (body.sheet_version || (sameEdition ? previous?.sheet_version : null) || 1) + (body.sheet ? 1 : 0),
    is_draft: Boolean(body.is_draft ?? (sameEdition ? previous?.is_draft : false)),
    created_at: '2026-12-27T00:00:00Z',
    updated_at: '2026-12-27T00:00:00Z',
    sheet,
    can_edit: true,
  }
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

async function installMocks(page, theme, bg) {
  const rows2014 = catalog2014()
  const rows2024 = catalog2024()
  let lastEdition = '2014'
  let lastCharacter = null
  await page.route((url) => apiPathname(url.pathname), (route) => {
    if (!isApiRequest(route)) return route.continue()
    const url = new URL(route.request().url())
    const path = url.pathname
    if (path === '/health') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":"ok"}' })
    }
    if (path === '/auth/refresh') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'stage4-test-token',
          refresh_token: 'stage4-test-refresh',
        }),
      })
    }
    if (path === '/auth/me') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'user-stage4',
          email: 'stage4@example.com',
          display_name: 'Игорь',
          theme_id: 'wis',
          ability_colors: 'identity',
          appearance_theme: theme,
          appearance_bg_light: 'parchment',
          appearance_bg_dark: bg === 'ink' ? 'ink' : 'ink',
          appearance_font: 'antiqua',
        }),
      })
    }
    if (path === '/characters/create-2024/languages') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(languages2024()),
      })
    }
    if (path === '/catalog' || path.startsWith('/catalog/')) {
      const kind = url.searchParams.get('kind')
      const edition = url.searchParams.get('edition')
      const pool = edition === '2024' ? rows2024 : rows2014
      const body = filterCatalog(pool, kind, edition, url.searchParams.get('parent_id'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })
    }
    if (path === '/characters' && route.request().method() === 'GET') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
    }
    if (path === '/characters/create-2024/validate') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          name: 'Криган',
          level: 1,
          class_name: 'Воин',
          race_name: 'Человек',
          hp_max: 12,
          sheet: sheetFrom2024Payload({
            base_abilities: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
            background_asi: { str: 1, dex: 2 },
            class_skill_ids: ['athletics', 'intimidation'],
          }),
          warnings: [],
        }),
      })
    }
    if (
      (path === '/characters' && route.request().method() === 'POST') ||
      path === '/characters/create-2024' ||
      /^\/characters\/[^/]+$/.test(path)
    ) {
      if (path.includes('2024')) lastEdition = '2024'
      else if (path === '/characters' && route.request().method() === 'POST') lastEdition = '2014'
      const edition = lastEdition
      const method = route.request().method()
      if (method === 'GET' && lastCharacter) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(lastCharacter),
        })
      }
      let body = {}
      try {
        body = route.request().postDataJSON() || {}
      } catch {
        body = {}
      }
      lastCharacter = characterDetail(edition, body, lastCharacter)
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(lastCharacter),
      })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  })
}

async function preparePage(page, theme, bg, onboardingState = ONBOARDING_DONE) {
  const appearance = appearancePayload(theme, bg)
  await page.addInitScript(
    ([onboarding, appearanceJson, dataTheme, dataBg]) => {
      localStorage.setItem('dvarf.v2', '1')
      localStorage.setItem('dvarf.access_token', 'stage4-test-token')
      localStorage.setItem('dvarf.refresh_token', 'stage4-test-refresh')
      localStorage.setItem('creed20.onboarding.v1', onboarding)
      localStorage.setItem('creed20.onboarding.v1:user-stage4', onboarding)
      localStorage.setItem('dvarf.v2Appearance.v1', appearanceJson)
      localStorage.setItem('dvarf.v2ShellTour.v1', '1')
      localStorage.setItem('dvarf.v2AppearanceSurvey.v1', 'done')
      localStorage.removeItem('dvarf.createPipeline.v2')
      document.documentElement.setAttribute('data-v2', '')
      document.documentElement.setAttribute('data-theme', dataTheme)
      document.documentElement.setAttribute('data-bg', dataBg)
      document.documentElement.setAttribute('data-accent', 'foliage')
    },
    [JSON.stringify(onboardingState), JSON.stringify(appearance), theme, bg],
  )
}

async function dismissOverlays(page) {
  await page.getByRole('button', { name: /Пропустить подсказки/i }).click({ timeout: 800 }).catch(() => {})
  await page.getByRole('button', { name: /^Пропустить$/i }).click({ timeout: 800 }).catch(() => {})
  await page.getByRole('button', { name: /Понятно|Закрыть|Готово|Дальше/i }).first().click({ timeout: 600 }).catch(() => {})
  await page.keyboard.press('Escape').catch(() => {})
}

async function dismissToast(page) {
  const toast = page.locator('.ui-toast').first()
  if (await toast.count()) {
    await toast.click({ timeout: 400 }).catch(() => {})
    await toast.waitFor({ state: 'hidden', timeout: 1200 }).catch(() => {})
  }
}

async function shot(page, name) {
  await page.evaluate(() => {
    for (const selector of ['.v2-create__catalog', '.v2-create__stage', '.v2-create__stage-scroll', '.v2-create__body']) {
      const el = document.querySelector(selector)
      if (el instanceof HTMLElement) el.scrollTop = 0
    }
  })
  await page.waitForTimeout(280)
  await page.screenshot({ path: join(OUT, name), fullPage: false })
  console.log(`shot ${name}`)
}

async function waitCreate(page) {
  await page.locator('.create-pipeline, .page--create-pipeline').first().waitFor({ timeout: 20000 })
  await page.waitForTimeout(350)
}

async function openCreate(page, edition) {
  const url =
    edition === '2024'
      ? `${BASE}/characters/create?v2=1&edition=2024&fresh=${Date.now()}`
      : `${BASE}/characters/create?v2=1&fresh=${Date.now()}`
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    localStorage.removeItem('dvarf.createPipeline.v2')
    localStorage.removeItem('dvarf.createPipeline.v1')
  }).catch(() => {})
  await dismissOverlays(page)
  await waitCreate(page)
}

async function closeDialogs(page) {
  const cancel = page.locator('[role=dialog] button').filter({ hasText: /^Отмена$/ }).first()
  if (await cancel.count()) await cancel.click({ timeout: 1500 }).catch(() => {})
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(150)
}

async function clickCard(page, title) {
  await closeDialogs(page)
  const card = page.locator('.create-pipeline__card').filter({ hasText: title }).first()
  if (await card.count()) {
    await card.click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(250)
  }
}

async function clickEnabled(page, name) {
  await dismissToast(page)
  const pattern = name instanceof RegExp ? name : new RegExp(name)
  const btn = page.locator('button').filter({ hasText: pattern }).first()
  if ((await btn.count()) && (await btn.isEnabled().catch(() => false))) {
    await btn.click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(250)
    return true
  }
  return false
}

async function fillIfPresent(page, label, value) {
  const field = page.getByLabel(label).first()
  if (await field.count()) {
    await field.fill(value).catch(() => {})
  }
}

async function pickVisibleChips(page, limit = 4) {
  const selector =
    '.create-pipeline__detail .ui-chip, .create-pipeline__detail .ui-toggle-chip, .create-pipeline__detail .sheet-chip, .v2-create__stage .ui-chip, .v2-create__stage .ui-toggle-chip, .v2-create__stage .sheet-chip, .create-2024__setup .ui-chip, .create-2024__setup button'
  let picked = 0
  for (let i = 0; i < 24 && picked < limit; i += 1) {
    const chips = page.locator(selector)
    const n = await chips.count()
    if (i >= n) break
    const chip = chips.nth(i)
    const text = ((await chip.innerText({ timeout: 400 }).catch(() => '')) || '').trim()
    if (/золото|без снаряжения|куплю снаряжение/i.test(text)) continue
    const pressed = await chip.getAttribute('aria-pressed', { timeout: 400 }).catch(() => null)
    const cls = (await chip.getAttribute('class', { timeout: 400 }).catch(() => '')) || ''
    if (pressed === 'true' || cls.includes('is-on') || cls.includes('is-active') || cls.includes('is-disabled')) {
      continue
    }
    if (!(await chip.isEnabled({ timeout: 400 }).catch(() => false))) continue
    await chip.click({ timeout: 800 }).catch(() => {})
    picked += 1
    await page.waitForTimeout(80)
  }
}

async function pickMasteries(page, need) {
  const chips = page.locator('[data-testid^="p24-m03-pick-mastery-"]')
  const n = await chips.count()
  let picked = 0
  for (let i = 0; i < n && picked < need; i += 1) {
    const chip = chips.nth(i)
    const checked = await chip.getAttribute('aria-checked').catch(() => null)
    const cls = (await chip.getAttribute('class').catch(() => '')) || ''
    if (checked === 'true' || cls.includes('is-on')) {
      picked += 1
      continue
    }
    await chip.click({ timeout: 1500 }).catch(() => {})
    picked += 1
    await page.waitForTimeout(80)
  }
}

async function clickChip(page, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const chip = page.locator('button').filter({ hasText: new RegExp(`^${escaped}$`) }).first()
  if (!(await chip.count())) return false
  const pressed = await chip.getAttribute('aria-pressed', { timeout: 400 }).catch(() => null)
  const checked = await chip.getAttribute('aria-checked', { timeout: 400 }).catch(() => null)
  const cls = (await chip.getAttribute('class', { timeout: 400 }).catch(() => '')) || ''
  if (pressed === 'true' || checked === 'true' || cls.includes('is-on') || cls.includes('is-active') || cls.includes('checked')) {
    return true
  }
  await chip.click({ timeout: 2500 }).catch(() => {})
  await page.waitForTimeout(120)
  return true
}

async function complete2014Race(page) {
  await clickCard(page, 'Человек')
  const dialogOpen = await page.locator('[role=dialog]').count()
  const inlineRace = await page.getByText(/настройка расы|Пол|Имя/i).count()
  if (!dialogOpen && !inlineRace) await clickEnabled(page, /Настроить расу|Выбрать и настроить/)
  await page.getByText(/настройка расы/i).first().waitFor({ timeout: 5000 }).catch(() => {})
  await clickChip(page, 'Мужской')
  const nameBox = page.getByPlaceholder(/Новый персонаж|Имя героя|Как зовут/i).first()
  if (await nameBox.count()) await nameBox.fill('Криган').catch(() => {})
  await clickChip(page, 'Без подрасы')
  await clickChip(page, 'Акван')
  await clickEnabled(page, /^Применить$/)
  await dismissToast(page)
}

async function clickSetupChip(page, label, last = false) {
  const dialogChip = page.locator('[role=dialog] button').filter({ hasText: new RegExp(`^${label}$`) })
  const dialogTarget = last ? dialogChip.last() : dialogChip.first()
  if (await dialogTarget.count()) {
    await dialogTarget.scrollIntoViewIfNeeded().catch(() => {})
    await dialogTarget.click({ timeout: 2500 }).catch(() => {})
    return
  }
  const inlineChip = page.locator('.create-pipeline__detail button, .v2-create__stage button, .create-pipeline button').filter({ hasText: new RegExp(`^${label}$`) })
  const inlineTarget = last ? inlineChip.last() : inlineChip.first()
  if (await inlineTarget.count()) {
    await inlineTarget.scrollIntoViewIfNeeded().catch(() => {})
    await inlineTarget.click({ timeout: 2500 }).catch(() => {})
  }
}

async function clickApply(page) {
  const dialogApply = page.locator('[role=dialog] button').filter({ hasText: /^Применить$/ }).first()
  if ((await dialogApply.count()) && (await dialogApply.isEnabled().catch(() => false))) {
    await dialogApply.click().catch(() => {})
    return true
  }
  const inlineApply = page.locator('.create-pipeline__detail button, .v2-create__stage button').filter({ hasText: /^Применить$/ }).first()
  if ((await inlineApply.count()) && (await inlineApply.isEnabled().catch(() => false))) {
    await inlineApply.click().catch(() => {})
    return true
  }
  return false
}

async function complete2014Background(page) {
  const soldier = page.locator('.create-pipeline__card').filter({ hasText: 'Солдат' }).first()
  if (await soldier.count()) await soldier.click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(250)
  const opener = page.locator('button').filter({ hasText: /Настроить предысторию|Выбрать и настроить/ }).first()
  if (await opener.count()) await opener.click({ timeout: 4000 }).catch(() => {})
  await page.waitForTimeout(200)
  await clickSetupChip(page, 'Пехотинец')
  await clickSetupChip(page, 'Кости')
  await page.locator('button').filter({ hasText: /Снаряжение предыстории/ }).first().click({ timeout: 2500 }).catch(() => {})
  const applied = await clickApply(page)
  if (!applied) {
    await page.locator('[role=dialog] button').filter({ hasText: /^Отмена$/ }).click({ timeout: 1500 }).catch(() => {})
  }
  await dismissToast(page)
}

async function complete2014Class(page, className = 'Воин') {
  const ready = page.locator('button').filter({ hasText: /Далее · Характеристики/ }).first()
  if ((await ready.count()) && (await ready.isEnabled().catch(() => false))) return
  const classCard = page.locator('.create-pipeline__card').filter({ hasText: className }).first()
  if (await classCard.count()) await clickCard(page, className)
  if (!(await page.locator('[role=dialog]').count())) {
    const opener = page.locator('button').filter({ hasText: /Настроить класс|Выбрать и настроить/ }).first()
    if ((await opener.count()) && (await opener.isVisible().catch(() => false))) {
      await opener.click({ timeout: 4000 }).catch(() => {})
    }
  }
  await page.waitForTimeout(250)
  if (className === 'Воин') {
    for (const label of ['Акробатика', 'Внимательность', 'Кольчуга', 'Воинское оружие и щит', 'Лёгкий арбалет и 20 болтов', 'Набор исследователя']) {
      await clickSetupChip(page, label)
    }
    const weapon = page.locator('.create-pipeline__detail button, .v2-create__stage button, [role=dialog] button').filter({ hasText: /^(Секира|Длинный меч|Боевой топор|Рапира|Короткий меч)$/ }).first()
    if (await weapon.count()) await weapon.click({ timeout: 2000 }).catch(() => {})
  } else if (className === 'Волшебник') {
    for (const label of [
      'Анализ',
      'История',
      'Боевой посох',
      'Мешочек с компонентами',
      'Набор учёного',
      'Книга заклинаний',
    ]) {
      await clickSetupChip(page, label)
    }
  } else if (className === 'Друид') {
    for (const label of [
      'Магия',
      'Восприятие',
      'Деревянный щит',
      'Ятаган',
      'Кожаный доспех, набор путешественника и фокусировка друидов',
    ]) {
      await clickSetupChip(page, label)
    }
    await pickVisibleChips(page, 6)
  } else if (className === 'Колдун') {
    for (const label of [
      'Анализ',
      'История',
      'Лёгкий арбалет и 20 болтов',
      'Любое простое оружие',
      'Кинжал',
      'Мешочек с компонентами',
      'Набор исследователя подземелий',
    ]) {
      await clickSetupChip(page, label)
    }
    await clickSetupChip(page, 'Любое простое оружие', true)
    await clickSetupChip(page, 'Боевой посох', true)
  } else {
    await pickVisibleChips(page, 8)
  }
  await clickApply(page)
  if (!((await ready.count()) && (await ready.isEnabled().catch(() => false)))) {
    await pickVisibleChips(page, 6)
    await clickApply(page)
  }
  await dismissToast(page)
}

async function captureSummary(page, edition, view, theme) {
  if (view.w > 768) return
  const btn = page.locator('.v2-create__summary-btn').first()
  if (!(await btn.count()) || !(await btn.isVisible().catch(() => false))) {
    console.log(`skip ${edition} summary ${view.label} ${theme.tag}: Сводка hidden`)
    return
  }
  await btn.click({ timeout: 2500 }).catch(() => {})
  const sheet = page.getByText('Сводка выбора').first()
  try {
    await sheet.waitFor({ timeout: 4000 })
  } catch {
    console.log(`skip ${edition} summary ${view.label} ${theme.tag}: sheet missing`)
    return
  }
  await page.waitForTimeout(200)
  await page.screenshot({
    path: join(OUT, `live-v2-${edition}-summary-${view.label}-${theme.tag}.png`),
    fullPage: false,
  })
  console.log(`shot live-v2-${edition}-summary-${view.label}-${theme.tag}.png`)
  await page.keyboard.press('Escape').catch(() => {})
  const close = page.locator('[role=dialog] button').filter({ hasText: /^Закрыть$/ }).first()
  if (await close.count()) await close.click({ timeout: 1500 }).catch(() => {})
  await page.waitForTimeout(150)
}

async function capture43Frames(page, view, theme) {
  await openCreate(page, '2014')
  await complete2014Race(page)
  await advance2014(page, 'Характеристики')
  await page.locator('.create-pipeline__method-card').filter({ hasText: /Массив/ }).first().click({ timeout: 2500 }).catch(() => {})
  await dismissToast(page)
  const onAbilities = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  if (onAbilities.includes('Характеристики')) {
    await shot(page, `live-v2-2014-abilities-${view.label}-${theme.tag}.png`)
    await captureSummary(page, '2014', view, theme)
  } else {
    console.log(`skip 2014 abilities ${view.label} ${theme.tag}: ${JSON.stringify(onAbilities)}`)
  }
  await advance2014(page, 'Прокачка')
  const onLeveling = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  if (onLeveling.includes('Прокачка')) {
    await shot(page, `live-v2-2014-leveling-${view.label}-${theme.tag}.png`)
    await captureFinish(page, '2014', view, theme)
  } else {
    console.log(`skip 2014 leveling ${view.label} ${theme.tag}: ${JSON.stringify(onLeveling)}`)
  }

  await openCreate(page, '2014')
  await complete2014Race(page)
  await advance2014(page, 'Прокачка', 'Волшебник')
  const onWizardLevel = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  if (onWizardLevel.includes('Прокачка')) {
    const spellBtn = page.locator('button').filter({ hasText: /Выбрать заклинания|Выбрать…|Гримуар/ }).first()
    if (await spellBtn.count()) await spellBtn.click({ timeout: 2500 }).catch(() => {})
    await page.waitForTimeout(300)
    await dismissToast(page)
    await shot(page, `live-v2-2014-spells-${view.label}-${theme.tag}.png`)
    await page.keyboard.press('Escape').catch(() => {})
  } else {
    console.log(`skip 2014 spells ${view.label} ${theme.tag}: ${JSON.stringify(onWizardLevel)}`)
  }

  await openCreate(page, '2024')
  await complete2024Species(page)
  await clickChip(page, 'Атлетика')
  await advance2024To(page, 'Характеристики')
  await page.locator('.create-pipeline__method-card').filter({ hasText: /Покупка очков/ }).first().click({ timeout: 2500 }).catch(() => {})
  await page.waitForTimeout(200)
  await dismissToast(page)
  const onAbilities2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  if (onAbilities2024.includes('Характеристики')) {
    await shot(page, `live-v2-2024-abilities-${view.label}-${theme.tag}.png`)
    await captureSummary(page, '2024', view, theme)
  } else {
    console.log(`skip 2024 abilities ${view.label} ${theme.tag}: ${JSON.stringify(onAbilities2024)}`)
  }
  await advance2024To(page, 'Прокачка')
  const onLeveling2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  if (onLeveling2024.includes('Прокачка')) {
    await shot(page, `live-v2-2024-leveling-${view.label}-${theme.tag}.png`)
    await captureFinish(page, '2024', view, theme)
  } else {
    console.log(`skip 2024 leveling ${view.label} ${theme.tag}: ${JSON.stringify(onLeveling2024)}`)
  }

  await openCreate(page, '2024')
  await complete2024Species(page)
  await clickChip(page, 'Атлетика')
  await advance2024To(page, 'Прокачка', 'Волшебник')
  const onWizard2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  const wizardClass = await page.getByText(/Волшебник|Wizard/).count()
  if (onWizard2024.includes('Прокачка') && wizardClass) {
    await dismissToast(page)
    await page.locator('[data-testid="p24-m03-step-spells"] .create-pipeline__card').first().waitFor({ timeout: 5000 }).catch(() => {})
    const bookTab = page.locator('[data-testid="p24-m03-spell-tab-book"]').first()
    if (await bookTab.count()) await bookTab.click({ timeout: 2500 }).catch(() => {})
    await page.waitForTimeout(200)
    await shot(page, `live-v2-2024-spells-${view.label}-${theme.tag}.png`)
  } else {
    console.log(`skip 2024 spells ${view.label} ${theme.tag}: ${JSON.stringify(onWizard2024)} wizard=${wizardClass}`)
  }
}

async function captureFinish(page, edition, view, theme) {
  const ready = page.locator('.create-pipeline__footer-right button, .v2-create__footer-right button, [data-testid="p24-m03-finish"]').filter({ hasText: /^Готово$/ }).last()
  if (!(await ready.count()) || !(await ready.isEnabled().catch(() => false))) {
    console.log(`skip ${edition} finish ${view.label} ${theme.tag}: Готово unavailable`)
    return
  }
  await ready.click({ timeout: 4000 })
  const bridge = page.getByText('Персонаж готов').first()
  try {
    await bridge.waitFor({ timeout: 10000 })
  } catch {
    console.log(`skip ${edition} finish ${view.label} ${theme.tag}: bridge missing`)
    return
  }
  await shot(page, `live-v2-${edition}-finish-${view.label}-${theme.tag}.png`)
}

async function advance2014(page, heading, className = 'Воин') {
  for (let i = 0; i < 8; i += 1) {
    const stepText = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
    console.log(`2014 walk ${i} ${JSON.stringify(stepText)} -> ${heading}`)
    if (stepText.includes(heading)) return true
    if (stepText.includes('Раса')) {
      const next = page.locator('button').filter({ hasText: /Далее/ }).first()
      if (!(await next.isEnabled().catch(() => false))) await complete2014Race(page)
    }
    if (stepText.includes('Предыстория')) await complete2014Background(page)
    if (stepText.includes('Класс')) await complete2014Class(page, className)
    if (stepText.includes('Характеристики')) {
      await page.locator('.create-pipeline__method-card').filter({ hasText: /Массив/ }).first().click({ timeout: 2500 }).catch(() => {})
      await page.waitForTimeout(150)
    }
    const moved = await clickEnabled(page, /Далее/)
    if (!moved && stepText.includes(heading)) return true
    if (!moved) {
      await clickEnabled(page, /Настроить|Выбрать и настроить/)
      await clickChip(page, 'Мужской')
      await clickEnabled(page, /^Применить$/)
    }
  }
  const stepText = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  return stepText.includes(heading)
}

async function complete2024Species(page) {
  await clickCard(page, 'Человек')
  const setup = page.locator('button').filter({ hasText: /Настроить вид/ }).first()
  if (await setup.count()) await setup.click({ timeout: 2500 }).catch(() => {})
  const nameBox = page.getByPlaceholder(/Как зовут героя/i).first()
  if (await nameBox.count()) await nameBox.fill('Криган').catch(() => {})
  await clickChip(page, 'Мужской')
  await clickChip(page, 'Средний')
  await clickEnabled(page, /^Готово$/)
}

async function complete2024Class(page, className = 'Воин') {
  const classCard = page.locator('.create-pipeline__card').filter({ hasText: className }).first()
  if (await classCard.count()) await clickCard(page, className)
  await page.waitForTimeout(250)
  const setup = page.locator('button').filter({ hasText: /Настроить класс/ }).first()
  if ((await setup.count()) && (await setup.isVisible().catch(() => false))) {
    await setup.click({ timeout: 2500 }).catch(() => {})
  }
  if (className === 'Воин') {
    await clickChip(page, 'Атлетика')
    await clickChip(page, 'Запугивание')
    await pickMasteries(page, 3)
    await clickChip(page, 'Оборона')
    await clickChip(page, 'Вариант A')
    await clickChip(page, 'Вариант А')
  } else {
    await clickChip(page, 'Магия')
    await clickChip(page, 'История')
    await clickChip(page, 'Анализ')
    await pickVisibleChips(page, 8)
    await clickChip(page, 'Вариант A')
    await clickChip(page, 'Вариант А')
    await clickChip(page, 'Набор класса')
  }
}

async function advance2024To(page, heading, className = 'Воин') {
  for (let i = 0; i < 10; i += 1) {
    const stepText = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
    if (stepText.includes(heading)) return true
    if (stepText.includes('Вид')) {
      console.log(`2024 walk ${i} ${JSON.stringify(stepText)}`)
      await complete2024Species(page)
      await clickChip(page, 'Атлетика')
    }
    if (stepText.includes('Черта')) {
      await clickCard(page, 'Бдительный')
      const featSetup = page.locator('button').filter({ hasText: /Настроить черту/ }).first()
      if ((await featSetup.count()) && (await featSetup.isVisible().catch(() => false))) {
        await featSetup.click({ timeout: 2500 }).catch(() => {})
      }
      await clickEnabled(page, /^Готово$/)
    }
    if (stepText.includes('Предыстория')) {
      await clickCard(page, 'Солдат')
      const bgSetup = page.locator('button').filter({ hasText: /Настроить предысторию/ }).first()
      if ((await bgSetup.count()) && (await bgSetup.isVisible().catch(() => false))) {
        await bgSetup.click({ timeout: 2500 }).catch(() => {})
      }
      await clickChip(page, '+2 и +1')
      await clickChip(page, 'Сила')
      await clickChip(page, 'Ловкость')
      await clickChip(page, 'Кости')
      const tool = page.locator('[data-testid^=p24-m03-pick-bg-tool]').first()
      if (await tool.count()) await tool.click({ timeout: 2500 }).catch(() => {})
      await page.locator('button').filter({ hasText: 'Дварфийский' }).first().click({ timeout: 2500 }).catch(() => {})
      await page.locator('button').filter({ hasText: 'Эльфийский' }).first().click({ timeout: 2500 }).catch(() => {})
      await clickChip(page, 'Набор предыстории')
      const issues = await page.locator('[data-testid=p24-m03-issues]').innerText({ timeout: 400 }).catch(() => '')
      if (issues) console.log(`2024 background issues: ${issues}`)
    }
    if (stepText.includes('Класс')) {
      await complete2024Class(page, className)
    }
    if (stepText.includes('Характеристики')) {
      const method = className === 'Волшебник' ? /Массив/ : /Покупка очков|Массив/
      await page.locator('.create-pipeline__method-card').filter({ hasText: method }).first().click({ timeout: 2500 }).catch(() => {})
      await page.waitForTimeout(150)
    }
    await clickEnabled(page, /^Готово$/)
    const moved = await clickEnabled(page, /^Далее/)
    if (!moved) break
  }
  const stepText = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
  return stepText.includes(heading)
}

mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({ headless: true })
try {
  for (const theme of THEMES) {
    for (const view of WIDTHS) {
      console.log(`capture ${theme.tag} ${view.label}`)
      const context = await browser.newContext({
        viewport: { width: view.w, height: view.h },
        deviceScaleFactor: 1,
      })
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      await preparePage(page, theme.theme, theme.bg, ONBOARDING_BRIDGE)
      await installMocks(page, theme.theme, theme.bg)

      if (process.env.CAPTURE_43) {
        await capture43Frames(page, view, theme)
        await context.close()
        continue
      }

      await openCreate(page, '2014')
      if (!process.env.CAPTURE_NITS) {
        await shot(page, `live-v2-2014-race-${view.label}-${theme.tag}.png`)
      }
      if (process.env.CAPTURE_SHELL) {
        await openCreate(page, '2024')
        await shot(page, `live-v2-2024-species-${view.label}-${theme.tag}.png`)
        await context.close()
        continue
      }

      if (process.env.CAPTURE_NITS) {
        const key = `${view.label}-${theme.tag}`
        const wantPicks = new Set(['1440-l3', '1440-i2', '1024-l3', '1024-i2', '768-l3', '768-i2', '390-l3', '390-i2'])
        const wantWeapons = new Set(['1024-i2', '768-i2', '390-i2'])
        const wantMastery = new Set(['768-l3', '1440-i2', '1024-i2', '768-i2', '390-i2'])
        const wantTce = key === '390-l3'
        const wantWarlock = key === '1440-l3' || key === '390-l3'

        if (wantPicks.has(key)) {
          await complete2014Race(page)
          const reachedBackground = await advance2014(page, 'Предыстория')
          await clickCard(page, 'Солдат')
          await page.waitForTimeout(250)
          const onBackground = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
          if (reachedBackground && onBackground.includes('Предыстория')) {
            await page.evaluate(() => {
              const stage = document.querySelector('.v2-create__stage-scroll')
              const heading = [...document.querySelectorAll('.v2-create__stage .ui-field__label, .v2-create__stage h3')].find(
                (node) => node instanceof HTMLElement && /Специализация/.test(node.textContent || ''),
              )
              if (!(stage instanceof HTMLElement) || !(heading instanceof HTMLElement)) return
              const head = stage.querySelector('.create-pipeline__detail-head')
              const headBottom = head instanceof HTMLElement
                ? head.getBoundingClientRect().bottom
                : stage.getBoundingClientRect().top
              const style = getComputedStyle(stage)
              const padBottom = Number.parseFloat(style.paddingBottom) || 0
              const visibleBottom = stage.getBoundingClientRect().bottom - padBottom
              const chips = heading.parentElement?.querySelector('.chip-row') || heading.nextElementSibling
              stage.scrollTop += heading.getBoundingClientRect().top - headBottom - 12
              if (chips instanceof HTMLElement) {
                const overflow = chips.getBoundingClientRect().bottom - visibleBottom + 8
                if (overflow > 0) stage.scrollTop += overflow
                const topGap = heading.getBoundingClientRect().top - headBottom - 12
                if (topGap < 0) stage.scrollTop += topGap
              }
              const desc = [...stage.querySelectorAll('.v2-create__stage .ui-text, .v2-create__stage p')].find((node) => {
                if (!(node instanceof HTMLElement)) return false
                if (node.closest('.create-pipeline__detail-head')) return false
                const rect = node.getBoundingClientRect()
                return rect.height > 0 && rect.top < headBottom + 36 && rect.bottom > headBottom - 4
              })
              if (desc instanceof HTMLElement) {
                const descGap = desc.getBoundingClientRect().top - headBottom - 10
                if (descGap < 0) stage.scrollTop += descGap
              }
            })
            await page.waitForTimeout(180)
            await page.screenshot({
              path: join(OUT, `live-v2-2014-background-picks-${view.label}-${theme.tag}.png`),
              fullPage: false,
            })
            console.log(`shot live-v2-2014-background-picks-${view.label}-${theme.tag}.png`)
          } else {
            console.log(`skip nits background picks ${key}`)
          }
        }

        if (wantWeapons.has(key)) {
          await openCreate(page, '2014')
          await complete2014Race(page)
          await advance2014(page, 'Класс')
          await complete2014Class(page)
          await page.waitForTimeout(250)
          await page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll')
            const heading = [...document.querySelectorAll('.v2-create__stage h3, .v2-create__stage .create-pipeline__section-title, .v2-create__stage .ui-field__label, .v2-create__stage p, .v2-create__stage .ui-text')].find(
              (node) => node instanceof HTMLElement && /Оружие ближнего боя/.test(node.textContent || ''),
            )
            if (!(stage instanceof HTMLElement) || !(heading instanceof HTMLElement)) return
            const head = stage.querySelector('.create-pipeline__detail-head')
            const headBottom = head instanceof HTMLElement
              ? head.getBoundingClientRect().bottom
              : stage.getBoundingClientRect().top
            stage.scrollTop += heading.getBoundingClientRect().top - headBottom - 12
          })
          await page.waitForTimeout(180)
          await page.screenshot({
            path: join(OUT, `live-v2-2014-class-weapons-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2014-class-weapons-${view.label}-${theme.tag}.png`)
        }

        if (wantTce) {
          await openCreate(page, '2014')
          await complete2014Race(page)
          await advance2014(page, 'Класс', 'Друид')
          const classSearch = page.locator('.v2-create__catalog input').first()
          if (await classSearch.count()) await classSearch.fill('Друид')
          await page.waitForTimeout(150)
          await clickCard(page, 'Друид')
          await page.waitForTimeout(300)
          await complete2014Class(page, 'Друид')
          await page.waitForTimeout(200)
          await page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll')
            const block = document.querySelector('[data-testid=uid-25-druid-tce], .v2-create__tce-options')
            const card = block instanceof HTMLElement ? block.querySelector('.create-pipeline__card') : null
            if (!(stage instanceof HTMLElement) || !(card instanceof HTMLElement)) return
            const head = stage.querySelector('.create-pipeline__detail-head')
            const headBottom = head instanceof HTMLElement
              ? head.getBoundingClientRect().bottom
              : stage.getBoundingClientRect().top
            const style = getComputedStyle(stage)
            const padBottom = Number.parseFloat(style.paddingBottom) || 0
            const visibleBottom = stage.getBoundingClientRect().bottom - padBottom
            const overflow = card.getBoundingClientRect().bottom - visibleBottom + 8
            if (overflow > 0) stage.scrollTop += overflow
            const topGap = card.getBoundingClientRect().top - headBottom - 12
            if (topGap < 0) stage.scrollTop += topGap
          })
          await page.waitForTimeout(180)
          await page.screenshot({
            path: join(OUT, `live-v2-2014-druid-tce-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2014-druid-tce-${view.label}-${theme.tag}.png`)
        }

        if (wantWarlock) {
          await openCreate(page, '2014')
          await complete2014Race(page)
          await advance2014(page, 'Класс', 'Колдун')
          const warlockSearch = page.locator('.v2-create__catalog input').first()
          if (await warlockSearch.count()) await warlockSearch.fill('Колдун')
          await page.waitForTimeout(150)
          await clickCard(page, 'Колдун')
          await page.waitForTimeout(250)
          await complete2014Class(page, 'Колдун')
          await advance2014(page, 'Прокачка', 'Колдун')
          const choices = page.locator('button').filter({ hasText: /Развилки и умения|Выборы|Настроить выборы/ }).first()
          if (await choices.count()) await choices.click({ timeout: 2500 }).catch(() => {})
          await page.waitForTimeout(500)
          await page.screenshot({
            path: join(OUT, `live-v2-2014-warlock-subclass-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2014-warlock-subclass-${view.label}-${theme.tag}.png`)
        }

        if (wantMastery.has(key)) {
          await openCreate(page, '2024')
          await complete2024Species(page)
          await clickChip(page, 'Атлетика')
          await closeDialogs(page)
          await clickEnabled(page, /^Готово$/)
          await advance2024To(page, 'Черта')
          await clickCard(page, 'Бдительный')
          await page.waitForTimeout(200)
          await advance2024To(page, 'Предыстория')
          await clickCard(page, 'Солдат')
          await page.waitForTimeout(200)
          await advance2024To(page, 'Класс')
          await clickCard(page, 'Воин')
          await page.waitForTimeout(250)
          await clickChip(page, 'Атлетика')
          await clickChip(page, 'Запугивание')
          await clickChip(page, 'Оборона')
          await clickChip(page, 'Вариант A')
          await clickChip(page, 'Вариант А')
          await pickMasteries(page, 3)
          await page.waitForTimeout(300)
          await page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll')
            const heading = document.querySelector('[data-testid=p24-m03-mastery-heading]')
            if (!(stage instanceof HTMLElement) || !(heading instanceof HTMLElement)) return
            const head = stage.querySelector('.create-pipeline__detail-head')
            const headBottom = head instanceof HTMLElement
              ? head.getBoundingClientRect().bottom
              : stage.getBoundingClientRect().top
            stage.scrollTop += heading.getBoundingClientRect().top - headBottom - 14
          })
          await page.waitForTimeout(180)
          await page.screenshot({
            path: join(OUT, `live-v2-2024-class-mastery-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2024-class-mastery-${view.label}-${theme.tag}.png`)
        }

        await context.close()
        continue
      }

      if (!process.env.CAPTURE_WAVE2) {
      await clickCard(page, 'Дварф')
      await page.waitForTimeout(300)
      await clickChip(page, 'Дварф (холмовой)')
      await page.waitForTimeout(200)
      await dismissToast(page)
      await shot(page, `live-v2-2014-race-dwarf-${view.label}-${theme.tag}.png`)
      await clickChip(page, 'Мужской')
      const dwarfName = page.getByPlaceholder(/Новый персонаж|Имя героя|Как зовут/i).first()
      if (await dwarfName.count()) await dwarfName.fill('Криган').catch(() => {})
      await clickChip(page, 'Инструменты кузнеца')
      await page.waitForTimeout(200)
      await dismissToast(page)

      const reachedBackground = await advance2014(page, 'Предыстория')
      await clickCard(page, 'Солдат')
      await page.waitForTimeout(250)
      const onBackground = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (reachedBackground && onBackground.includes('Предыстория')) {
        await shot(page, `live-v2-2014-background-${view.label}-${theme.tag}.png`)
        const scrolledBg = await page.evaluate(() => {
          const stage = document.querySelector('.v2-create__stage-scroll')
          const heading = [...document.querySelectorAll('.v2-create__stage .ui-field__label, .v2-create__stage h3')].find(
            (node) => node instanceof HTMLElement && /Специализация/.test(node.textContent || ''),
          )
          if (!(stage instanceof HTMLElement) || !(heading instanceof HTMLElement)) {
            return { ok: false, reason: 'missing' }
          }
          const head = stage.querySelector('.create-pipeline__detail-head')
          const headBottom = head instanceof HTMLElement
            ? head.getBoundingClientRect().bottom
            : stage.getBoundingClientRect().top
          const style = getComputedStyle(stage)
          const padBottom = Number.parseFloat(style.paddingBottom) || 0
          const visibleBottom = stage.getBoundingClientRect().bottom - padBottom
          const chips = heading.parentElement?.querySelector('.chip-row') || heading.nextElementSibling
          const chipsVisible = chips instanceof HTMLElement
            && chips.getBoundingClientRect().top >= headBottom - 1
            && chips.getBoundingClientRect().bottom <= visibleBottom + 0.5
          if (!chipsVisible) {
            stage.scrollTop += heading.getBoundingClientRect().top - headBottom - 12
            if (chips instanceof HTMLElement) {
              const overflow = chips.getBoundingClientRect().bottom - visibleBottom + 8
              if (overflow > 0) stage.scrollTop += overflow
              const topGap = heading.getBoundingClientRect().top - headBottom - 12
              if (topGap < 0) stage.scrollTop += topGap
            }
          }
          const desc = [...stage.querySelectorAll('.v2-create__stage .ui-text, .v2-create__stage p')].find((node) => {
            if (!(node instanceof HTMLElement)) return false
            if (node.closest('.create-pipeline__detail-head')) return false
            const rect = node.getBoundingClientRect()
            return rect.height > 0 && rect.top < headBottom + 36 && rect.bottom > headBottom - 4
          })
          if (desc instanceof HTMLElement) {
            const descGap = desc.getBoundingClientRect().top - headBottom - 10
            if (descGap < 0) stage.scrollTop += descGap
          }
          return {
            ok: true,
            scrollTop: Math.round(stage.scrollTop),
            headingTop: Math.round(heading.getBoundingClientRect().top),
            visibleBottom: Math.round(visibleBottom),
          }
        })
        if (scrolledBg?.ok) {
          await page.waitForTimeout(180)
          await page.screenshot({
            path: join(OUT, `live-v2-2014-background-picks-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2014-background-picks-${view.label}-${theme.tag}.png ${JSON.stringify(scrolledBg)}`)
        }
      } else {
        console.log(`skip 2014 background ${view.label} ${theme.tag}: ${JSON.stringify(onBackground)}`)
      }

      const reachedClass = await advance2014(page, 'Класс')
      await complete2014Class(page)
      await page.waitForTimeout(250)
      await dismissToast(page)
      const onClass = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (reachedClass && onClass.includes('Класс')) {
        await shot(page, `live-v2-2014-class-${view.label}-${theme.tag}.png`)
        const scrollWeapons = async () =>
          page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll')
            const heading = [...document.querySelectorAll('.v2-create__stage h3, .v2-create__stage .create-pipeline__section-title, .v2-create__stage .ui-field__label, .v2-create__stage p, .v2-create__stage .ui-text')].find(
              (node) => node instanceof HTMLElement && /Оружие ближнего боя/.test(node.textContent || ''),
            )
            if (!(stage instanceof HTMLElement) || !(heading instanceof HTMLElement)) {
              return { ok: false, reason: 'missing' }
            }
            const head = stage.querySelector('.create-pipeline__detail-head')
            const headBottom = head instanceof HTMLElement
              ? head.getBoundingClientRect().bottom
              : stage.getBoundingClientRect().top
            const style = getComputedStyle(stage)
            const padBottom = Number.parseFloat(style.paddingBottom) || 0
            const visibleBottom = stage.getBoundingClientRect().bottom - padBottom
            const delta = heading.getBoundingClientRect().top - headBottom - 8
            stage.scrollTop += delta
            const chips = heading.parentElement?.querySelector('.chip-row, .create-2024__pick-grid, .create-pipeline__chips')
              || heading.nextElementSibling
            if (chips instanceof HTMLElement) {
              const overflow = chips.getBoundingClientRect().bottom - visibleBottom + 8
              if (overflow > 0) stage.scrollTop += overflow
              const topGap = heading.getBoundingClientRect().top - headBottom - 8
              if (topGap < 0) stage.scrollTop += topGap
            }
            const nextHeading = [...stage.querySelectorAll('.create-pipeline__section-title, h3, .ui-field__label')].find((node) => {
              if (!(node instanceof HTMLElement) || node === heading) return false
              const rect = node.getBoundingClientRect()
              return rect.height > 0 && rect.top < visibleBottom - 2 && rect.bottom > heading.getBoundingClientRect().bottom + 8
            })
            const visibleBottomNow = stage.getBoundingClientRect().bottom - padBottom
            const dangling = [...stage.querySelectorAll('.create-pipeline__section-title, h3, .ui-field__label')].find((node) => {
              if (!(node instanceof HTMLElement) || node === heading) return false
              const rect = node.getBoundingClientRect()
              if (!(rect.height > 0) || rect.top >= visibleBottomNow - 2) return false
              const chips = node.parentElement?.querySelector('.chip-row, .create-2024__pick-grid, .create-pipeline__chips')
                || node.nextElementSibling
              if (!(chips instanceof HTMLElement)) return rect.bottom > visibleBottomNow - 28
              const chipRect = chips.getBoundingClientRect()
              return chipRect.top > visibleBottomNow - 2 || chipRect.bottom > visibleBottomNow + 0.5
            })
            if (dangling instanceof HTMLElement) {
              stage.scrollTop += dangling.getBoundingClientRect().bottom - visibleBottomNow + 4
            }
            return {
              ok: true,
              scrollTop: Math.round(stage.scrollTop),
              headingTop: Math.round(heading.getBoundingClientRect().top),
              headBottom: Math.round(headBottom),
              visibleBottom: Math.round(visibleBottom),
            }
          })
        let scrolledWeapons = await scrollWeapons()
        await page.waitForTimeout(120)
        scrolledWeapons = await scrollWeapons()
        console.log(`weapons scroll ${view.label} ${theme.tag}`, JSON.stringify(scrolledWeapons))
        if (scrolledWeapons?.ok) {
          await page.waitForTimeout(180)
          await page.screenshot({
            path: join(OUT, `live-v2-2014-class-weapons-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2014-class-weapons-${view.label}-${theme.tag}.png`)
        }
        if (process.env.CAPTURE_GEOM) {
          const geom = await page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll') || document.querySelector('.v2-create__stage')
            const body = document.querySelector('.v2-create__body')
            const catalog = document.querySelector('.v2-create__catalog')
            return {
              stageMax: stage instanceof HTMLElement ? stage.style.maxHeight : null,
              stageH: stage instanceof HTMLElement ? Math.round(stage.getBoundingClientRect().height) : null,
              stageScroll: stage instanceof HTMLElement ? stage.scrollHeight : null,
              bodyH: body instanceof HTMLElement ? Math.round(body.getBoundingClientRect().height) : null,
              catalogH: catalog instanceof HTMLElement ? Math.round(catalog.getBoundingClientRect().height) : null,
            }
          })
          console.log('geom 2014 class', view.label, JSON.stringify(geom))
        }
      } else {
        console.log(`skip 2014 class ${view.label} ${theme.tag}: ${JSON.stringify(onClass)}`)
      }
      if (!process.env.CAPTURE_42) {
      await advance2014(page, 'Характеристики')
      await page.locator('.create-pipeline__method-card').filter({ hasText: /Массив/ }).first().click({ timeout: 2500 }).catch(() => {})
      await dismissToast(page)
      const onAbilities = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (onAbilities.includes('Характеристики')) {
        await shot(page, `live-v2-2014-abilities-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2014 abilities ${view.label} ${theme.tag}: ${JSON.stringify(onAbilities)}`)
      }
      await advance2014(page, 'Прокачка')
      const onLeveling = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (onLeveling.includes('Прокачка')) {
        await shot(page, `live-v2-2014-leveling-${view.label}-${theme.tag}.png`)
        await captureFinish(page, '2014', view, theme)
      } else {
        console.log(`skip 2014 leveling ${view.label} ${theme.tag}: ${JSON.stringify(onLeveling)}`)
      }
      }

      await openCreate(page, '2014')
      await clickCard(page, 'Человек')
      await clickChip(page, 'Мужской')
      const featName = page.getByPlaceholder(/Новый персонаж|Имя героя|Как зовут/i).first()
      if (await featName.count()) await featName.fill('Криган').catch(() => {})
      await clickChip(page, 'Человек (вариант)')
      await clickChip(page, 'СИЛ')
      await clickChip(page, 'ЛОВ')
      await clickChip(page, 'Акван')
      await clickChip(page, 'Атлетика')
      await clickEnabled(page, /^Применить$/)
      await dismissToast(page)
      await clickEnabled(page, /Далее/)
      const reachedFeat2014 = await advance2014(page, 'Черта')
      await clickCard(page, 'Бдительный')
      await page.waitForTimeout(250)
      await closeDialogs(page)
      const onFeat2014 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (reachedFeat2014 && onFeat2014.includes('Черта')) {
        await shot(page, `live-v2-2014-feat-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2014 feat ${view.label} ${theme.tag}: ${JSON.stringify(onFeat2014)}`)
      }
      }

      await openCreate(page, '2014')
      await complete2014Race(page)
      await advance2014(page, 'Класс', 'Друид')
      const classSearch = page.locator('.v2-create__catalog input').first()
      if (await classSearch.count()) await classSearch.fill('Друид')
      await page.waitForTimeout(150)
      await clickCard(page, 'Друид')
      await page.waitForTimeout(300)
      await complete2014Class(page, 'Друид')
      await page.waitForTimeout(200)
      const tce = page.locator('[data-testid=uid-25-druid-tce], .v2-create__tce-options')
      if (await tce.count()) {
        await dismissToast(page)
        const scrollTce = async () =>
          page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll')
            const block = document.querySelector('[data-testid=uid-25-druid-tce], .v2-create__tce-options')
            if (!(stage instanceof HTMLElement) || !(block instanceof HTMLElement)) {
              return { ok: false, reason: 'missing' }
            }
            const card = block.querySelector('.create-pipeline__card')
            const title = block.querySelector('h3, .ui-text')
            const anchor = title instanceof HTMLElement ? title : block
            const head = stage.querySelector('.create-pipeline__detail-head')
            const headBottom = head instanceof HTMLElement
              ? head.getBoundingClientRect().bottom
              : stage.getBoundingClientRect().top
            const style = getComputedStyle(stage)
            const padBottom = Number.parseFloat(style.paddingBottom) || 0
            const visibleBottom = stage.getBoundingClientRect().bottom - padBottom
            if (card instanceof HTMLElement) {
              const overflow = card.getBoundingClientRect().bottom - visibleBottom + 8
              if (overflow > 0) stage.scrollTop += overflow
              const topGap = card.getBoundingClientRect().top - headBottom - 12
              if (topGap < 0) stage.scrollTop += topGap
              const stillOverflow = card.getBoundingClientRect().bottom - visibleBottom + 8
              if (stillOverflow > 0) stage.scrollTop += stillOverflow
            } else {
              const delta = anchor.getBoundingClientRect().top - headBottom - 8
              if (delta > 4) stage.scrollTop += delta
            }
            const stuck = [...stage.querySelectorAll('p, h3, .ui-text, .create-pipeline__card, .ui-toggle-chip')].find((node) => {
              if (!(node instanceof HTMLElement)) return false
              if (head instanceof HTMLElement && head.contains(node)) return false
              const rect = node.getBoundingClientRect()
              return rect.height > 0 && rect.top < headBottom - 1 && rect.bottom > headBottom + 1
            })
            if (stuck instanceof HTMLElement) {
              stage.scrollTop += stuck.getBoundingClientRect().bottom - headBottom + 4
            }
            if (card instanceof HTMLElement) {
              const cardGap = card.getBoundingClientRect().top - headBottom - 8
              if (cardGap < 0) stage.scrollTop += cardGap
              const overflow = card.getBoundingClientRect().bottom - visibleBottom + 8
              if (overflow > 0) stage.scrollTop += overflow
            }
            return {
              ok: true,
              scrollTop: Math.round(stage.scrollTop),
              blockTop: Math.round(block.getBoundingClientRect().top),
              cardTop: card instanceof HTMLElement ? Math.round(card.getBoundingClientRect().top) : null,
              cardBottom: card instanceof HTMLElement ? Math.round(card.getBoundingClientRect().bottom) : null,
              headBottom: Math.round(headBottom),
              visibleBottom: Math.round(visibleBottom),
              stageH: Math.round(stage.getBoundingClientRect().height),
            }
          })
        let scrolled = await scrollTce()
        await page.waitForTimeout(120)
        scrolled = await scrollTce()
        console.log(`tce scroll ${view.label} ${theme.tag} ${JSON.stringify(scrolled)}`)
        await page.waitForTimeout(160)
        await page.screenshot({
          path: join(OUT, `live-v2-2014-druid-tce-${view.label}-${theme.tag}.png`),
          fullPage: false,
        })
        console.log(`shot live-v2-2014-druid-tce-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2014 druid tce ${view.label} ${theme.tag}`)
      }

      await openCreate(page, '2014')
      await complete2014Race(page)
      await advance2014(page, 'Класс', 'Колдун')
      const warlockSearch = page.locator('.v2-create__catalog input').first()
      if (await warlockSearch.count()) await warlockSearch.fill('Колдун')
      await page.waitForTimeout(150)
      await clickCard(page, 'Колдун')
      await page.waitForTimeout(250)
      await complete2014Class(page, 'Колдун')
      await advance2014(page, 'Прокачка', 'Колдун')
      const choices = page.locator('button').filter({ hasText: /Развилки и умения|Выборы|Настроить выборы/ }).first()
      if (await choices.count()) await choices.click({ timeout: 2500 }).catch(() => {})
      await page.waitForTimeout(500)
      const subclassCards = page.locator('.v2-create__subclass-cards .create-pipeline__card')
      if (await subclassCards.count()) {
        await shot(page, `live-v2-2014-warlock-subclass-${view.label}-${theme.tag}.png`)
      } else if (await page.locator('[role=dialog]').count()) {
        await shot(page, `live-v2-2014-warlock-subclass-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2014 warlock subclass ${view.label} ${theme.tag}`)
      }

      await openCreate(page, '2014')
      await complete2014Race(page)
      await advance2014(page, 'Класс', 'Воин')
      await clickCard(page, 'Воин')
      await page.waitForTimeout(250)
      await complete2014Class(page, 'Воин')
      await advance2014(page, 'Прокачка', 'Воин')
      const fighterChoices = page.locator('button').filter({ hasText: /Развилки и умения/ }).first()
      if (await fighterChoices.count()) await fighterChoices.click({ timeout: 2500 }).catch(() => {})
      await page.waitForTimeout(500)
      const styleChips = page.locator('[role=dialog] button').filter({ hasText: /Оборона|Стрельба|Дуэлянт/ })
      if (await styleChips.count()) {
        await shot(page, `live-v2-2014-fighter-style-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2014 fighter style ${view.label} ${theme.tag}`)
      }

      if (process.env.CAPTURE_WAVE2) {
        await context.close()
        continue
      }

      if (!process.env.CAPTURE_42) {
      await openCreate(page, '2014')
      await complete2014Race(page)
      await advance2014(page, 'Класс', 'Волшебник')
      await clickCard(page, 'Волшебник')
      await page.waitForTimeout(250)
      await complete2014Class(page, 'Волшебник')
      await advance2014(page, 'Прокачка', 'Волшебник')
      const onWizardLevel = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (onWizardLevel.includes('Прокачка')) {
        const spellBtn = page.locator('button').filter({ hasText: /Выбрать заклинания|Выбрать…|Гримуар/ }).first()
        if (await spellBtn.count()) await spellBtn.click({ timeout: 2500 }).catch(() => {})
        await page.waitForTimeout(300)
        await dismissToast(page)
        await shot(page, `live-v2-2014-spells-${view.label}-${theme.tag}.png`)
        await page.keyboard.press('Escape').catch(() => {})
      } else {
        console.log(`skip 2014 spells ${view.label} ${theme.tag}: ${JSON.stringify(onWizardLevel)}`)
      }
      }

      await openCreate(page, '2024')
      await shot(page, `live-v2-2024-species-${view.label}-${theme.tag}.png`)

      await complete2024Species(page)
      await clickChip(page, 'Атлетика')
      await closeDialogs(page)
      await page.waitForTimeout(120)
      await shot(page, `live-v2-2024-species-human-${view.label}-${theme.tag}.png`)
      await clickEnabled(page, /^Готово$/)

      const reachedFeat = await advance2024To(page, 'Черта')
      await clickCard(page, 'Бдительный')
      await page.waitForTimeout(250)
      const onFeat = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (reachedFeat && onFeat.includes('Черта')) {
        await shot(page, `live-v2-2024-feat-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2024 feat ${view.label} ${theme.tag}: ${JSON.stringify(onFeat)}`)
      }

      const reachedBackground2024 = await advance2024To(page, 'Предыстория')
      await clickCard(page, 'Солдат')
      await page.waitForTimeout(250)
      const onBackground2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (reachedBackground2024 && onBackground2024.includes('Предыстория')) {
        await shot(page, `live-v2-2024-background-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2024 background ${view.label} ${theme.tag}: ${JSON.stringify(onBackground2024)}`)
      }

      const reachedClass2024 = await advance2024To(page, 'Класс')
      await clickCard(page, 'Воин')
      await page.waitForTimeout(250)
      await clickChip(page, 'Атлетика')
      await clickChip(page, 'Запугивание')
      await clickChip(page, 'Оборона')
      await clickChip(page, 'Вариант A')
      await clickChip(page, 'Вариант А')
      await pickMasteries(page, 3)
      await page.waitForTimeout(400)
      const onClass2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      await dismissToast(page)
      if (reachedClass2024 && onClass2024.includes('Класс')) {
        await shot(page, `live-v2-2024-class-${view.label}-${theme.tag}.png`)
        const scrollMastery = async () =>
          page.evaluate(() => {
            const stage = document.querySelector('.v2-create__stage-scroll')
            const heading = document.querySelector('[data-testid=p24-m03-mastery-heading]')
            if (!(stage instanceof HTMLElement) || !(heading instanceof HTMLElement)) {
              return { ok: false, reason: 'missing' }
            }
            const head = stage.querySelector('.create-pipeline__detail-head')
            const headBottom = head instanceof HTMLElement
              ? head.getBoundingClientRect().bottom
              : stage.getBoundingClientRect().top
            const style = getComputedStyle(stage)
            const padBottom = Number.parseFloat(style.paddingBottom) || 0
            const visibleBottom = stage.getBoundingClientRect().bottom - padBottom
            heading.scrollIntoView({ block: 'nearest', inline: 'nearest' })
            const delta = heading.getBoundingClientRect().top - headBottom - 14
            stage.scrollTop += delta
            const chips = heading.parentElement?.querySelector('.create-2024__pick-grid, .chip-row')
            if (chips instanceof HTMLElement) {
              const overflow = chips.getBoundingClientRect().bottom - visibleBottom + 8
              if (overflow > 0) stage.scrollTop += overflow
              const topGap = heading.getBoundingClientRect().top - headBottom - 14
              if (topGap < 0) stage.scrollTop += topGap
            }
            return {
              ok: true,
              scrollTop: Math.round(stage.scrollTop),
              headingTop: Math.round(heading.getBoundingClientRect().top),
              headBottom: Math.round(headBottom),
              visibleBottom: Math.round(visibleBottom),
            }
          })
        let scrolledMastery = await scrollMastery()
        await page.waitForTimeout(120)
        scrolledMastery = await scrollMastery()
        console.log(`mastery scroll ${view.label} ${theme.tag}`, JSON.stringify(scrolledMastery))
        if (scrolledMastery?.ok) {
          await page.waitForTimeout(180)
          await page.screenshot({
            path: join(OUT, `live-v2-2024-class-mastery-${view.label}-${theme.tag}.png`),
            fullPage: false,
          })
          console.log(`shot live-v2-2024-class-mastery-${view.label}-${theme.tag}.png`)
        }
      } else {
        console.log(`skip 2024 class ${view.label} ${theme.tag}: ${JSON.stringify(onClass2024)}`)
      }

      if (!process.env.CAPTURE_42) {
      await advance2024To(page, 'Характеристики')
      await page.locator('.create-pipeline__method-card').filter({ hasText: /Покупка очков/ }).first().click({ timeout: 2500 }).catch(() => {})
      await page.waitForTimeout(200)
      await dismissToast(page)
      const onAbilities2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (onAbilities2024.includes('Характеристики')) {
        await shot(page, `live-v2-2024-abilities-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2024 abilities ${view.label} ${theme.tag}: ${JSON.stringify(onAbilities2024)}`)
      }

      await advance2024To(page, 'Прокачка')
      const onLeveling2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      if (onLeveling2024.includes('Прокачка')) {
        await shot(page, `live-v2-2024-leveling-${view.label}-${theme.tag}.png`)
        await captureFinish(page, '2024', view, theme)
      } else {
        console.log(`skip 2024 leveling ${view.label} ${theme.tag}: ${JSON.stringify(onLeveling2024)}`)
      }

      await openCreate(page, '2024')
      await complete2024Species(page)
      await clickChip(page, 'Атлетика')
      await advance2024To(page, 'Класс', 'Волшебник')
      await clickCard(page, 'Волшебник')
      await page.waitForTimeout(250)
      await complete2024Class(page, 'Волшебник')
      await advance2024To(page, 'Прокачка', 'Волшебник')
      const onWizard2024 = await page.locator('.ui-wizard-step-pill--active').innerText().catch(() => '')
      const wizardClass = await page.getByText(/Волшебник|Wizard/).count()
      if (onWizard2024.includes('Прокачка') && wizardClass) {
        await dismissToast(page)
        await page.locator('[data-testid="p24-m03-step-spells"] .create-pipeline__card').first().waitFor({ timeout: 5000 }).catch(() => {})
        await shot(page, `live-v2-2024-spells-${view.label}-${theme.tag}.png`)
      } else {
        console.log(`skip 2024 spells ${view.label} ${theme.tag}: ${JSON.stringify(onWizard2024)} wizard=${wizardClass}`)
      }
      }

      await context.close()
    }
  }
} finally {
  await browser.close()
}

console.log(`stage-4 capture wrote ${OUT}`)
