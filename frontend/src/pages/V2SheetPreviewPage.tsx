/**
 * DEV-only: лист Play Desk под v2 для скринов Этапа 3 (без API).
 * /dev/v2-sheet-preview?edition=2014|2024&theme=light-designer3|leaf-classic&w=1440|1024|768|390
 */
import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MinimalSheetEditor } from '../features/characters/MinimalSheetEditor'
import { DiceRollerHost } from '../features/diceRoller'
import { V2SheetShell } from '../features/v2shell/V2SheetShell'
import { V2SheetChromeActions } from '../features/v2shell/V2SheetChromeActions'
import { sampleQuackClassicCharacter } from '../features/classicSheet/sampleClassicCharacter'
import type { CharacterDetail } from '../shared/api/characters'
import type { ShellMode } from '../features/v2shell/useShellMode'
import { bootstrapAccountAppearance } from '../shared/theme/accountAppearance'

function parseMode(raw: string | null): ShellMode | undefined {
  if (raw === '1440') return 'wide'
  if (raw === '1024') return 'rail'
  if (raw === '768') return 'tablet'
  if (raw === '390') return 'phone'
  return undefined
}

function fixture(edition: '2014' | '2024'): CharacterDetail {
  const base = sampleQuackClassicCharacter
  if (edition === '2014') return base
  return {
    ...base,
    id: 'preview-v2-sheet-2024',
    rules_edition: '2024',
    sheet: {
      ...base.sheet,
      combat: {
        ...((base.sheet?.combat as Record<string, unknown>) ?? {}),
        heroic_inspiration: true,
      },
    },
  }
}

export function V2SheetPreviewPage() {
  const [params] = useSearchParams()
  const edition = params.get('edition') === '2024' ? '2024' : '2014'
  const theme = params.get('theme') === 'leaf-classic' ? 'leaf-classic' : 'light-designer3'
  const v2 = params.get('v2') !== '0'
  const forced = parseMode(params.get('w'))
  const character = useMemo(() => fixture(edition), [edition])

  useEffect(() => {
    const root = document.documentElement
    if (v2) {
      root.setAttribute('data-v2', '')
    } else {
      root.removeAttribute('data-v2')
    }
    root.setAttribute('data-theme', theme)
    root.setAttribute('data-bg', theme === 'leaf-classic' ? 'ink' : 'parchment')
    root.setAttribute('data-accent', 'foliage')
    if (forced && typeof window !== 'undefined') {
      const w =
        forced === 'wide' ? 1440 : forced === 'rail' ? 1024 : forced === 'tablet' ? 768 : 390
      root.setAttribute('data-width', forced === 'phone' || forced === 'tablet' ? forced : 'desktop')
      void w
    }
    return () => {
      root.removeAttribute('data-v2')
      bootstrapAccountAppearance()
    }
  }, [theme, v2, forced])

  const inner = (
    <div data-testid="v2-sheet-preview" data-edition={edition}>
      {v2 ? (
        <V2SheetChromeActions
          classicLabel={edition === '2024' ? 'Классический лист 2024' : 'Классический лист 2014'}
          onClassic={() => undefined}
          onLobby={() => undefined}
        />
      ) : null}
      <MinimalSheetEditor
        key={`${edition}-${v2}`}
        character={character}
        showOnboardingChecklist={false}
        showValueTips={false}
        sceneIntroEnabled={false}
        onSaved={() => undefined}
        onToast={() => undefined}
      />
      <DiceRollerHost characterId={character.id} />
    </div>
  )

  if (!v2) {
    return (
      <main className="page page--app" style={{ padding: 12 }}>
        {inner}
      </main>
    )
  }

  return (
    <V2SheetShell
      title={character.name}
      subtitle={`Редакция ${edition}`}
      forceMode={forced}
    >
      {inner}
    </V2SheetShell>
  )
}