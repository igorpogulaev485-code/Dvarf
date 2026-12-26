/**
 * U-29: language +N chip opens DetailsMenu instead of the ownership editor.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/characters/ownershipSummary.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../../..')
const read = (rel: string) => readFileSync(join(root, rel), 'utf8')

const summary = read('src/features/characters/OwnershipSummary.tsx')

assert.match(summary, /data-own-more/)
assert.match(summary, /openEditorUnlessMoreMenu/)
assert.match(summary, /closest\('\[data-own-more\]'\)/)
assert.match(summary, /onClick=\{openEditorUnlessMoreMenu\}/)
assert.match(summary, /DetailsMenu[\s\S]*onClick=\{\(event\) => event\.stopPropagation\(\)\}/)
assert.match(summary, /onPointerDown=\{\(event\) => event\.stopPropagation\(\)\}/)

console.log('ownershipSummary.selfcheck: ok')