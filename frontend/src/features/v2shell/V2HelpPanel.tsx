import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Chip, Input, Stack, Text } from '../../ui'
import { acquireBodyScrollLock } from '../../ui/bodyScrollLock'
import { HELP_DRAWER, PANEL_HELP, TERMS } from '../onboarding/copy.ru'
import type { OnboardingPanelId } from '../onboarding/types'
import { V2_HELP_SECTIONS } from './v2HelpCopy'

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

type V2HelpPanelProps = {
  open: boolean
  onClose: () => void
  onRestartTips?: () => void
}

export function V2HelpPanel({ open, onClose, onRestartTips }: V2HelpPanelProps) {
  const [query, setQuery] = useState('')
  const [section, setSection] = useState('now')

  useEffect(() => {
    if (!open) return
    const release = acquireBodyScrollLock()
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      release()
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  const needle = query.trim().toLowerCase()
  const sections = useMemo(() => {
    if (!needle) return V2_HELP_SECTIONS
    return V2_HELP_SECTIONS.filter(
      (item) =>
        item.title.toLowerCase().includes(needle) ||
        item.body.some((line) => line.toLowerCase().includes(needle)),
    )
  }, [needle])

  if (!open) return null

  return createPortal(
    <div className="v2-help-root" role="presentation">
      <button type="button" className="v2-help__backdrop" aria-label="Закрыть справку" onClick={onClose} />
      <aside className="v2-help" role="dialog" aria-modal="true" aria-labelledby="v2-help-title">
        <header className="v2-help__header">
          <div>
            <p className="v2-help__kicker">Короткая карта, если заблудились.</p>
            <h2 id="v2-help-title">Справка</h2>
          </div>
          <Button variant="ghost" icon aria-label="Закрыть" onClick={onClose}>
            ×
          </Button>
        </header>
        <div className="v2-help__body">
          <Stack gap={16}>
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Поиск по справке"
              aria-label="Поиск по справке"
            />
            <div className="v2-help__chips" role="tablist" aria-label="Разделы справки">
              {V2_HELP_SECTIONS.map((item) => (
                <Chip
                  key={item.id}
                  className={section === item.id ? 'is-on' : undefined}
                  labelProps={{
                    onClick: () => {
                      setSection(item.id)
                      document.getElementById(`v2-help-${item.id}`)?.scrollIntoView({ block: 'start' })
                    },
                    'aria-pressed': section === item.id,
                  }}
                >
                  {item.title}
                </Chip>
              ))}
            </div>
            {sections.length ? (
              sections.map((item) => (
                <section key={item.id} id={`v2-help-${item.id}`}>
                  <Text as="h3">{item.title}</Text>
                  {item.body.map((line) => (
                    <Text key={line} tone="muted">
                      {line}
                    </Text>
                  ))}
                </section>
              ))
            ) : (
              <Text tone="muted">Ничего не нашлось.</Text>
            )}
            {onRestartTips ? (
              <section>
                <Button
                  type="button"
                  onClick={() => {
                    onRestartTips()
                    onClose()
                  }}
                >
                  {HELP_DRAWER.restartTips}
                </Button>
                <Text tone="muted">{HELP_DRAWER.restartTipsHint}</Text>
              </section>
            ) : null}
            <section>
              <Text as="h3">{HELP_DRAWER.mapTitle}</Text>
              <ul className="v2-help__list">
                {HELP_DRAWER.map.map((row) => (
                  <li key={row.label}>
                    <strong>{row.label}.</strong> {row.text}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <Text as="h3">Блоки листа</Text>
              <ul className="v2-help__list">
                {PANEL_ORDER.map((id) => {
                  const card = PANEL_HELP[id]
                  return (
                    <li key={id}>
                      <strong>{card.title}.</strong> {card.what}
                    </li>
                  )
                })}
              </ul>
            </section>
            <section>
              <Text as="h3">{HELP_DRAWER.termsTitle}</Text>
              <ul className="v2-help__list">
                {TERMS.map((row) => (
                  <li key={row.term}>
                    <strong>{row.term}.</strong> {row.meaning}
                  </li>
                ))}
              </ul>
            </section>
          </Stack>
        </div>
      </aside>
    </div>,
    document.body,
  )
}
