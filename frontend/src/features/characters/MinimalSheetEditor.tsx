/** Публичный редактор листа. Логика разнесена по minimalSheet/, контракт компонента прежний. */
import type { MinimalSheetEditorProps } from './minimalSheet/draft'
import type { SheetModel } from './minimalSheet/sheetModel'
import { bindSheetActions } from './minimalSheet/bindSheetActions'
import { useSheetEditorPart1 } from './minimalSheet/useSheetEditorPart1'
import { useSheetEditorPart2 } from './minimalSheet/useSheetEditorPart2'
import { useSheetEditorPart3 } from './minimalSheet/useSheetEditorPart3'
import { useSheetEditorPart4 } from './minimalSheet/useSheetEditorPart4'
import { useSheetEditorPart5 } from './minimalSheet/useSheetEditorPart5'
import { PlayDeskLayout } from './minimalSheet/PlayDeskLayout'
import { useV2SheetActions } from '../v2sheet/v2SheetContext'
import { V2SheetLayout } from '../v2sheet/V2SheetLayout'

export function MinimalSheetEditor(props: MinimalSheetEditorProps) {
  const v2Actions = useV2SheetActions()
  const model = {} as SheetModel
  model.v2Sheet = Boolean(v2Actions)
  bindSheetActions(model)
  useSheetEditorPart1(model, props)
  useSheetEditorPart2(model)
  useSheetEditorPart3(model)
  useSheetEditorPart4(model)
  useSheetEditorPart5(model)
  if (v2Actions) return <V2SheetLayout model={model} actions={v2Actions} />
  return <PlayDeskLayout model={model} />
}
