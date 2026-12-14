/**
 * Ownership phone panel: one tool chip, drawer above Характеристики, right slide.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/ownershipPhonePanel.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const frontendRoot = join(here, '../../..')

function read(rel: string): string {
  return readFileSync(join(frontendRoot, rel), 'utf8')
}

const panel = read('src/features/characters/LanguagesToolsPanel.tsx')
const picker = read('src/features/characters/NameListPicker.tsx')
const layout = read('src/features/characters/minimalSheet/PlayDeskLayout.tsx')
const mobileCss = read('src/styles/22-mobile-shell.css')
const railCss = read('src/styles/21-ability-rail.css')

assert.doesNotMatch(panel, /Проверка инструментом/, 'tools are not repeated as roll buttons')
assert.match(panel, /readNameList\(tools\)/, 'tool list is unique before render')
assert.match(panel, /onActivate=\{onRollTool\}/, 'chip name rolls the tool check')
assert.match(picker, /tag-chip--split/, 'rollable chip keeps a separate remove control')
assert.match(layout, /acquireBodyScrollLock/, 'open panel locks page scroll')
assert.match(layout, /aria-modal="true"/, 'ownership panel is a modal dialog')

assert.match(railCss, /\.play-desk-drawer \{[\s\S]*?left:\s*0/, 'desktop drawer stays on the left')
assert.match(mobileCss, /@media \(max-width: 959px\) \{[\s\S]*\.play-desk-drawer \{[\s\S]*right:\s*0/, 'phone drawer enters from the right')
assert.match(mobileCss, /\.play-desk-drawer \{[\s\S]*z-index:\s*79/, 'phone drawer sits above Характеристики')
assert.match(mobileCss, /ownership-drawer-in/, 'phone drawer slides in once')
assert.match(mobileCss, /padding-bottom:\s*calc\(var\(--nav-h/, 'drawer content clears the bottom nav')
assert.match(mobileCss, /prefers-reduced-motion:\s*reduce/, 'reduced motion skips the slide')
assert.match(
  mobileCss,
  /body:has\(\.play-desk-drawer\) \.ui-toast \{[\s\S]*z-index:\s*82/,
  'tool roll toast stays above the phone ownership panel',
)

console.log('ownershipPhonePanel.selfcheck: ok')
