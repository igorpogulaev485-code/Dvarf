import { cloneElement, type ReactElement } from 'react'
import type { AbilitySkillsColumnProps } from '../characters/AbilitySkillsColumn'
import { PlayDeskLayout } from '../characters/minimalSheet/PlayDeskLayout'
import { PlayDeskTop } from '../characters/minimalSheet/PlayDeskTop'
import type { SheetModel } from '../characters/minimalSheet/sheetModel'
import type { V2SheetActions } from './v2SheetContext'
import { V2SheetHeader } from './V2SheetHeader'
import { V2SheetPhoneNav, V2SheetPhoneRolls, V2SheetToolbar } from './V2SheetToolbar'

export function V2SheetLayout({ model, actions }: { model: SheetModel; actions: V2SheetActions }) {
  const desktop = Boolean(model.isPlayDesk)
  const column = model.abilityColumn as ReactElement<AbilitySkillsColumnProps>
  return (
    <PlayDeskLayout
      model={model}
      chrome={{
        header: (
          <>
            <PlayDeskTop
              model={model}
              renderHeader={(view) => <V2SheetHeader model={model} view={view} actions={actions} />}
            />
            {desktop ? (
              <V2SheetToolbar model={model} saveNote={column.props.saveAdvantageNote} />
            ) : (
              <V2SheetPhoneNav model={model} />
            )}
          </>
        ),
        stageTop: desktop ? null : <V2SheetPhoneRolls model={model} />,
        abilityColumn: desktop ? cloneElement(column, { hideToolbar: true }) : column,
        hideHotConditions: desktop,
      }}
    />
  )
}
