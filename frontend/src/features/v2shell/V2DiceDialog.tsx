import { useState } from 'react'
import { Button, Dialog, Stack, Text } from '../../ui'

function rollK20(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return (buf[0] % 20) + 1
}

type V2DiceDialogProps = {
  open: boolean
  onClose: () => void
}

/** Бросок на списках оболочки: только для себя, никуда не пишется. */
export function V2DiceDialog({ open, onClose }: V2DiceDialogProps) {
  const [value, setValue] = useState<number | null>(null)

  return (
    <Dialog
      open={open}
      title="Бросок для себя"
      primaryLabel="Закрыть"
      onPrimary={onClose}
      onSecondary={onClose}
      closeOnBackdrop
    >
      <Stack gap={12}>
        <Text tone="muted">
          На этом экране результат виден только вам и никуда не записывается.
        </Text>
        <p className="v2-dice-result" aria-live="polite">
          {value == null ? '—' : `к20 · ${value}`}
        </p>
        <Button type="button" onClick={() => setValue(rollK20())}>
          Бросить к20
        </Button>
      </Stack>
    </Dialog>
  )
}
