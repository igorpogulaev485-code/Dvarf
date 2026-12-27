/**
 * Этап 4: мастер создания под data-v2.
 * Run: npm run selfcheck:v2-create
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../..')

const indexCss = readFileSync(join(root, 'index.css'), 'utf8')
assert.match(indexCss, /41-v2-create\.css/)
assert.match(indexCss, /42-v2-create-shell\.css/)
assert.match(indexCss, /26-lobby-hub-lock\.css/)

const createCss = readFileSync(join(root, 'styles/41-v2-create.css'), 'utf8')
assert.match(createCss, /v2-shell--create/)
assert.match(createCss, /leaf-classic/)
assert.match(createCss, /max-width:\s*767px/)
assert.match(createCss, /min-width:\s*768px/)
assert.doesNotMatch(createCss, /\.ui-button[^{]*\{[^}]*height:\s*\d+px/)

const kit = readFileSync(join(root, 'styles/34-v2-kit.css'), 'utf8')
assert.match(kit, /ui-wizard-step-pill/)

const pill = readFileSync(join(root, 'ui/WizardStepPill.tsx'), 'utf8')
assert.match(pill, /WizardStepPill/)

const shell = readFileSync(join(here, 'V2CreateShell.tsx'), 'utf8')
assert.match(shell, /hideHeader/)
assert.match(shell, /hideLegal/)
assert.match(shell, /showCreate=\{false\}/)
assert.match(shell, /create/)

const app = readFileSync(join(root, 'App.tsx'), 'utf8')
assert.match(app, /V2CreateShell/)
assert.match(app, /CreateRoute/)

const appShell = readFileSync(join(here, 'AppShell.tsx'), 'utf8')
assert.match(appShell, /create && rawMode === 'rail' \? 'wide'/)

const pipeline = [
  readFileSync(join(root, 'features/createPipeline/CreatePipelineShell.tsx'), 'utf8'),
  readFileSync(join(root, 'features/createPipeline/V2CreateWizardShell.tsx'), 'utf8'),
].join('\n')
assert.match(pipeline, /WizardStepPill/)
assert.match(pipeline, /ui-wizard-step-pill--active/)
assert.match(pipeline, /inline: 'center'/)
assert.match(pipeline, /V2CreateWizardShell/)
const shellCss = readFileSync(join(root, 'styles/42-v2-create-shell.css'), 'utf8')
assert.match(shellCss, /v2-create__footer/)
assert.match(shellCss, /scroll-padding-bottom/)
assert.match(shellCss, /padding-bottom:\s*16px/)
assert.match(shellCss, /v2-create__subtitle \{\s*display:\s*block/)
assert.match(shellCss, /padding-right:\s*36px/)
assert.match(shellCss, /v2-create__footer-left \.ui-button--ghost/)
assert.match(shellCss, /v2-create__topbar \.ui-button--ghost/)
assert.match(shellCss, /minmax\(268px,\s*280px\)/)
assert.doesNotMatch(shellCss, /v2-create__subtitle \{\s*display:\s*none/)
assert.doesNotMatch(shellCss, /!important/)

const copy = readFileSync(join(root, 'features/createPipeline/createV2Copy.ts'), 'utf8')
assert.match(copy, /Правила \$\{edition\} года/)
assert.match(copy, /Редакция фиксируется/)
assert.doesNotMatch(copy, /Издание/)
assert.doesNotMatch(copy, /\bd20\b/)

const page2014 = readFileSync(join(root, 'pages/CreateCharacterPage.tsx'), 'utf8')
assert.match(page2014, /createV2EditionLabel\('2014'/)
assert.match(page2014, /CREATE_PIPELINE_STEPS|visiblePipelineSteps/)
assert.match(page2014, /isV2Enabled\(\) \|\| onboarding.showCreateHints/)

const page2024 = readFileSync(join(root, 'pages/CreateCharacter2024Page.tsx'), 'utf8')
assert.match(page2024, /createV2EditionLabel\('2024'/)
assert.match(page2024, /CREATE_2024_STEP_HINTS/)
assert.match(page2024, /Вид → черта\* → предыстория → класс → характеристики → прокачка/)
assert.match(page2014, /Раса → черта\* → предыстория → класс → характеристики → прокачка/)
assert.match(page2014, /variant=\{isV2Enabled\(\) \? 'secondary' : 'primary'\}/)
assert.match(createCss, /height:\s*100dvh/)
assert.match(createCss, /onboarding-step-hint/)
assert.match(createCss, /create-pipeline__array-chips/)
assert.match(createCss, /create-pipeline__ability-summary/)
assert.match(page2014, /← К списку классов/)
assert.match(page2014, /createV2Inline \? 'race'/)
assert.match(page2024, /detailPrimary = true/)
assert.match(page2024, /resetCreateDetailScroll/)
assert.match(page2024, /step !== 'species'/)
assert.match(page2024, /← К списку видов/)
assert.match(createCss, /min-width:\s*1024px[\s\S]*create-pipeline__array-chips[\s\S]*repeat\(6,\s*minmax\(28px,\s*1fr\)\)/)
assert.match(createCss, /minmax\(204px,\s*1fr\)/)
assert.match(createCss, /minmax\(132px,\s*max-content\) minmax\(0,\s*1fr\) max-content/)
assert.match(pipeline, /useFitWholeDetailViewport/)
assert.match(createCss, /create-pipeline__ability-bonus \{\s*display:\s*block;\s*white-space:\s*nowrap/)
assert.match(createCss, /create-2024__mastery \{\s*margin-top:\s*48px/)
assert.match(createCss, /:has\(\.create-2024__identity\)[\s\S]*grid-template-rows:\s*minmax\(292px,\s*302px\) minmax\(248px,\s*1fr\)/)
assert.match(createCss, /create-pipeline__name-row/)
assert.match(createCss, /sheet-chip\.is-on/)
assert.match(createCss, /grid-template-rows:\s*minmax\(256px,\s*270px\) minmax\(0,\s*1fr\)/)
assert.doesNotMatch(createCss, /!important/)
assert.match(createCss, /create-pipeline--detail-primary \.create-pipeline__body/)
assert.match(createCss, /p24-m03-step/)
assert.match(createCss, /create-pipeline__catalog-list/)
assert.match(createCss, /ui-button--primary/)
assert.match(createCss, /v2-shell--create \.sheet-chip\.is-on/)
assert.match(createCss, /max-width:\s*492px/)
assert.match(
  createCss,
  /min-width:\s*768px[\s\S]*page--create-2024 \.create-pipeline__subtitle \{\s*display:\s*block/,
)
assert.match(createCss, /background:\s*var\(--accent-soft\)/)
assert.match(createCss, /create-2024__identity/)
assert.match(createCss, /white-space:\s*nowrap/)
assert.match(createCss, /v2-shell--mobile\) \.ui-toast/)
assert.match(createCss, /create-pipeline__detail-head/)
assert.match(createCss, /scroll-padding-top/)
assert.match(createCss, /page--create-2024/)
assert.match(createCss, /play-select/)
assert.doesNotMatch(createCss, /grid-template-columns:\s*repeat\(3/)
assert.match(page2024, /page--create-2024/)
assert.match(page2024, /showCardSource=\{!isV2Enabled\(\)\}/)
assert.match(page2024, /onboardingReady: true/)
const sheetPage = readFileSync(join(root, 'pages/CharacterDetailPage.tsx'), 'utf8')
assert.match(sheetPage, /initialState\?\.toast && !initialState\?\.onboardingReady/)
assert.match(sheetPage, /onboarding\.showReadyBridge \? null/)
assert.match(createCss, /p24-m03-step-spells/)
assert.match(createCss, /v2-shell--create\) \.ui-dialog-backdrop/)
assert.match(createCss, /grid-template-areas:\s*"label final"/)
assert.match(createCss, /-webkit-line-clamp:\s*2/)

const phone = readFileSync(join(root, 'features/createPipeline2024/useIsPhone.ts'), 'utf8')
assert.match(phone, /CREATE_PIPELINE_PHONE_QUERY_V2/)

console.log('v2Create.selfcheck: ok')
