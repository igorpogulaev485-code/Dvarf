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
const BASE = process.env.VITE_DEV_URL || 'http://127.0.0.1:5174'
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
      localStorage.setItem('dvarf.v2ShellTour.v1', '1')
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
  await page.getByRole('button', { name: /^Пропустить$/i }).click({ timeout: 2000 }).catch(() => {})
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

/** Spells frame: combat + magic split (desk) or spells panel (phone), КАСТ on screen. */
async function ensureSpellsVisible(page) {
  await setScene(page, 'Бой')
  await page.locator('[data-testid="v2-desk-mode-combat"]').click({ timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(350)
  const width = page.viewportSize()?.width ?? 1440
  if (width >= 768) {
    await ensureDeskMagicOpen(page)
  } else {
    const tabSpells = page
      .locator('.v2-sheet-desk__stage .ui-segmented__item, .ui-segmented__item')
      .filter({ hasText: /^Заклинания$/ })
      .first()
    if (await tabSpells.count()) {
      await tabSpells.click({ timeout: 8000 })
      await page.waitForTimeout(450)
    }
  }
  const spellsRoot = page.locator('.play-desk-compact--spells').first()
  if (await spellsRoot.count()) {
    const expandAll = spellsRoot.getByRole('button', { name: /Развернуть все/i })
    if (await expandAll.count()) {
      await expandAll.first().click({ timeout: 5000 }).catch(() => {})
      await page.waitForTimeout(350)
    }
  }
  let spellAnchor = page.locator('.play-desk-compact__spell-cast').first()
  if (!(await spellAnchor.count())) {
    spellAnchor = page.locator('.play-desk-compact__spell-name').first()
  }
  if (!(await spellAnchor.count())) {
    spellAnchor = page.getByRole('button', { name: /Огненн|Свет|Мистическ|заклинан/i }).first()
  }
  await spellAnchor.waitFor({ state: 'visible', timeout: 25_000 })
  await spellAnchor.scrollIntoViewIfNeeded().catch(() => {})
  await page.evaluate(() => {
    const spellsPanel = document.querySelector(
      '.play-desk__stage-panel:not([hidden]) .play-desk-compact__spell-name, .play-desk__stage-panel:not([hidden]) .play-desk-compact__spell-cast',
    )?.closest('.play-desk__stage-panel')
    const stage = document.querySelector('.v2-sheet-desk__stage')
    if (spellsPanel instanceof HTMLElement) {
      spellsPanel.scrollIntoView({ block: 'nearest' })
    }
    if (stage instanceof HTMLElement && spellsPanel instanceof HTMLElement) {
      const top =
        spellsPanel.getBoundingClientRect().top -
        stage.getBoundingClientRect().top +
        stage.scrollTop
      stage.scrollTop = Math.max(0, top - 12)
    }
  })
  await page.evaluate(() => {
    const panel = [...document.querySelectorAll('.play-desk__stage-panel')].find(
      (p) => !(p instanceof HTMLElement && p.hidden) && p.querySelector('.play-desk-compact__spell-cast, .play-desk-compact__spell-name'),
    )
    if (!(panel instanceof HTMLElement)) return
    const cast = panel.querySelector('.play-desk-compact__spell-cast')
    const scrollers = [
      panel.querySelector('.play-desk-compact__list'),
      panel.querySelector('.play-desk-compact__body'),
      panel,
    ].filter((el) => el instanceof HTMLElement)
    for (const scroller of scrollers) {
      if (cast instanceof HTMLElement && scroller.scrollHeight > scroller.clientHeight + 8) {
        const top = cast.offsetTop - scroller.offsetTop
        scroller.scrollTop = Math.max(0, top - 24)
        break
      }
    }
    cast?.scrollIntoView({ block: 'center', inline: 'nearest' })
  })
  await page.waitForTimeout(400)
}

async function syncHotRowsAtStart(page) {
  await page.evaluate(() => {
    document
      .querySelectorAll('[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot')
      .forEach((el) => {
        if (!(el instanceof HTMLElement)) return
        el.scrollLeft = 0
        el.scrollTo({ left: 0, behavior: 'instant' })
      })
  })
}

async function syncSkillRowsAtStart(page) {
  await page.evaluate(() => {
    document
      .querySelectorAll(
        '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot--skills',
      )
      .forEach((el) => {
        if (!(el instanceof HTMLElement)) return
        el.scrollLeft = 0
        el.scrollTo({ left: 0, behavior: 'instant' })
      })
  })
}

/** 390: any resource chip intersecting the viewport must be fully visible (no «Мис» clip). */
async function ensurePhoneResourceChipsFullyOnScreen(page) {
  for (let pass = 0; pass < 8; pass++) {
    const moved = await page.evaluate(() => {
      const scroller = document.querySelector(
        '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot:not(.play-desk__hot--skills)',
      )
      if (!(scroller instanceof HTMLElement)) return false
      const pad = 6
      const sr = scroller.getBoundingClientRect()
      const chips = [
        ...scroller.querySelectorAll('.play-desk__hot-item--res, .play-desk__hot-item--res-compact'),
      ]
      for (const chip of chips) {
        if (!(chip instanceof HTMLElement)) continue
        const cr = chip.getBoundingClientRect()
        const intersects = cr.right > sr.left + 2 && cr.left < sr.right - 2
        const fully = cr.left >= sr.left - 1 && cr.right <= sr.right + 1
        if (intersects && !fully) {
          scroller.scrollLeft = Math.max(0, chip.offsetLeft - pad)
          return true
        }
      }
      return false
    })
    if (!moved) break
    await page.waitForTimeout(100)
  }
}

/** 390 explore inventory: skill row flush start (no snap / no end-scroll). */
async function ensurePhoneExploreSkillRowAtStart(page) {
  await syncSkillRowsAtStart(page)
  await page.waitForTimeout(180)
}

/** Drop a chip that is only partly visible on the right (avoids «Мис» / «Скр» clips). */
async function hidePartialChipsOnRightEdge(page, skillsRow) {
  for (let pass = 0; pass < 6; pass++) {
    const moved = await page.evaluate((skillsOnly) => {
      const sel = skillsOnly
        ? '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot--skills'
        : '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot:not(.play-desk__hot--skills)'
      const scroller = document.querySelector(sel)
      if (!(scroller instanceof HTMLElement)) return false
      const sr = scroller.getBoundingClientRect()
      const chips = [...scroller.children].filter(
        (el) =>
          el instanceof HTMLElement &&
          !el.classList.contains('ui-scroll-row__end-spacer') &&
          (el.classList.contains('play-desk__hot-item') ||
            el.classList.contains('play-desk__hot-more')),
      )
      for (const chip of chips) {
        const cr = chip.getBoundingClientRect()
        const partialRight =
          cr.left < sr.right - 1 &&
          cr.right > sr.right - 0.5 &&
          cr.right - sr.right > 0.5
        const name = chip.querySelector('.play-desk__hot-res-name')
        const truncated =
          name instanceof HTMLElement && name.scrollWidth > name.clientWidth + 1
        if (partialRight || (truncated && cr.right >= sr.right - 4)) {
          scroller.scrollLeft += Math.max(0, cr.right - sr.right + 8)
          return true
        }
      }
      return false
    }, skillsRow)
    if (!moved) break
    await page.waitForTimeout(80)
  }
}

/** ScrollRow settleSnap resets programmatic scroll — disable snap and set scroll in one paint before PNG. */
async function applyCaptureHotScroll(page, opts = {}) {
  await page.evaluate((options) => {
    return new Promise((resolve) => {
    const scrollers = document.querySelectorAll('[data-v2-sheet] .play-desk__hot')
    scrollers.forEach((el) => {
      if (el instanceof HTMLElement) {
        el.style.scrollSnapType = 'none'
      }
    })
    const resScroller = document.querySelector(
      '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot:not(.play-desk__hot--skills)',
    )
    const skillScroller = document.querySelector(
      '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot--skills',
    )

    const hidePartial = (scroller) => {
      if (!(scroller instanceof HTMLElement)) return false
      const sr = scroller.getBoundingClientRect()
      for (const chip of scroller.children) {
        if (!(chip instanceof HTMLElement) || chip.classList.contains('ui-scroll-row__end-spacer')) {
          continue
        }
        if (
          !chip.classList.contains('play-desk__hot-item') &&
          !chip.classList.contains('play-desk__hot-more')
        ) {
          continue
        }
        const cr = chip.getBoundingClientRect()
        const partialRight =
          cr.left < sr.right - 1 &&
          cr.right > sr.right - 0.5 &&
          cr.right - sr.right > 0.5
        const name = chip.querySelector('.play-desk__hot-res-name')
        const truncated =
          name instanceof HTMLElement && name.scrollWidth > name.clientWidth + 1
        if (partialRight || (truncated && cr.right >= sr.right - 4)) {
          scroller.scrollLeft += Math.max(0, cr.right - sr.right + 8)
          return true
        }
      }
      return false
    }

    if (options.hotAllStart && resScroller instanceof HTMLElement) {
      resScroller.scrollLeft = 0
    }
    if ((options.skillsAtStart || options.hotSkillsStart) && skillScroller instanceof HTMLElement) {
      skillScroller.scrollLeft = 0
    }
    if (options.clipHotOverflow) {
      if (skillScroller instanceof HTMLElement) {
        skillScroller.scrollLeft = 0
        skillScroller.style.overflowX = 'hidden'
      }
      if (resScroller instanceof HTMLElement) {
        resScroller.scrollLeft = 0
        const sr = resScroller.getBoundingClientRect()
        const max = Math.max(0, resScroller.scrollWidth - resScroller.clientWidth)
        let target = 0
        for (const chip of resScroller.children) {
          if (!(chip instanceof HTMLElement) || chip.classList.contains('ui-scroll-row__end-spacer')) {
            continue
          }
          if (
            !chip.classList.contains('play-desk__hot-item') &&
            !chip.classList.contains('play-desk__hot-more')
          ) {
            continue
          }
          const cr = chip.getBoundingClientRect()
          if (cr.right > sr.right + 0.5 && cr.left < sr.right) {
            target = Math.max(target, resScroller.scrollLeft + cr.right - sr.right + 8)
          }
        }
        resScroller.scrollLeft = Math.min(max, target)
        resScroller.style.overflowX = 'hidden'
      }
    } else {
      if (options.hidePartialRes && resScroller instanceof HTMLElement) {
        for (let i = 0; i < 8; i++) {
          const before = resScroller.scrollLeft
          hidePartial(resScroller)
          if (resScroller.scrollLeft === before) break
        }
        if (options.clipResOverflow) {
          resScroller.style.overflowX = 'hidden'
        }
      }
      if (
        (options.hotSkillsStart || options.skillsAtStart) &&
        skillScroller instanceof HTMLElement
      ) {
        skillScroller.scrollLeft = 0
      }
    }
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    })
  }, opts)
}

async function shot(page, name, opts = {}) {
  await applyCaptureHotScroll(page, opts)
  const path = join(OUT, `${name}.png`)
  await page.screenshot({ path, fullPage: false })
  console.log('wrote', path)
}

/** 1440 desk: resource strip end (Проблеск…). */
async function scrollDeskResourceRowsToEnd(page) {
  await page.evaluate(() => {
    document
      .querySelectorAll('[data-v2-sheet] .play-desk__hot-wrap .play-desk__hot')
      .forEach((el) => {
        if (el.classList.contains('play-desk__hot--skills')) return
        el.scrollLeft = el.scrollWidth
      })
  })
  await page.waitForTimeout(250)
}

async function scrollDeskResourceRowsToStart(page) {
  await page.evaluate(() => {
    document
      .querySelectorAll(
        '[data-v2-sheet] .ui-scroll-row.play-desk__hot-wrap > .play-desk__hot',
      )
      .forEach((el) => {
        if (el.classList.contains('play-desk__hot--skills')) return
        if (el instanceof HTMLElement) el.scrollLeft = 0
      })
  })
  await page.waitForTimeout(250)
}

async function scrollDeskAllHotRowsToStart(page) {
  await syncHotRowsAtStart(page)
  await page.waitForTimeout(200)
}

async function ensureDeskMagicOpen(page) {
  const width = page.viewportSize()?.width ?? 1440
  if (width < 768) return
  const magia = page.locator('.v2-sheet-toolbar__tools button', { hasText: /^Магия$/ }).first()
  if ((await magia.count()) && (await magia.getAttribute('aria-pressed')) !== 'true') {
    await magia.click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(500)
  }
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
        if (label === '1440' || label === '1024') {
          await page.waitForSelector('.v2-shell--desk .ui-sidebar--rail', { timeout: 8000 })
        }
        if (label === '1440') {
          await ensureDeskMagicOpen(page)
          await scrollDeskResourceRowsToEnd(page)
        }
        if (label === '1024') {
          await ensureDeskMagicOpen(page)
          await scrollDeskAllHotRowsToStart(page)
        }
        if (label === '390') {
          await syncHotRowsAtStart(page)
          await ensurePhoneResourceChipsFullyOnScreen(page)
        }
        await shot(page, `live-v2-${edition}-combat-${label}-${tag}`, {
          clipHotOverflow: label === '1024',
          hidePartialRes: label === '390',
          skillsAtStart: label === '1024' || label === '390',
          hotSkillsStart: label === '390',
        })
        await setScene(page, 'Исслед')
        await page.waitForTimeout(500)
        await page
          .waitForSelector('[data-v2-sheet] .play-desk__hot--skills .play-desk__hot-item', {
            timeout: 8000,
          })
          .catch(() => {})
        if (label === '390') {
          await syncSkillRowsAtStart(page)
          await ensurePhoneExploreSkillRowAtStart(page)
        }
        await shot(page, `live-v2-${edition}-inventory-${label}-${tag}`, {
          clipHotOverflow: label === '1024',
          hidePartialRes: label === '390',
          clipResOverflow: label === '390',
          skillsAtStart: label === '1024' || label === '390',
          hotSkillsStart: label === '390',
        })
        await setScene(page, 'Черты|Способн')
        await shot(page, `live-v2-${edition}-features-${label}-${tag}`)
        await ensureSpellsVisible(page)
        if (label === '390') {
          await page.evaluate(() => {
            const cast = document.querySelector(
              '.play-desk-compact--spells .play-desk-compact__spell-cast',
            )
            cast?.scrollIntoView({ block: 'nearest', inline: 'end' })
          })
          await page.waitForTimeout(200)
        }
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
    const journalBtn = modalPage.getByRole('button', { name: /^броски/i }).first()
    await journalBtn.click({ force: true, timeout: 8000 })
    await modalPage.locator('.dice-roller-panel').first().waitFor({ state: 'visible', timeout: 12_000 })
    await modalPage.waitForTimeout(400)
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

    for (const { theme, tag, bg } of THEMES) {
      for (const { w, label } of [
        { w: 1440, label: '1440' },
        { w: 390, label: '390' },
      ]) {
        const listPage = await browser.newPage({
          viewport: { width: w, height: w >= 768 ? 900 : 844 },
        })
        const char = stage3CaptureCharacter('2014')
        await installMocks(listPage, '2014', theme, bg)
        await preparePage(listPage, theme, bg)
        await listPage.goto(`${BASE}/characters?v2=1`, {
          waitUntil: 'domcontentloaded',
          timeout: 90_000,
        })
        await listPage.waitForSelector('.ui-character-tile, .v2-char-card', {
          timeout: 45_000,
        })
        await dismissOverlays(listPage)
        await listPage.waitForTimeout(400)
        await shot(listPage, `live-v2-characters-${label}-${tag}`)
        await listPage.close()
      }
    }
  }
  await browser.close()
  console.log('done', OUT)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})