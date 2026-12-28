import { Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { AuthDebugPage } from './pages/AuthDebugPage'
import { CharactersPage } from './pages/CharactersPage'
import { ConsumablesTapGuardPreviewPage } from './pages/ConsumablesTapGuardPreviewPage'
import { DiceRollerPreviewPage } from './pages/DiceRollerPreviewPage'
import { RaceRollBonusesPreviewPage } from './pages/RaceRollBonusesPreviewPage'
import { DraconicHpPreviewPage } from './pages/DraconicHpPreviewPage'
import { LegalPage } from './pages/LegalPage'
import { ClassicBlankSheetPage } from './pages/ClassicBlankSheetPage'
import { ClassicSheetPreviewPage } from './pages/ClassicSheetPreviewPage'
import { OnboardingPreviewPage } from './pages/OnboardingPreviewPage'
import { QuackCreateSpellsPreviewPage } from './pages/QuackCreateSpellsPreviewPage'
import { QuackSpellPreviewPage } from './pages/QuackSpellPreviewPage'
import { Sc04LiveTablePreviewPage } from './pages/Sc04LiveTablePreviewPage'
import { Sc05GmToolbarPreviewPage } from './pages/Sc05GmToolbarPreviewPage'
import { UiKit03HeaderPreviewPage } from './pages/UiKit03HeaderPreviewPage'
import { UiKitEtalonPreviewPage } from './pages/UiKitEtalonPreviewPage'
import { V2KitPreviewPage } from './pages/V2KitPreviewPage'
import { V2SheetPreviewPage } from './pages/V2SheetPreviewPage'
import { V2AuthPage } from './pages/v2/V2AuthPage'
import { V2CabinetPage } from './pages/v2/V2CabinetPage'
import { V2CharactersPage } from './pages/v2/V2CharactersPage'
import { V2GuestLobbiesPage } from './pages/v2/V2GuestLobbiesPage'
import { V2LegalPage } from './pages/v2/V2LegalPage'
import { V2NotFoundPage } from './pages/v2/V2NotFoundPage'
import { V2SitePage } from './pages/v2/V2SitePage'
import { isV2Enabled } from './features/v2shell/v2Flag'
import { Wapi11PreviewPage } from './pages/Wapi11PreviewPage'
import { Wapi13PreviewPage } from './pages/Wapi13PreviewPage'
import { P24EditionPreviewPage } from './pages/P24EditionPreviewPage'
import { P24CoreRulesPreviewPage } from './pages/P24CoreRulesPreviewPage'
import { P24WeaponMasteryPreviewPage } from './pages/P24WeaponMasteryPreviewPage'
import { P24M02aClassesPreviewPage } from './pages/P24M02aClassesPreviewPage'
import { P24M02bSubclassesPreviewPage } from './pages/P24M02bSubclassesPreviewPage'
import { P24M02WizardPreviewPage } from './pages/P24M02WizardPreviewPage'
import { P24M04DeskCombatPreviewPage } from './pages/P24M04DeskCombatPreviewPage'
import { P24M06OpenPreviewPage } from './pages/P24M06OpenPreviewPage'
import { WorldImportHelpPage } from './pages/WorldImportHelpPage'
import { RequireAuth } from './shared/auth/RequireAuth'
import { getAccessToken } from './shared/api/client'
import { safeNextPath } from './shared/auth/nextPath'
import {
  LazyAdminPage,
  LazyCabinetPage,
  LazyCharacterDetailPage,
  LazyClassicSheetPage,
  LazyConfirmEmailPage,
  LazyCreateCharacterPage,
  LazyJoinLobbyPage,
  LazyLobbiesPage,
  LazyLobbyDetailPage,
  LazyResetPasswordPage,
  LazyRouteErrorBoundary,
  LazySessionDetailPage,
  LazySettingDetailPage,
  LazyV2LobbiesPage,
  LazyVerifyEmailPage,
} from './shared/lazy/routes'
import { AccountAppearanceSync } from './shared/theme/AccountAppearanceSync'
import { SessionTableSkeleton } from './features/lobby/SessionTableSkeleton'

function V2Switch({ v2, prod }: { v2: ReactNode; prod: ReactNode }) {
  useLocation()
  return isV2Enabled() ? v2 : prod
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** В v2 адрес персонажа с неверным id открывает «Страница не найдена». */
function CharacterRoute({ children }: { children: ReactNode }) {
  const { characterId = '' } = useParams<{ characterId: string }>()
  if (isV2Enabled() && !UUID_RE.test(characterId)) return <V2NotFoundPage />
  return <AuthLazy>{children}</AuthLazy>
}

function HomeRedirect() {
  if (isV2Enabled()) {
    return <Navigate to="/characters" replace />
  }
  return <Navigate to={getAccessToken() ? '/characters' : '/login'} replace />
}

function LoginRoute() {
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('next'))
  if (getAccessToken()) {
    return <Navigate to={next ?? '/characters'} replace />
  }
  if (isV2Enabled()) {
    return <V2AuthPage initialView="login" />
  }
  return <AuthDebugPage nextPath={next} />
}

function RegisterRoute() {
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('next'))
  if (getAccessToken()) {
    return <Navigate to={next ?? '/characters'} replace />
  }
  if (isV2Enabled()) {
    return <V2AuthPage initialView="register" />
  }
  return <AuthDebugPage nextPath={next} />
}

function LazyPage({
  children,
  fallback,
}: {
  children: ReactNode
  fallback?: ReactNode
}) {
  return (
    <LazyRouteErrorBoundary>
      <Suspense
        fallback={
          fallback ?? (
            <main className="page page--app">
              <p className="ui-text ui-text--muted">Загрузка экрана…</p>
            </main>
          )
        }
      >
        {children}
      </Suspense>
    </LazyRouteErrorBoundary>
  )
}

function AuthLazy({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <LazyPage>{children}</LazyPage>
    </RequireAuth>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AccountAppearanceSync />
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/legal" element={<V2Switch v2={<V2LegalPage />} prod={<LegalPage />} />} />
        <Route
          path="/site"
          element={<V2Switch v2={<V2SitePage />} prod={<Navigate to="/legal" replace />} />}
        />
        <Route path="/classic/blank" element={<ClassicBlankSheetPage />} />
        <Route path="/login" element={<LoginRoute />} />
        <Route path="/register" element={<RegisterRoute />} />
        {import.meta.env.DEV ? (
          <>
            <Route path="/dev/onboarding-preview" element={<OnboardingPreviewPage />} />
            <Route path="/dev/quack-spell-preview" element={<QuackSpellPreviewPage />} />
            <Route
              path="/dev/quack-create-spells-preview"
              element={<QuackCreateSpellsPreviewPage />}
            />
            <Route path="/dev/classic-sheet-preview" element={<ClassicSheetPreviewPage />} />
            <Route path="/dev/dice-roller-preview" element={<DiceRollerPreviewPage />} />
            <Route
              path="/dev/race-roll-bonuses-preview"
              element={<RaceRollBonusesPreviewPage />}
            />
            <Route path="/dev/draconic-hp-preview" element={<DraconicHpPreviewPage />} />
            <Route path="/dev/sc04-live-table-preview" element={<Sc04LiveTablePreviewPage />} />
            <Route path="/dev/sc05-gm-toolbar-preview" element={<Sc05GmToolbarPreviewPage />} />
            <Route path="/dev/ui-kit-etalon" element={<UiKitEtalonPreviewPage />} />
            <Route path="/dev/v2-kit" element={<V2KitPreviewPage />} />
            <Route path="/dev/v2-sheet-preview" element={<V2SheetPreviewPage />} />
            <Route path="/dev/uikit03-header-preview" element={<UiKit03HeaderPreviewPage />} />
            <Route path="/dev/wapi11-preview" element={<Wapi11PreviewPage />} />
            <Route path="/dev/wapi13-preview" element={<Wapi13PreviewPage />} />
            <Route path="/dev/p24-01-preview" element={<P24EditionPreviewPage />} />
            <Route path="/dev/p24-02-preview" element={<P24CoreRulesPreviewPage />} />
            <Route path="/dev/p24-m01-preview" element={<P24WeaponMasteryPreviewPage />} />
            <Route path="/dev/p24-m02a-preview" element={<P24M02aClassesPreviewPage />} />
            <Route path="/dev/p24-m02b-preview" element={<P24M02bSubclassesPreviewPage />} />
            <Route path="/dev/p24-m02-wizard-preview" element={<P24M02WizardPreviewPage />} />
            <Route path="/dev/p24-m04-preview" element={<P24M04DeskCombatPreviewPage />} />
            <Route path="/dev/p24-m06-preview" element={<P24M06OpenPreviewPage />} />
            <Route
              path="/dev/consumables-tap-guard"
              element={
                <LazyPage>
                  <ConsumablesTapGuardPreviewPage />
                </LazyPage>
              }
            />
          </>
        ) : null}
        <Route
          path="/reset-password"
          element={
            <LazyPage>
              <LazyResetPasswordPage />
            </LazyPage>
          }
        />
        <Route
          path="/confirm-email"
          element={
            <LazyPage>
              <LazyConfirmEmailPage />
            </LazyPage>
          }
        />
        <Route
          path="/verify-email"
          element={
            <LazyPage>
              <LazyVerifyEmailPage />
            </LazyPage>
          }
        />
        <Route
          path="/join"
          element={
            <LazyPage>
              <LazyJoinLobbyPage />
            </LazyPage>
          }
        />
        <Route
          path="/join/:code"
          element={
            <LazyPage>
              <LazyJoinLobbyPage />
            </LazyPage>
          }
        />
        <Route
          path="/characters"
          element={
            <V2Switch
              v2={<V2CharactersPage />}
              prod={
                <RequireAuth>
                  <CharactersPage />
                </RequireAuth>
              }
            />
          }
        />
        <Route
          path="/characters/create"
          element={
            <AuthLazy>
              <LazyCreateCharacterPage />
            </AuthLazy>
          }
        />
        <Route
          path="/characters/create-2024"
          element={
            <Navigate to="/characters/create?edition=2024&preview=1" replace />
          }
        />
        <Route
          path="/characters/create/:characterId"
          element={
            <CharacterRoute>
              <LazyCreateCharacterPage />
            </CharacterRoute>
          }
        />
        {/* classic BEFORE :characterId — explicit path must win over the interactive sheet */}
        <Route
          path="/characters/:characterId/classic"
          element={
            <CharacterRoute>
              <LazyClassicSheetPage />
            </CharacterRoute>
          }
        />
        <Route
          path="/characters/:characterId"
          element={
            <CharacterRoute>
              <LazyCharacterDetailPage />
            </CharacterRoute>
          }
        />
        <Route
          path="/lobbies"
          element={
            <V2Switch
              v2={
                getAccessToken() ? (
                  <AuthLazy>
                    <LazyV2LobbiesPage />
                  </AuthLazy>
                ) : (
                  <V2GuestLobbiesPage />
                )
              }
              prod={
                <AuthLazy>
                  <LazyLobbiesPage />
                </AuthLazy>
              }
            />
          }
        />
        <Route
          path="/lobbies/:lobbyId"
          element={
            <AuthLazy>
              <LazyLobbyDetailPage />
            </AuthLazy>
          }
        />
        <Route
          path="/settings/:settingId"
          element={
            <AuthLazy>
              <LazySettingDetailPage />
            </AuthLazy>
          }
        />
        <Route
          path="/sessions/:sessionId"
          element={
            <RequireAuth>
              <LazyPage fallback={<SessionTableSkeleton />}>
                <LazySessionDetailPage />
              </LazyPage>
            </RequireAuth>
          }
        />
        <Route
          path="/cabinet"
          element={
            <V2Switch
              v2={<V2CabinetPage />}
              prod={
                <AuthLazy>
                  <LazyCabinetPage />
                </AuthLazy>
              }
            />
          }
        />
        <Route
          path="/admin"
          element={
            <AuthLazy>
              <LazyAdminPage />
            </AuthLazy>
          }
        />
        <Route
          path="/admin/:section"
          element={
            <AuthLazy>
              <LazyAdminPage />
            </AuthLazy>
          }
        />
        <Route
          path="/help/world-import"
          element={
            <RequireAuth>
              <WorldImportHelpPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<V2Switch v2={<V2NotFoundPage />} prod={<HomeRedirect />} />} />
      </Routes>
    </BrowserRouter>
  )
}
