import { HoverTipCard, PANEL_HELP, panelExplain } from '../onboarding'
import { Button, Panel, Stack } from '../../ui'
import {
  LANGUAGE_PRESETS,
  TOOL_PRESETS,
} from './languagesTools'
import { NameListPicker } from './NameListPicker'

type LanguagesToolsPanelProps = {
  languages: string[]
  tools: string[]
  onChange: (patch: { languages?: string[]; tools?: string[] }) => void
  /** Roll a tool check. The chip itself still only removes the tool. */
  onRollTool?: (toolName: string) => void
}

export function LanguagesToolsPanel({
  languages,
  tools,
  onChange,
  onRollTool,
}: LanguagesToolsPanelProps) {
  return (
    <Panel
      title="Языки и инструменты"
      titleTip={<HoverTipCard tip={panelExplain(PANEL_HELP.languages_tools)} />}
    >
      <Stack gap={14}>
        <NameListPicker
          title="Языки"
          hint="Начните вводить — выберите из списка или свой вариант. Плашка снимается кликом."
          presets={LANGUAGE_PRESETS}
          selected={languages}
          placeholder="Найти язык…"
          onChange={(next) => onChange({ languages: next })}
        />
        <NameListPicker
          title="Инструменты"
          hint="Воровские, ремесло, музыка, транспорт — плюс свой текст. Плашка снимается кликом."
          presets={TOOL_PRESETS}
          selected={tools}
          placeholder="Найти инструмент…"
          onChange={(next) => onChange({ tools: next })}
        />
        {onRollTool && tools.length > 0 ? (
          <div className="tag-row" aria-label="Проверка инструментом">
            {tools.map((name) => (
              <Button
                key={name}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onRollTool(name)}
              >
                {name}
              </Button>
            ))}
          </div>
        ) : null}
      </Stack>
    </Panel>
  )
}
