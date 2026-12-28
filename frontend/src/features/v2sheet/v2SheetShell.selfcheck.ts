/**
 * Этап 3.1: каркас и шапка листа v2.
 * Run: npm run selfcheck:v2-sheet
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const read = (path: string) => readFileSync(join(here, '../..', path), 'utf8')

const kitCss = read('styles/37-v2-sheet-kit.css')
const sheetCss = read('styles/38-v2-sheet.css')
for (const css of [kitCss, sheetCss]) assert.doesNotMatch(css, /!important/)

const index = read('index.css')
assert.match(index, /37-v2-sheet-kit\.css[\s\S]*38-v2-sheet\.css/)

assert.match(kitCss, /html\[data-v2\]\[data-theme="leaf-classic"\][\s\S]*--sheet-danger: #e07070/)
assert.match(sheetCss, /\.v2-shell--sheet\.v2-shell--mobile \.v2-shell__main \{\s*padding: 0;/)

const sources = [
  ...readdirSync(here)
    .filter((name) => /\.tsx?$/.test(name) && !name.includes('selfcheck'))
    .map((name) => readFileSync(join(here, name), 'utf8')),
  read('ui/v2/SheetKit.tsx'),
].join('\n')

assert.doesNotMatch(sources, /\bd20\b|Издание|(^|[\s«'"])ки([\s»'".]|$)/)
assert.match(sources, /'к20'/)
assert.match(sources, /Редакция/)

const toolbar = read('features/v2sheet/V2SheetToolbar.tsx')
for (const label of ['Бой', 'Исследование', 'Общение', 'Напарники', 'Умения']) {
  assert.ok(toolbar.includes(`label: '${label}'`), label)
}

const shell = read('features/v2shell/AppShell.tsx')
assert.match(shell, /sheet && shellMode === 'wide' \? 'rail' : shellMode/)
assert.match(read('features/characters/minimalSheet/useSheetEditorPart4.ts'), /model\.v2Sheet \? '\(min-width: 1024px\)'/)

const icons = readdirSync(join(here, '../../assets/v2/sheet'))
assert.ok(icons.length >= 16)
for (const icon of icons) assert.match(read(`assets/v2/sheet/${icon}`), /<svg[^>]*width=/)

console.log('v2SheetShell selfcheck ok')
