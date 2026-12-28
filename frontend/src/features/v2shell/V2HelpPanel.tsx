import { useMemo, useState } from 'react'
import { displayDiceNotation } from '../../shared/dnd/diceNotation'
import { ShellButton, ShellInput, ShellLayer, ShellNote, ShellPill } from '../../ui/v2/ShellKit'
import { HELP_DRAWER, PANEL_HELP, TERMS } from '../onboarding/copy.ru'
import type { OnboardingPanelId } from '../onboarding/types'
import {
  V2_HELP_CONTEXT,
  V2_HELP_PAGES,
  V2_HELP_SECTIONS,
  V2_HELP_TABS,
  type HelpPage,
  type HelpSection,
} from './v2HelpCopy'

const PANEL_ORDER: OnboardingPanelId[] = [
  'combat_header',
  'desk_modes',
  'abilities',
  'skills',
  'attacks',
  'spells',
  'inventory',
  'identity',
  'conditions',
  'rest',
  'text_blocks',
  'companions',
  'features',
  'classic',
]

const REFERENCE: { id: string; title: string; rows: { label: string; text: string }[] }[] = [
  { id: 'map', title: HELP_DRAWER.mapTitle, rows: HELP_DRAWER.map.map((row) => ({ label: row.label, text: row.text })) },
  {
    id: 'panels',
    title: 'Блоки листа',
    rows: PANEL_ORDER.map((id) => ({ label: PANEL_HELP[id].title, text: PANEL_HELP[id].what })),
  },
  { id: 'terms', title: HELP_DRAWER.termsTitle, rows: TERMS.map((row) => ({ label: row.term, text: row.meaning })) },
]

type V2HelpPanelProps = {
  open: boolean
  page?: HelpPage
  onClose: () => void
  onRestartTips?: () => void
}

export function V2HelpPanel({ open, page = 'characters', onClose, onRestartTips }: V2HelpPanelProps) {
  const [query, setQuery] = useState('')
  const [section, setSection] = useState('page')
  const context = V2_HELP_CONTEXT[page]

  const needle = query.trim().toLowerCase()
  const all = useMemo<HelpSection[]>(
    () => [V2_HELP_PAGES[page === 'none' ? 'characters' : page], ...V2_HELP_SECTIONS],
    [page],
  )
  const sections = needle
    ? all.filter(
        (item) =>
          item.title.toLowerCase().includes(needle) || item.body.some((line) => line.toLowerCase().includes(needle)),
      )
    : all
  const reference = REFERENCE.map((group) => ({
    ...group,
    rows: needle
      ? group.rows.filter((row) => `${row.label} ${row.text}`.toLowerCase().includes(needle))
      : group.rows,
  })).filter((group) => group.rows.length > 0)

  return (
    <ShellLayer
      open={open}
      placement="side"
      kicker="Короткая карта, если заблудились."
      title="Справка"
      className="v2-help"
      onClose={onClose}
    >
      <ShellInput
        tone="panel"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Поиск по справке"
        aria-label="Поиск по справке"
      />
      {needle ? null : (
        <>
          <div className="v2-help__context">
            <p className="v2-help__now">Сейчас</p>
            <p className="v2-help__text">{context.text}</p>
            <div className="v2-help__scheme" aria-hidden="true">
              <span>Меню</span>
              <span className="v2-help__scheme-main">{context.place}</span>
              <span>Книга</span>
              <span>к20</span>
            </div>
          </div>
          <div className="v2-help__tabs" role="group" aria-label="Разделы справки">
            {V2_HELP_TABS.map((tab) => (
              <ShellPill
                key={tab.id}
                size="sm"
                selected={section === tab.id}
                onClick={() => {
                  setSection(tab.id)
                  document.getElementById(`v2-help-${tab.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                }}
              >
                {tab.label}
              </ShellPill>
            ))}
          </div>
        </>
      )}
      {sections.map((item) => (
        <section key={item.id} id={`v2-help-${item.id}`} className="v2-help__section">
          <h3 className="v2-help__h3">{item.title}</h3>
          {item.body.map((line) => (
            <p key={line} className="v2-help__text">
              {line}
            </p>
          ))}
        </section>
      ))}
      {onRestartTips && !needle ? (
        <section className="v2-help__section">
          <div>
            <ShellButton
              size="card"
              tone="soft"
              onClick={() => {
                onRestartTips()
                onClose()
              }}
            >
              {HELP_DRAWER.restartTips}
            </ShellButton>
          </div>
          <p className="v2-help__text">{HELP_DRAWER.restartTipsHint}</p>
        </section>
      ) : null}
      {reference.map((group) => (
        <section key={group.id} className="v2-help__section">
          <h3 className="v2-help__h3">{group.title}</h3>
          <ul className="v2-help__list">
            {group.rows.map((row) => (
              <li key={row.label} className="v2-help__text">
                <strong>{displayDiceNotation(row.label)}.</strong> {displayDiceNotation(row.text)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {sections.length || reference.length ? null : (
        <div className="v2-help__section">
          <ShellNote>Ничего не нашлось.</ShellNote>
        </div>
      )}
    </ShellLayer>
  )
}
