/**
 * /dev/v2-kit — витрина Этапа 1: токены L3/I2, атомы кита и AppShell.
 * Только import.meta.env.DEV. Прод-разделы сюда не переключаются.
 */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AppShell } from '../features/v2shell/AppShell'
import { shellModeFromWidth, type ShellMode } from '../features/v2shell/useShellMode'
import {
  ACCENT_SWATCHES,
  AppearanceAccentSwatch,
  type AppearanceAccentId,
} from '../ui/AppearanceAccentSwatch'
import {
  AppearanceBgSwatch,
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
  type AppearanceBgId,
} from '../ui/AppearanceBgSwatch'
import { BottomSheet } from '../ui/BottomSheet'
import { Brand } from '../ui/Brand'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Dialog } from '../ui/Dialog'
import { EmptyState } from '../ui/EmptyState'
import { Field } from '../ui/Field'
import { HelpButton } from '../ui/HelpButton'
import { Input } from '../ui/Input'
import { LobbyAvatar } from '../ui/LobbyAvatar'
import { Pagination } from '../ui/Pagination'
import { PasswordInput } from '../ui/PasswordInput'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Select } from '../ui/Select'
import { StatTile } from '../ui/StatTile'
import { Textarea } from '../ui/Textarea'
import { UserChip } from '../ui/UserChip'
import { bootstrapAccountAppearance } from '../shared/theme/accountAppearance'

const THEMES = [
  { id: 'light-designer3', label: 'L3 Пергамент' },
  { id: 'leaf-classic', label: 'I2 Чернила' },
] as const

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
  const [bg, setBg] = useState<AppearanceBgId>(theme === 'leaf-classic' ? 'ink' : 'parchment')
  const [accent, setAccent] = useState<AppearanceAccentId>('foliage')
  const [diceOpen, setDiceOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [page, setPage] = useState(2)
  const [nav, setNav] = useState<'characters' | 'lobbies' | 'site'>('characters')
  const dark = theme === 'leaf-classic'
  const bgs = dark ? DARK_BG_SWATCHES : LIGHT_BG_SWATCHES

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

  useEffect(() => {
    setBg(theme === 'leaf-classic' ? 'ink' : 'parchment')
  }, [theme])

  const modeHint = useMemo(() => {
    if (forced) return forced
    if (typeof window === 'undefined') return 'wide'
    return shellModeFromWidth(window.innerWidth)
  }, [forced])

  function patch(next: Record<string, string>) {
    const copy = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => copy.set(k, v))
    setParams(copy, { replace: true })
  }

  const kit = (
    <div className="v2-kit-board">
      <section className="v2-kit-card">
        <h2>Кнопки и чипы</h2>
        <div className="v2-kit-board__row">
          <Button size="sm">Сохранить</Button>
          <Button>Сохранить</Button>
          <Button size="lg">Сохранить</Button>
          <Button icon aria-label="Свернуть">
            ▾
          </Button>
          <Button variant="secondary">Из справочника</Button>
          <Button variant="ghost">Отмена</Button>
          <Button variant="danger">Удалить</Button>
          <Chip>Благословение</Chip>
          <SegmentedControl
            aria-label="Режим"
            value="a"
            onChange={() => undefined}
            options={[
              { id: 'a', label: 'Цвет' },
              { id: 'b', label: 'Ч/Б' },
            ]}
          />
        </div>
      </section>
      <section className="v2-kit-card">
        <h2>Поля</h2>
        <Field label="Имя">
          <Input placeholder="Элара" />
        </Field>
        <Field label="Редакция">
          <Select defaultValue="2024">
            <option value="2014">2014</option>
            <option value="2024">2024</option>
          </Select>
        </Field>
        <Field label="Пароль">
          <PasswordInput />
        </Field>
        <Field label="Заметка">
          <Textarea />
        </Field>
      </section>
      <section className="v2-kit-card">
        <h2>Оболочка</h2>
        <div className="v2-kit-board__row">
          <Brand />
          <HelpButton />
          <UserChip name="Игорь Погуляев" />
          <UserChip name="Игорь Погуляев" size="sm" />
          <LobbyAvatar initial="Д" size={28} />
          <LobbyAvatar initial="Д" size={32} tone="accent" />
          <LobbyAvatar initial="Э" size={36} />
          <StatTile value="18" label="Класс доспеха" />
        </div>
      </section>
      <section className="v2-kit-card">
        <h2>Подложки</h2>
        <div className="v2-kit-board__row">
          {bgs.map((item) => (
            <AppearanceBgSwatch
              key={item.id}
              id={item.id}
              name={item.name}
              preview={item.token}
              selected={bg === item.id}
              onSelect={setBg}
            />
          ))}
        </div>
      </section>
      <section className="v2-kit-card">
        <h2>Акценты</h2>
        <div className="v2-kit-board__row">
          {ACCENT_SWATCHES.map((item) => (
            <AppearanceAccentSwatch
              key={item.id}
              id={item.id}
              name={item.name}
              ability={item.ability}
              hex={item.hex}
              color={item.token}
              selected={accent === item.id}
              onSelect={setAccent}
            />
          ))}
        </div>
      </section>
      <section className="v2-kit-card">
        <h2>Классический бланк</h2>
        <div className="v2-kit-board__row">
          <div
            className="v2-classic-paper"
            style={{
              background: 'var(--classic-paper-bg)',
              color: 'var(--classic-paper-ink)',
              border: '1px solid var(--classic-paper-tint-border)',
            }}
          >
            Цвет · бумага
          </div>
          <div
            className="v2-classic-paper"
            data-classic-preview="bw"
          >
            Ч/Б · бумага
          </div>
        </div>
      </section>
      <section className="v2-kit-card">
        <h2>Окна</h2>
        <div className="v2-kit-board__row">
          <Button variant="secondary" onClick={() => setDialogOpen(true)}>
            Диалог
          </Button>
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Шторка
          </Button>
        </div>
        <Pagination
          page={page}
          totalPages={12}
          total={240}
          pageSize={20}
          onPageChange={setPage}
          onPageSizeChange={() => undefined}
        />
      </section>
    </div>
  )

  return (
    <>
      <AppShell
        title={view === 'kit' ? 'UI-кит v2' : 'Мои персонажи'}
        subtitle={
          view === 'kit'
            ? `Этап 1 · ${theme === 'leaf-classic' ? 'I2' : 'L3'} · ${modeHint}`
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
          <div className="v2-kit-board__row" style={{ marginBottom: 16 }}>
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
          kit
        ) : (
          <div className="v2-shell__grid v2-shell__grid--2">
            <EmptyState
              title="Пока пусто"
              description="Добавьте первый предмет"
              action={<Button size="sm">Добавить</Button>}
            />
            <div className="v2-kit-card">
              <h2>Сетка каркаса</h2>
              <p className="ui-page-header__sub">
                768 — две колонки, 390 — одна. Сайдбар только с 1024.
              </p>
            </div>
          </div>
        )}
      </AppShell>
      <Dialog
        open={dialogOpen}
        title="Пример диалога"
        primaryLabel="Понятно"
        secondaryLabel="Закрыть"
        onPrimary={() => setDialogOpen(false)}
        onSecondary={() => setDialogOpen(false)}
      >
        Диалог кита на сплошной карточке, без рисунка подложки.
      </Dialog>
      <BottomSheet open={sheetOpen} title="Пример шторки" onClose={() => setSheetOpen(false)}>
        Шторка кита.
      </BottomSheet>
    </>
  )
}
