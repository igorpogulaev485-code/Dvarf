#!/usr/bin/env node
/**
 * Playwright shots for Stage 3 sheet (DEV preview).
 * Usage: node scripts/capture-stage-3-sheet.mjs [outDir]
 * Needs: npm run dev on :5173 (or VITE_DEV_URL).
 */
import { mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

const OUT =
  process.argv[2] ||
  '/cursor/stores/bc-5518b5bc-aeac-5297-b73f-246f7738ae4b/media/stage-3'
const BASE = process.env.VITE_DEV_URL || 'http://127.0.0.1:5173'

const WIDTHS = [
  { w: 1440, label: '1440' },
  { w: 1024, label: '1024' },
  { w: 768, label: '768' },
  { w: 390, label: '390' },
]
const THEMES = [
  { theme: 'light-designer3', tag: 'l3' },
  { theme: 'leaf-classic', tag: 'i2' },
]
const EDITIONS = ['2014', '2024']

const SCENES = [
  { id: 'combat', label: 'combat', click: null },
  { id: 'spells', label: 'spells', click: 'text=Заклинания' },
  { id: 'inventory', label: 'inventory', click: 'text=Исследование' },
  { id: 'features', label: 'features', click: 'text=Способности' },
  { id: 'social', label: 'personality', click: 'text=Общение' },
]

async function openScene(page, scene) {
  if (!scene.click) return
  const wide = (await page.viewportSize())?.width >= 960
  if (wide) {
    const tab = page.locator('.play-desk__mode-tabs button', { hasText: scene.click.replace('text=', '') })
    if (await tab.count()) {
      await tab.first().click({ timeout: 5000 }).catch(() => {})
      return
    }
  }
  const nav = page.locator('.mobile-scene-nav button', {
    hasText: scene.click.replace('text=', ''),
  })
  if (await nav.count()) await nav.first().click({ timeout: 5000 }).catch(() => {})
}

async function shot(page, name) {
  const path = join(OUT, `${name}.png`)
  await page.screenshot({ path, fullPage: true })
  console.log('wrote', path)
}

async function main() {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  for (const edition of EDITIONS) {
    for (const { theme, tag } of THEMES) {
      for (const { w, label } of WIDTHS) {
        const page = await browser.newPage({ viewport: { width: w, height: w >= 768 ? 900 : 844 } })
        const url = `${BASE}/dev/v2-sheet-preview?edition=${edition}&theme=${theme}&w=${label}&v2=1`
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 })
        await page.waitForSelector('[data-testid="v2-sheet-preview"] .play-desk', { timeout: 30_000 })
        for (const scene of SCENES) {
          await openScene(page, scene)
          await page.waitForTimeout(400)
          await shot(page, `sheet-${edition}-${scene.label}-${label}-${tag}`)
        }
        await page.close()
      }
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    await page.goto(`${BASE}/dev/v2-sheet-preview?edition=${edition}&v2=0&theme=light-designer3`, {
      waitUntil: 'networkidle',
    })
    await page.waitForSelector('[data-testid="v2-sheet-preview"] .play-desk', { timeout: 30_000 })
    await shot(page, `prod-sheet-${edition}-390-wave-a`)
    await page.close()
  }

  const modalPage = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await modalPage.goto(`${BASE}/dev/v2-sheet-preview?edition=2014&theme=light-designer3&w=1440&v2=1`)
  await modalPage.waitForSelector('.play-desk-header__rest', { timeout: 30_000 }).catch(() => {})
  const rest = modalPage.locator('button.play-desk-header__rest').first()
  if (await rest.count()) {
    await rest.click()
    await modalPage.waitForTimeout(500)
    await shot(modalPage, 'modal-rest-1440-l3')
    await modalPage.keyboard.press('Escape')
  }
  const dice = modalPage.locator('[data-testid="dice-fab"]')
  if (await dice.count()) {
    await dice.click()
    await modalPage.waitForTimeout(500)
    await shot(modalPage, 'modal-dice-1440-l3')
  }
  await browser.close()
  console.log('done ->', OUT)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})