/**
 * Этап 3: лист под data-v2.
 * Run: npm run selfcheck:v2-sheet
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../..')

const indexCss = readFileSync(join(root, 'index.css'), 'utf8')
assert.match(indexCss, /37-v2-play-desk\.css/)
assert.match(indexCss, /38-v2-sheet-compact\.css/)

const deskCss = readFileSync(join(root, 'styles/37-v2-play-desk.css'), 'utf8')
assert.match(deskCss, /v2-shell--desk/)
assert.match(deskCss, /\.play-desk/)
assert.match(deskCss, /ui-dice-fab/)

const detail = readFileSync(join(root, 'pages/CharacterDetailPage.tsx'), 'utf8')
assert.match(detail, /V2SheetShell/)
assert.match(detail, /isV2Enabled/)
assert.match(detail, /sheetDiceOpen/)

const editor = readFileSync(join(root, 'features/characters/MinimalSheetEditor.tsx'), 'utf8')
assert.match(editor, /V2PlayDeskLayout/)

const v2col = readFileSync(join(here, '../v2sheet/V2AbilitySkillsColumn.tsx'), 'utf8')
assert.match(v2col, /v2-sheet-ability-rail/)

const shell = readFileSync(join(here, 'V2SheetShell.tsx'), 'utf8')
assert.match(shell, /showDice/)
assert.match(shell, /desk/)

const appShell = readFileSync(join(here, 'AppShell.tsx'), 'utf8')
assert.match(appShell, /v2-shell--desk/)
assert.match(appShell, /showDice/)

const tabBar = readFileSync(join(root, 'ui/TabBar.tsx'), 'utf8')
assert.match(tabBar, /hideDice/)

const sheetUi = readFileSync(join(root, 'ui/sheet/AbilityStatTile.tsx'), 'utf8')
assert.match(sheetUi, /ui-sheet-ability/)

console.log('v2Sheet.selfcheck: ok')