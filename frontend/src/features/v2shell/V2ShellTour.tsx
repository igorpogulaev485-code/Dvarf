import { Dialog, Stack, Text } from '../../ui'
import { SHELL_TOUR_STEPS } from './v2HelpCopy'

type V2ShellTourProps = {
  open: boolean
  step: number
  onStep: (step: number) => void
  onClose: () => void
}

export function V2ShellTour({ open, step, onStep, onClose }: V2ShellTourProps) {
  const current = SHELL_TOUR_STEPS[step] ?? SHELL_TOUR_STEPS[0]
  const last = step >= SHELL_TOUR_STEPS.length - 1
  return (
    <Dialog
      open={open}
      title={current.title}
      primaryLabel={last ? 'Готово' : 'Дальше'}
      secondaryLabel={step > 0 ? 'Назад' : 'Пропустить'}
      onPrimary={() => {
        if (last) onClose()
        else onStep(step + 1)
      }}
      onSecondary={() => {
        if (step > 0) onStep(step - 1)
        else onClose()
      }}
      onDismiss={onClose}
      showClose
    >
      <Stack gap={8}>
        <Text tone="muted">
          Шаг {step + 1} из {SHELL_TOUR_STEPS.length}
        </Text>
        <Text>{current.body}</Text>
      </Stack>
    </Dialog>
  )
}
