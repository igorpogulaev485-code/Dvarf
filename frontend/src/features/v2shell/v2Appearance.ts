/** Оформление v2: L3/I2, подложка, акцент, шрифт. Аккаунт — источник правды, localStorage — кэш. */

import {
  ACCENT_SWATCHES,
  type AppearanceAccentId,
} from '../../ui/AppearanceAccentSwatch'
import {
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
  type AppearanceBgId,
} from '../../ui/AppearanceBgSwatch'
import { updateMe, type User } from '../../shared/api/auth'
import { getAccessToken } from '../../shared/api/client'
import type { AbilityColorsMode, ThemeId } from '../../shared/theme/accountAppearance'

export type V2ThemeId = 'light-designer3' | 'leaf-classic'
export type V2FontId = 'antiqua' | 'grotesk' | 'ustav' | 'pischaya' | 'rukopis' | 'tablichnaya'

export type V2Appearance = {
  theme: V2ThemeId
  bgLight: AppearanceBgId
  bgDark: AppearanceBgId
  accent: AppearanceAccentId
  font: V2FontId
  abilityColors: AbilityColorsMode
}

export const FONT_PAIRS: {
  id: V2FontId
  name: string
  display: string
  ui: string
}[] = [
  { id: 'antiqua', name: 'Антиква', display: 'Source Serif 4', ui: 'IBM Plex Sans' },
  { id: 'grotesk', name: 'Гротеск', display: 'Source Sans 3', ui: 'IBM Plex Sans' },
  { id: 'ustav', name: 'Устав', display: 'Yeseva One', ui: 'IBM Plex Sans' },
  { id: 'pischaya', name: 'Писчая', display: 'Literata', ui: 'IBM Plex Sans' },
  { id: 'rukopis', name: 'Рукописная', display: 'Caveat', ui: 'IBM Plex Sans' },
  { id: 'tablichnaya', name: 'Табличная', display: 'IBM Plex Sans', ui: 'IBM Plex Mono' },
]

export const DEFAULT_V2_APPEARANCE: V2Appearance = {
  theme: 'light-designer3',
  bgLight: 'parchment',
  bgDark: 'ink',
  accent: 'foliage',
  font: 'antiqua',
  abilityColors: 'identity',
}

const CACHE_KEY = 'dvarf.v2Appearance.v1'
const SURVEY_KEY = 'dvarf.v2AppearanceSurvey.v1'

const LIGHT_IDS = new Set(LIGHT_BG_SWATCHES.map((item) => item.id))
const DARK_IDS = new Set(DARK_BG_SWATCHES.map((item) => item.id))
const ACCENT_IDS = new Set(ACCENT_SWATCHES.map((item) => item.id))
const FONT_IDS = new Set(FONT_PAIRS.map((item) => item.id))

export const ACCENT_TO_THEME: Record<AppearanceAccentId, ThemeId> = {
  copper: 'str',
  foliage: 'wis',
  bordeaux: 'cha',
  ink: 'int',
  cobalt: 'dex',
  ochre: 'con',
}

export const THEME_TO_ACCENT: Record<ThemeId, AppearanceAccentId> = {
  str: 'copper',
  wis: 'foliage',
  cha: 'bordeaux',
  int: 'ink',
  dex: 'cobalt',
  con: 'ochre',
}

function isTheme(value: unknown): value is V2ThemeId {
  return value === 'light-designer3' || value === 'leaf-classic'
}

function isFont(value: unknown): value is V2FontId {
  return typeof value === 'string' && FONT_IDS.has(value as V2FontId)
}

export function normalizeV2Appearance(partial: Partial<V2Appearance> | null | undefined): V2Appearance {
  const theme = isTheme(partial?.theme) ? partial.theme : DEFAULT_V2_APPEARANCE.theme
  const bgLight =
    partial?.bgLight && LIGHT_IDS.has(partial.bgLight) ? partial.bgLight : DEFAULT_V2_APPEARANCE.bgLight
  const bgDark =
    partial?.bgDark && DARK_IDS.has(partial.bgDark) ? partial.bgDark : DEFAULT_V2_APPEARANCE.bgDark
  const accent =
    partial?.accent && ACCENT_IDS.has(partial.accent) ? partial.accent : DEFAULT_V2_APPEARANCE.accent
  const font = isFont(partial?.font) ? partial.font : DEFAULT_V2_APPEARANCE.font
  const abilityColors =
    partial?.abilityColors === 'theme' || partial?.abilityColors === 'identity'
      ? partial.abilityColors
      : DEFAULT_V2_APPEARANCE.abilityColors
  return { theme, bgLight, bgDark, accent, font, abilityColors }
}

export function readV2Appearance(): V2Appearance {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return { ...DEFAULT_V2_APPEARANCE }
    return normalizeV2Appearance(JSON.parse(raw) as Partial<V2Appearance>)
  } catch {
    return { ...DEFAULT_V2_APPEARANCE }
  }
}

export function saveV2Appearance(next: V2Appearance): void {
  const normalized = normalizeV2Appearance(next)
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(normalized))
  } catch {
    /* ignore */
  }
  applyV2Appearance(normalized)
}

export function currentBg(appearance: V2Appearance): AppearanceBgId {
  return appearance.theme === 'leaf-classic' ? appearance.bgDark : appearance.bgLight
}

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=IBM+Plex+Mono:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Literata:opsz,wght@7..72,600;7..72,700&family=Source+Sans+3:wght@600;700&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&family=Yeseva+One&display=swap'

export function ensureV2Fonts(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById('v2-font-pairs')) return
  const link = document.createElement('link')
  link.id = 'v2-font-pairs'
  link.rel = 'stylesheet'
  link.href = FONT_HREF
  document.head.appendChild(link)
}

export function applyV2Appearance(appearance: V2Appearance): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const next = normalizeV2Appearance(appearance)
  ensureV2Fonts()
  root.setAttribute('data-theme', next.theme)
  root.setAttribute('data-bg', currentBg(next))
  root.setAttribute('data-accent', next.accent)
  root.setAttribute('data-font', next.font)
  root.setAttribute('data-ability-colors', next.abilityColors)
}

export type SurveyState = 'pending' | 'later' | 'done'

export function readSurveyState(): SurveyState {
  try {
    const raw = localStorage.getItem(SURVEY_KEY)
    if (raw === 'later' || raw === 'done') return raw
    return 'pending'
  } catch {
    return 'pending'
  }
}

export function writeSurveyState(state: SurveyState): void {
  try {
    localStorage.setItem(SURVEY_KEY, state)
  } catch {
    /* ignore */
  }
}

function surveyFromUnknown(value: unknown): SurveyState | null {
  if (value === 'pending' || value === 'later' || value === 'done') return value
  return null
}

export function appearanceFromUser(user: User): V2Appearance {
  const cached = readV2Appearance()
  const accent =
    user.theme_id && user.theme_id in THEME_TO_ACCENT
      ? THEME_TO_ACCENT[user.theme_id]
      : cached.accent
  return normalizeV2Appearance({
    theme: user.appearance_theme ?? cached.theme,
    bgLight: user.appearance_bg_light ?? cached.bgLight,
    bgDark: user.appearance_bg_dark ?? cached.bgDark,
    accent,
    font: user.appearance_font ?? cached.font,
    abilityColors: user.ability_colors ?? cached.abilityColors,
  })
}

export function hydrateV2AppearanceFromUser(user: User): V2Appearance {
  const next = appearanceFromUser(user)
  saveV2Appearance(next)
  const survey = surveyFromUnknown(user.appearance_survey)
  if (survey) writeSurveyState(survey)
  return next
}

export async function persistV2AppearanceToAccount(
  appearance: V2Appearance,
  survey?: SurveyState,
): Promise<User | null> {
  const next = normalizeV2Appearance(appearance)
  saveV2Appearance(next)
  if (survey) writeSurveyState(survey)
  if (!getAccessToken()) return null
  return updateMe({
    theme_id: ACCENT_TO_THEME[next.accent],
    ability_colors: next.abilityColors,
    appearance_theme: next.theme,
    appearance_bg_light: next.bgLight,
    appearance_bg_dark: next.bgDark,
    appearance_font: next.font,
    ...(survey ? { appearance_survey: survey } : {}),
  })
}

export async function persistSurveyStateToAccount(state: SurveyState): Promise<void> {
  writeSurveyState(state)
  if (!getAccessToken()) return
  await updateMe({ appearance_survey: state })
}

const TOUR_KEY = 'dvarf.v2ShellTour.v1'

export function readShellTourDone(): boolean {
  try {
    return localStorage.getItem(TOUR_KEY) === '1'
  } catch {
    return false
  }
}

export function writeShellTourDone(done: boolean): void {
  try {
    if (done) localStorage.setItem(TOUR_KEY, '1')
    else localStorage.removeItem(TOUR_KEY)
  } catch {
    /* ignore */
  }
}
