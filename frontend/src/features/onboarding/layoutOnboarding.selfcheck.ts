/**
 * Classes 2014 wave — layout-onboarding slice.
 * Run: npx tsx --tsconfig tsconfig.app.json src/features/onboarding/layoutOnboarding.selfcheck.ts
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg)
}

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(join(here, rel), 'utf8')

const scrollRow = read('../../ui/ScrollRow.tsx')
assert(/SCROLL_ROW_END_SPACER_CAP_PX = 76/.test(scrollRow), 'hot/skills scroll end spacer clears chevron')

const coach = read('Coachmark.tsx')
assert(/bottomSafeBand/.test(coach), 'coachmark respects bottom nav / tablet band')
assert(/holeLowOnScreen/.test(coach), 'tour card flips above low anchors')

const hover = read('HoverTipCard.tsx')
assert(/isSceneTab/.test(hover), 'scene tab tips avoid covering stage')

const scene = read('SceneIntroCard.tsx')
assert(/sceneIntroAnchor/.test(scene), 'scene intro prefers tab anchor')
assert(/mobile-scene-nav__tab/.test(scene), 'mobile scene intro on bottom nav tab')

const mobileCss = readFileSync(
  join(here, '../../styles/22-mobile-shell.css'),
  'utf8',
)
assert(/mobile-vitals__tool--rest/.test(mobileCss), 'tablet rest label hook')

const attackCss = readFileSync(join(here, '../../styles/19-consumables-desk.css'), 'utf8')
assert(/max-width: 1360px/.test(attackCss), 'attack tools wrap before overlapping damage')

console.log('layoutOnboarding.selfcheck: ok')