/**
 * Лобби: кнопка «Закрыть сессию» для мастера на открытых сессиях.
 * Selfcheck по исходникам — без рантайма.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const page = readFileSync(join(root, 'src/pages/LobbyDetailPage.tsx'), 'utf8')

assert.match(page, /closeSession/)
assert.match(page, /Закрыть сессию/)
assert.match(page, /closeConfirmOpen/)
assert.match(page, /canRun && !s\.closed_at/)
assert.match(page, /write_journal:\s*writeJournal/)
assert.match(page, /Записать итог в дневник/)
assert.match(page, /Закрытая сессия остаётся в истории лобби/)

console.log('lobbyCloseSession.selfcheck: ok')
