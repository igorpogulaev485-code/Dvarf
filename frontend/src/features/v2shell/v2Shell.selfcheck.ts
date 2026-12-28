/**
 * Этап 1: брейкпоинты оболочки v2 и эталон к20.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/v2shell/v2Shell.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { shellModeFromWidth } from './useShellMode'
import { CLASS_ARTS, resolveClassSymbolId } from '../../ui/ClassArt'
import { getClassSymbolInner } from '../../ui/classSpriteSymbols'
import { BG_SWATCHES } from '../../ui/AppearanceBgSwatch'

assert.equal(shellModeFromWidth(1440), 'wide')
assert.equal(shellModeFromWidth(1280), 'rail')
assert.equal(shellModeFromWidth(1024), 'rail')
assert.equal(shellModeFromWidth(1023), 'tablet')
assert.equal(shellModeFromWidth(768), 'tablet')
assert.equal(shellModeFromWidth(767), 'phone')
assert.equal(shellModeFromWidth(390), 'phone')

const here = dirname(fileURLToPath(import.meta.url))
const approved = readFileSync(join(here, '../../styles/33-v2-approved.css'), 'utf8')
assert.match(approved, /width:\s*52px/)
assert.match(approved, /border-radius:\s*50%/)
assert.match(approved, /top:\s*-10px/)
assert.match(approved, /right:\s*22px/)

const glyph = readFileSync(join(here, '../../ui/v2/k20Glyph.tsx'), 'utf8')
assert.match(glyph, /viewBox="0 0 32 32"/)
assert.match(glyph, /M16 2\.2 28\.5 9v14L16 29\.8/)

const tokens = readFileSync(join(here, '../../styles/32-v2-foundations.css'), 'utf8')
assert.match(tokens, /--bg: #f7f2e4/)
assert.match(tokens, /--bg: #0a0a0a/)
assert.match(tokens, /--swatch-accent-foliage: #4e5d34/)
assert.match(tokens, /--classic-paper-bg/)
assert.match(tokens, /Source Serif 4/)
assert.match(tokens, /Marck Script/)

const indexCss = readFileSync(join(here, '../../index.css'), 'utf8')
assert.match(indexCss, /32-v2-foundations\.css/)
assert.match(indexCss, /26-lobby-hub-lock\.css/)
assert.match(indexCss, /36-v2-pages\.css/)

const flag = readFileSync(join(here, 'v2Flag.ts'), 'utf8')
assert.match(flag, /dvarf\.v2/)
assert.match(flag, /v2.*1/)

const appearance = readFileSync(join(here, 'v2Appearance.ts'), 'utf8')
assert.match(appearance, /tablichnaya/)
assert.match(appearance, /leaf-classic/)
assert.match(appearance, /bgDark/)
assert.match(appearance, /appearance_theme/)
assert.match(appearance, /persistV2AppearanceToAccount/)

const pagesCss = readFileSync(join(here, '../../styles/36-v2-pages.css'), 'utf8')
assert.match(pagesCss, /data-font="tablichnaya"/)
assert.match(pagesCss, /\.v2-bg-row \{[^}]*repeat\(6,/)
assert.match(pagesCss, /v2-survey-preview__name/)
assert.doesNotMatch(pagesCss, /\.ui-button[^{]*\{[^}]*width:\s*100%/)

const surveySrc = readFileSync(join(here, 'V2AppearanceSurvey.tsx'), 'utf8')
assert.match(surveySrc, /v2-survey-preview__name/)
assert.match(surveySrc, /v2-survey-preview__meta/)

const shellCss = readFileSync(join(here, '../../styles/35-v2-shell.css'), 'utf8')
assert.match(shellCss, /\.v2-shell--mobile \{[\s\S]*grid-template-rows:\s*minmax\(0, 1fr\) auto/)
assert.match(shellCss, /\.v2-shell--mobile \.v2-shell__main \{[\s\S]*overflow-y:\s*auto/)

const app = readFileSync(join(here, '../../App.tsx'), 'utf8')
assert.match(app, /path="\/register"/)
assert.match(app, /V2CharactersPage/)
assert.match(app, /isV2Enabled/)

const read = (rel: string) => readFileSync(join(here, '../..', rel), 'utf8')

for (const file of ['32-v2-foundations', '33-v2-approved', '34-v2-kit', '34b-v2-shell-kit', '35-v2-shell', '36-v2-pages']) {
  assert.doesNotMatch(read(`styles/${file}.css`), /!important/, file)
}

const shell = read('styles/35-v2-shell.css')
assert.match(shell, /\.v2-shell--rail \{\s*grid-template-columns: var\(--sidebar-rail, 72px\)/)
assert.match(shell, /\.v2-shell--phone \.v2-shell__grid/)
assert.match(shell, /\.v2-shell--tablet \.v2-shell__grid[\s\S]*?repeat\(2,/)
assert.doesNotMatch(read('ui/Brand.tsx'), /К20/)
assert.match(read('features/v2shell/AppShell.tsx'), /<DiceFab placement="float"/)
assert.match(read('ui/TabBar.tsx'), /<DiceFab placement="tab"/)

const sprite = read('assets/classes-sprite.svg')
const symbols = [...sprite.matchAll(/<symbol id="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/g)]
assert.equal(symbols.length, 13)
assert.equal(CLASS_ARTS.length, 13)
for (const [, id, body] of symbols) {
  assert.equal(getClassSymbolInner(id), body.trim(), id)
}
for (const art of CLASS_ARTS) {
  assert.equal(resolveClassSymbolId(art.name), art.id)
  assert.equal(resolveClassSymbolId(art.id.replace('cls-', '')), art.id)
}

assert.match(read('styles/34-v2-kit.css'), /\.ui-class-art__svg \* \{\s*vector-effect: non-scaling-stroke/)

assert.equal(BG_SWATCHES.length, 12)
for (const swatch of BG_SWATCHES) {
  assert.equal(swatch.token, `var(--swatch-bg-${swatch.id})`)
  assert.match(tokens, new RegExp(`--swatch-bg-${swatch.id}: #`))
}

const preview = read('pages/V2KitPreviewPage.tsx')
assert.doesNotMatch(preview, /Сетка каркаса/)
assert.match(preview, /variant="secondary" size="sm">\s*Добавить/)

assert.match(read('pages/v2/V2CharactersPage.tsx'), /<CharacterTile/)
assert.match(read('pages/v2/V2CharactersPage.tsx'), /classNameForArt=\{character\.class_name\}/)
assert.match(read('features/v2shell/V2AuthOverlay.tsx'), /<OAuthButton provider="yandex"/)
assert.match(read('features/v2shell/V2AuthOverlay.tsx'), /правовой информации/)
assert.match(read('pages/v2/V2SitePage.tsx'), /Пока куются врата/)
assert.match(app, /LazyV2LobbiesPage/)
assert.match(app, /path="\*" element=\{<V2Switch v2=\{<V2NotFoundPage \/>/)

console.log('v2Shell.selfcheck: ok')
