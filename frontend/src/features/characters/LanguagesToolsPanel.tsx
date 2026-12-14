import { HoverTipCard, PANEL_HELP, panelExplain } from '../onboarding'
import { Panel, Stack } from '../../ui'
import {
  LANGUAGE_PRESETS,
  TOOL_PRESETS,
  readNameList,
} from './languagesTools'
import { NameListPicker } from './NameListPicker'

type LanguagesToolsPanelProps = {
  languages: string[]
  tools: string[]
  onChange: (patch: { languages?: string[]; tools?: string[] }) => void
  /** Roll a tool check. The chip name rolls; the × still removes the tool. */
  onRollTool?: (toolName: string) => void
}

export function LanguagesToolsPanel({
  languages,
  tools,
  onChange,
  onRollTool,
}: LanguagesToolsPanelProps) {
  const uniqueTools = readNameList(tools)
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
          selected={readNameList(languages)}
          placeholder="Найти язык…"
          onChange={(next) => onChange({ languages: next })}
        />
        <NameListPicker
          title="Инструменты"
          hint={
            onRollTool
              ? 'Воровские, ремесло, музыка, транспорт — плюс свой текст. Имя бросает проверку, крестик снимает владение.'
              : 'Воровские, ремесло, музыка, транспорт — плюс свой текст. Плашка снимается кликом.'
          }
          presets={TOOL_PRESETS}
          selected={uniqueTools}
          placeholder="Найти инструмент…"
          onChange={(next) => onChange({ tools: next })}
          onActivate={onRollTool}
          activateLabel={onRollTool ? (name) => `Проверка · ${name}` : undefined}
        />
      </Stack>
    </Panel>
  )
}
