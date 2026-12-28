/* eslint-disable react/jsx-key -- ячейки матрицы кладутся в <td key>, ключ на содержимом не нужен */
/** Витрина Этапа 1: матрицы состояний компонентов кита по Фигме. */
import { useState, type ReactNode } from 'react'
import { IconShield } from '../characters/deskIcons'
import {
  ACCENT_SWATCHES,
  AppearanceAccentSwatch,
  type AppearanceAccentId,
} from '../../ui/AppearanceAccentSwatch'
import {
  AppearanceBgSwatch,
  DARK_BG_SWATCHES,
  LIGHT_BG_SWATCHES,
  type AppearanceBgId,
} from '../../ui/AppearanceBgSwatch'
import { Brand } from '../../ui/Brand'
import { Button, type ButtonSize } from '../../ui/Button'
import { CharacterTile } from '../../ui/CharacterTile'
import { Chip } from '../../ui/Chip'
import { CLASS_ARTS } from '../../ui/ClassArt'
import { DiceFab } from '../../ui/DiceFab'
import { EmptyState } from '../../ui/EmptyState'
import { FabCreate } from '../../ui/FabCreate'
import { Field } from '../../ui/Field'
import { HelpButton } from '../../ui/HelpButton'
import { Input } from '../../ui/Input'
import { LegalLine } from '../../ui/LegalLine'
import { LobbyAvatar } from '../../ui/LobbyAvatar'
import { NavItem } from '../../ui/NavItem'
import { Pagination } from '../../ui/Pagination'
import { PasswordInput } from '../../ui/PasswordInput'
import { SegmentedControl } from '../../ui/SegmentedControl'
import { Select } from '../../ui/Select'
import { StatTile } from '../../ui/StatTile'
import { TabItem } from '../../ui/TabItem'
import { Textarea } from '../../ui/Textarea'
import { ToggleChip } from '../../ui/ToggleChip'
import { UserChip } from '../../ui/UserChip'
import { IconNavCharacters } from '../../ui/v2/navIcons'

const SIZES: ButtonSize[] = ['sm', 'md', 'lg']
const VARIANTS = ['primary', 'secondary', 'ghost', 'danger'] as const
const noop = () => undefined

function Section({
  id,
  title,
  figma,
  children,
}: {
  id: string
  title: string
  figma: string
  children: ReactNode
}) {
  return (
    <section className="v2-kit-card" data-kit={id}>
      <h2>
        {title}
        <small>{figma}</small>
      </h2>
      {children}
    </section>
  )
}

function Matrix({
  cols,
  rows,
}: {
  cols: string[]
  rows: { label: string; cells: ReactNode[] }[]
}) {
  return (
    <div className="v2-kit-matrix">
      <table>
        <thead>
          <tr>
            <th />
            {cols.map((col) => (
              <th key={col} scope="col">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {row.cells.map((cell, index) => (
                <td key={cols[index]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Cell({ kind, children }: { kind?: string; children: ReactNode }) {
  return <div className={`v2-kit-cell${kind ? ` v2-kit-cell--${kind}` : ''}`}>{children}</div>
}

function segOptions(hover = false) {
  return [
    { id: 'notes', label: 'Заметки' },
    { id: 'chat', label: 'Чат', previewHover: hover },
    { id: 'wiki', label: 'Вики' },
  ]
}

type V2KitBoardProps = {
  onBg: (id: AppearanceBgId) => void
  onAccent: (id: AppearanceAccentId) => void
  onDialog: () => void
  onSheet: () => void
}

export function V2KitBoard({ onBg, onAccent, onDialog, onSheet }: V2KitBoardProps) {
  const [page, setPage] = useState(2)
  const [pageSize, setPageSize] = useState(20)
  const [seg, setSeg] = useState('notes')
  const [toggle, setToggle] = useState(true)

  const pagination = (className?: string) => (
    <Pagination
      className={className}
      page={page}
      totalPages={12}
      total={240}
      pageSize={pageSize}
      onPageChange={setPage}
      onPageSizeChange={setPageSize}
    />
  )

  return (
    <div className="v2-kit-board">
      <Section id="button" title="Button" figma="4:2">
        <Matrix
          cols={['Default', 'Disabled', 'Hover']}
          rows={[
            ...VARIANTS.flatMap((variant) =>
              SIZES.map((size) => ({
                label: `${variant} · ${size}`,
                cells: [
                  <Button variant={variant} size={size}>
                    Сохранить
                  </Button>,
                  <Button variant={variant} size={size} disabled>
                    Сохранить
                  </Button>,
                  variant === 'danger' ? (
                    <Button variant={variant} size={size} data-state="hover">
                      Сохранить
                    </Button>
                  ) : null,
                ],
              })),
            ),
            {
              label: 'link · md',
              cells: [
                <Button variant="link">Сохранить</Button>,
                null,
                null,
              ],
            },
          ]}
        />
      </Section>

      <Section id="button-icon" title="Button icon" figma="4:57">
        <Matrix
          cols={['Default', 'Disabled']}
          rows={VARIANTS.map((variant) => ({
            label: variant,
            cells: [false, true].map((disabled) => (
              <Button icon variant={variant} disabled={disabled} aria-label="Щит">
                <IconShield />
              </Button>
            )),
          }))}
        />
      </Section>

      <Section id="dice" title="DiceFab" figma="8:5">
        <Matrix
          cols={['Default', 'Hover', 'On']}
          rows={[
            {
              label: 'к20',
              cells: [
                <DiceFab placement="inline" />,
                <DiceFab placement="inline" data-state="hover" />,
                <DiceFab placement="inline" active />,
              ],
            },
          ]}
        />
      </Section>

      <Section id="chips" title="Chip · ToggleChip · SegmentedControl" figma="5:36 · 5:23 · 5:57">
        <Matrix
          cols={['Default', 'Inactive']}
          rows={[
            {
              label: 'Chip',
              cells: [
                <Chip onDismiss={noop}>Благословение +1к4</Chip>,
                <Chip inactive onDismiss={noop}>
                  Благословение +1к4
                </Chip>,
              ],
            },
          ]}
        />
        <Matrix
          cols={['Default', 'Hover', 'On', 'Disabled']}
          rows={[
            {
              label: 'ToggleChip',
              cells: [
                <ToggleChip main="Далёкое" rest="+1 ячейка" checked={false} onChange={noop} />,
                <ToggleChip
                  main="Далёкое"
                  rest="+1 ячейка"
                  checked={false}
                  onChange={noop}
                  data-state="hover"
                />,
                <ToggleChip main="Далёкое" rest="+1 ячейка" checked={toggle} onChange={setToggle} />,
                <ToggleChip
                  main="Далёкое"
                  rest="+1 ячейка"
                  checked={false}
                  onChange={noop}
                  disabled
                />,
              ],
            },
          ]}
        />
        <Matrix
          cols={['On + Default', 'On + Hover']}
          rows={(['md', 'sm', 'toolbar', 'phone'] as const).map((size) => ({
            label: `SegmentedControl · ${size}`,
            cells: [false, true].map((hover) => {
              if (hover && (size === 'toolbar' || size === 'phone')) return null
              const control = (
                <SegmentedControl
                  aria-label="Раздел"
                  size={size}
                  value={seg}
                  onChange={setSeg}
                  options={segOptions(hover)}
                />
              )
              return size === 'phone' ? <Cell kind="phone-seg">{control}</Cell> : control
            }),
          }))}
        />
      </Section>

      <Section id="inputs" title="Input · Select · Textarea" figma="6:167 · 6:192 · 6:229">
        <Matrix
          cols={['Default', 'Focus', 'Invalid', 'Disabled']}
          rows={SIZES.map((size) => ({
            label: `Input · ${size}`,
            cells: [
              {},
              { 'data-state': 'focus' },
              { 'aria-invalid': true },
              { disabled: true },
            ].map((state) => (
              <Cell>
                <Input size={size} aria-label="Поле" defaultValue="Текст поля" {...state} />
              </Cell>
            )),
          }))}
        />
        <Matrix
          cols={['Default', 'Open', 'Disabled']}
          rows={SIZES.map((size) => ({
            label: `Select · ${size}`,
            cells: [{}, { 'data-state': 'focus' }, { disabled: true }].map((state) => (
              <Cell>
                <Select size={size} aria-label="Редакция" defaultValue="2024" {...state}>
                  <option value="2014">Редакция 2014</option>
                  <option value="2024">Редакция 2024</option>
                </Select>
              </Cell>
            )),
          }))}
        />
        <Matrix
          cols={['Default', 'Focus', 'Invalid']}
          rows={[
            {
              label: 'Textarea',
              cells: [{}, { 'data-state': 'focus' }, { 'aria-invalid': true }].map((state) => (
                <Cell kind="wide">
                  <Textarea
                    rows={3}
                    aria-label="Заметка"
                    defaultValue="Многострочный текст…"
                    {...state}
                  />
                </Cell>
              )),
            },
          ]}
        />
      </Section>

      <Section id="fields" title="Field · PasswordInput" figma="6:236 · 25:67">
        <Matrix
          cols={['Narrow=False', 'Narrow=True']}
          rows={[
            {
              label: 'Field',
              cells: [
                <Cell kind="wide">
                  <Field label="Подпись" hint="Подсказка к полю">
                    <Input size="md" defaultValue="Значение" />
                  </Field>
                </Cell>,
                <Field narrow label="Подпись" hint="Подсказка к полю">
                  <Input size="md" defaultValue="42" />
                </Field>,
              ],
            },
          ]}
        />
        <Matrix
          cols={['Hidden', 'Hover', 'Shown']}
          rows={[
            {
              label: 'PasswordInput',
              cells: [
                {},
                { previewHover: true },
                { defaultVisible: true },
              ].map((state) => (
                <Cell kind="password">
                  <PasswordInput
                    className="ui-input--md"
                    aria-label="Пароль"
                    defaultValue="drakon-2014"
                    {...state}
                  />
                </Cell>
              )),
            },
          ]}
        />
      </Section>

      <Section id="character-tile" title="CharacterTile" figma="289:732">
        <div className="v2-kit-tiles">
          {CLASS_ARTS.map((art, index) => (
            <CharacterTile
              key={art.id}
              name={index === 2 ? 'Даррак Железный Кулак' : `Герой · ${art.name}`}
              subtitle={`Дварф · ${art.name} 3 · 2014`}
              hpLine="27/27 хитов"
              classNameForArt={art.name}
            />
          ))}
        </div>
        <div className="v2-kit-tiles v2-kit-tiles--compact">
          {CLASS_ARTS.map((art, index) => (
            <CharacterTile
              key={art.id}
              size="compact"
              name={index === 2 ? 'Даррак Железный Кулак' : `Герой · ${art.name}`}
              subtitle={`Дварф · ${art.name} 3 · 2014`}
              classNameForArt={art.name}
            />
          ))}
        </div>
      </Section>

      <Section id="bg-swatch" title="AppearanceBgSwatch" figma="347:822">
        <Matrix
          cols={['Подложки']}
          rows={[
            { label: 'Светлые', list: LIGHT_BG_SWATCHES },
            { label: 'Тёмные', list: DARK_BG_SWATCHES },
          ].flatMap(({ label, list }) =>
            [false, true].map((selected) => ({
              label: `${label} · Selected=${selected}`,
              cells: [
                <div className="v2-kit-swatches">
                  {list.map((item) => (
                    <AppearanceBgSwatch
                      key={item.id}
                      id={item.id}
                      selected={selected}
                      onSelect={onBg}
                    />
                  ))}
                </div>,
              ],
            })),
          )}
        />
      </Section>

      <Section id="accent-swatch" title="AppearanceAccentSwatch" figma="347:883">
        <Matrix
          cols={['Акценты']}
          rows={[false, true].map((selected) => ({
            label: `Selected=${selected}`,
            cells: [
              <div className="v2-kit-accents">
                {ACCENT_SWATCHES.map((item) => (
                  <AppearanceAccentSwatch
                    key={item.id}
                    id={item.id}
                    name={item.name}
                    ability={item.ability}
                    hex={item.hex}
                    color={item.token}
                    selected={selected}
                    onSelect={onAccent}
                  />
                ))}
              </div>,
            ],
          }))}
        />
      </Section>

      <Section id="shell-atoms" title="Атомы каркаса" figma="32:20 · 32:22 · 32:33 · 32:59 · 347:761">
        <Matrix
          cols={['Default', 'Active']}
          rows={[
            {
              label: 'NavItem · Wide',
              cells: [false, true].map((active) => (
                <NavItem label="Персонажи" icon={<IconNavCharacters />} active={active} />
              )),
            },
            {
              label: 'NavItem · Rail',
              cells: [false, true].map((active) => (
                <NavItem
                  layout="rail"
                  label="Персонажи"
                  icon={<IconNavCharacters />}
                  active={active}
                />
              )),
            },
            {
              label: 'TabItem · Icon',
              cells: [false, true].map((active) => (
                <TabItem label="Персонажи" icon={<IconNavCharacters />} active={active} />
              )),
            },
            {
              label: 'TabItem · Avatar',
              cells: [false, true].map((active) => (
                <TabItem kind="avatar" initials="И." label="Кабинет" active={active} />
              )),
            },
          ]}
        />
        <Matrix
          cols={['Default', 'Hover', 'Active']}
          rows={[
            {
              label: 'UserChip · md',
              cells: [
                <UserChip name="Игорь Погуляев" />,
                <UserChip name="Игорь Погуляев" data-state="hover" />,
                <UserChip name="Игорь Погуляев" active />,
              ],
            },
            {
              label: 'UserChip · sm',
              cells: [<UserChip name="Игорь Погуляев" size="sm" />, null, null],
            },
          ]}
        />
        <Matrix
          cols={['28', '32', '36']}
          rows={(['default', 'accent'] as const).map((tone) => ({
            label: `LobbyAvatar · ${tone}`,
            cells: ([28, 32, 36] as const).map((size) => (
              <LobbyAvatar initial="Д" size={size} tone={tone} />
            )),
          }))}
        />
        <Matrix
          cols={['Default']}
          rows={[
            { label: 'Brand', cells: [<Brand />] },
            { label: 'Brand · Rail', cells: [<Brand rail />] },
            { label: 'HelpButton', cells: [<HelpButton />] },
            { label: 'FabCreate', cells: [<FabCreate />] },
            { label: 'LegalLine', cells: [<LegalLine />] },
          ]}
        />
      </Section>

      <Section id="surfaces" title="Поверхности" figma="7:114 · 7:117 · 7:74 · 7:137 · 25:96">
        <div className="v2-kit-stack">
          <Cell kind="stat">
            <StatTile value="128" label="регистраций" />
          </Cell>
          <Cell kind="empty">
            <EmptyState
              title="Пока пусто"
              description="Добавьте первый предмет"
              action={
                <Button variant="secondary" size="sm">
                  Добавить
                </Button>
              }
            />
          </Cell>
          <div className="v2-kit-board__row">
            <Button variant="secondary" onClick={onDialog}>
              Диалог
            </Button>
            <Button variant="secondary" onClick={onSheet}>
              Шторка
            </Button>
          </div>
          {pagination()}
          {pagination('ui-pagination--compact')}
        </div>
      </Section>

      <Section id="classic" title="Классический бланк" figma="classic/*">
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
          <div className="v2-classic-paper" data-classic-preview="bw">
            Ч/Б · бумага
          </div>
        </div>
      </Section>
    </div>
  )
}
