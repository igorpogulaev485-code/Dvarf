/**
 * Этап 1: брейкпоинты оболочки v2 и эталон к20.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/v2shell/v2Shell.selfcheck.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { shellModeFromWidth, shellModeFromWidthForDesk } from './useShellMode'

assert.equal(shellModeFromWidth(1440), 'wide')
assert.equal(shellModeFromWidthForDesk(1440), 'rail')
assert.equal(shellModeFromWidthForDesk(1024), 'rail')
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
assert.match(pagesCss, /v2-char-card__hp-track/)
assert.match(pagesCss, /v2-survey-preview__name/)
assert.doesNotMatch(pagesCss, /\.ui-button[^{]*\{[^}]*width:\s*100%/)

const surveySrc = readFileSync(join(here, 'V2AppearanceSurvey.tsx'), 'utf8')
assert.match(surveySrc, /v2-survey-preview__name/)
assert.match(surveySrc, /v2-survey-preview__meta/)

const shellCss = readFileSync(join(here, '../../styles/35-v2-shell.css'), 'utf8')
assert.match(shellCss, /\.v2-shell--mobile \{[\s\S]*padding-bottom:\s*0/)
assert.match(
  shellCss,
  /\.v2-shell--mobile \.v2-shell__main \{[\s\S]*padding-bottom:\s*calc\(\s*64px/,
)
assert.match(shellCss, /\.v2-shell--mobile \.v2-shell__main \{[\s\S]*overflow-y:\s*auto/)
assert.match(shellCss, /\.v2-shell--mobile \.v2-shell__content \{[\s\S]*flex:\s*1 1 auto/)
assert.match(shellCss, /\.v2-shell--mobile \.v2-chars-stack \{[\s\S]*flex:\s*1 1 auto/)
assert.match(shellCss, /\.v2-shell--rail\.v2-shell--sidebar-expanded/)

const app = readFileSync(join(here, '../../App.tsx'), 'utf8')
assert.match(app, /path="\/register"/)
assert.match(app, /V2CharactersPage/)
assert.match(app, /isV2Enabled/)

console.log('v2Shell.selfcheck: ok')
