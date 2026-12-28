/**
 * /dev/v2-kit — витрина Этапа 1: токены L3/I2, атомы кита и AppShell.
 * Только import.meta.env.DEV. Прод-разделы сюда не переключаются.
 */
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AppShell } from '../features/v2shell/AppShell'
import { useShellMode, type ShellMode } from '../features/v2shell/useShellMode'
import { V2KitBoard } from '../features/v2shell/V2KitBoard'
import { type AppearanceAccentId } from '../ui/AppearanceAccentSwatch'
import {
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
  type AppearanceBgId,
} from '../ui/AppearanceBgSwatch'
import { BottomSheet } from '../ui/BottomSheet'
import { Button } from '../ui/Button'
import { CharacterTile } from '../ui/CharacterTile'
import { Dialog } from '../ui/Dialog'
import { EmptyState } from '../ui/EmptyState'
import { bootstrapAccountAppearance } from '../shared/theme/accountAppearance'

const THEMES = [
  { id: 'light-designer3', label: 'L3 Пергамент' },
  { id: 'leaf-classic', label: 'I2 Чернила' },
] as const

const DEMO_CHARACTERS = [
  { name: 'Даррак Железный Кулак', race: 'Дварф', cls: 'Жрец', level: 3, edition: 2014, hp: 27 },
  { name: 'Ульфар Айронфист', race: 'Человек', cls: 'Паладин', level: 5, edition: 2024, hp: 44 },
  { name: 'Криган', race: 'Эльф', cls: 'Друид', level: 4, edition: 2014, hp: 31 },
  { name: 'Эндор', race: 'Полурослик', cls: 'Плут', level: 2, edition: 2024, hp: 15 },
  { name: 'Элара', race: 'Эльф', cls: 'Волшебник', level: 6, edition: 2024, hp: 32 },
  { name: 'Торгрим', race: 'Дварф', cls: 'Варвар', level: 7, edition: 2014, hp: 75 },
  { name: 'Лира', race: 'Тифлинг', cls: 'Бард', level: 3, edition: 2024, hp: 21 },
  { name: 'Борин', race: 'Гном', cls: 'Изобретатель', level: 5, edition: 2014, hp: 38 },
  { name: 'Кей', race: 'Человек', cls: 'Монах', level: 4, edition: 2014, hp: 27 },
  { name: 'Сильвана', race: 'Эльф', cls: 'Следопыт', level: 8, edition: 2024, hp: 60 },
  { name: 'Морвейн', race: 'Тифлинг', cls: 'Колдун', level: 5, edition: 2014, hp: 33 },
  { name: 'Рагнар', race: 'Орк', cls: 'Воин', level: 9, edition: 2024, hp: 85 },
  { name: 'Игнис', race: 'Драконорождённый', cls: 'Чародей', level: 6, edition: 2014, hp: 38 },
]

function parseMode(raw: string | null): ShellMode | undefined {
  if (raw === '1440') return 'wide'
  if (raw === '1024') return 'rail'
  if (raw === '768') return 'tablet'
  if (raw === '390') return 'phone'
  return undefined
}

export function V2KitPreviewPage() {
  const [params, setParams] = useSearchParams()
  const theme = params.get('theme') === 'leaf-classic' ? 'leaf-classic' : 'light-designer3'
  const view = params.get('view') === 'kit' ? 'kit' : 'shell'
  const chrome = params.get('chrome') !== '0'
  const forced = parseMode(params.get('w'))
  const mode = useShellMode(forced)
  const dark = theme === 'leaf-classic'
  const themeBgs = dark ? DARK_BG_SWATCHES : LIGHT_BG_SWATCHES
  const [pickedBg, setPickedBg] = useState<AppearanceBgId | null>(null)
  const bg: AppearanceBgId =
    pickedBg && themeBgs.some((item) => item.id === pickedBg)
      ? pickedBg
      : dark
        ? 'ink'
        : 'parchment'
  const [accent, setAccent] = useState<AppearanceAccentId>('foliage')
  const [diceOpen, setDiceOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [nav, setNav] = useState<'characters' | 'lobbies' | 'site'>('characters')

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-v2', '')
    root.setAttribute('data-theme', theme)
    root.setAttribute('data-bg', bg)
    root.setAttribute('data-accent', accent)
    return () => {
      root.removeAttribute('data-v2')
      root.removeAttribute('data-bg')
      root.removeAttribute('data-accent')
      bootstrapAccountAppearance()
    }
  }, [theme, bg, accent])

  function patch(next: Record<string, string>) {
    const copy = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => copy.set(k, v))
    setParams(copy, { replace: true })
  }

  return (
    <>
      <AppShell
        title={view === 'kit' ? 'UI-кит v2' : 'Мои персонажи'}
        subtitle={
          view === 'kit'
            ? `Этап 1 · ${dark ? 'I2' : 'L3'} · ${mode}`
            : 'Листы 2014 и 2024 — всё в одном месте'
        }
        userName="Игорь Погуляев"
        activeNav={nav}
        diceOpen={diceOpen}
        forceMode={forced}
        onNavigate={(id) => {
          if (id === 'cabinet') return
          setNav(id)
        }}
        onDice={() => setDiceOpen((v) => !v)}
        onCreate={() => undefined}
      >
        {chrome ? (
          <div className="v2-kit-toolbar">
            {THEMES.map((item) => (
              <Button
                key={item.id}
                size="sm"
                variant={theme === item.id ? 'primary' : 'secondary'}
                onClick={() => patch({ theme: item.id })}
              >
                {item.label}
              </Button>
            ))}
            <Button
              size="sm"
              variant={view === 'shell' ? 'primary' : 'secondary'}
              onClick={() => patch({ view: 'shell' })}
            >
              Каркас
            </Button>
            <Button
              size="sm"
              variant={view === 'kit' ? 'primary' : 'secondary'}
              onClick={() => patch({ view: 'kit' })}
            >
              Витрина кита
            </Button>
          </div>
        ) : null}
        {view === 'kit' ? (
          <V2KitBoard
            onBg={setPickedBg}
            onAccent={setAccent}
            onDialog={() => setDialogOpen(true)}
            onSheet={() => setSheetOpen(true)}
          />
        ) : (
          <div className="v2-shell__grid">
            <EmptyState
              title="Пока пусто"
              description="Добавьте первый предмет"
              action={
                <Button variant="secondary" size="sm">
                  Добавить
                </Button>
              }
            />
            {DEMO_CHARACTERS.map((hero) => (
              <CharacterTile
                key={hero.name}
                name={hero.name}
                subtitle={`${hero.race} · ${hero.cls} ${hero.level} · ${hero.edition}`}
                hpLine={`${hero.hp}/${hero.hp} хитов`}
                classNameForArt={hero.cls}
              />
            ))}
          </div>
        )}
      </AppShell>
      <Dialog
        open={dialogOpen}
        title="Отдых"
        primaryLabel="Отдохнуть"
        primarySize="md"
        secondaryLabel="Отмена"
        showClose
        onPrimary={() => setDialogOpen(false)}
        onSecondary={() => setDialogOpen(false)}
      >
        Короткий отдых восстановит часть хитов за кости хитов.
      </Dialog>
      <BottomSheet open={sheetOpen} title="Бросок к20" onClose={() => setSheetOpen(false)}>
        Шторка кита.
      </BottomSheet>
    </>
  )
}
