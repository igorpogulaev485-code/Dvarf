import { Text } from '../../ui'
import { CREATE_STEP_HINTS } from './copy.ru'
import type { CreatePipelineStepId } from '../createPipeline/createPipelineTypes'

type StepHintCopy = { what: string; why: string }

type StepHintProps = {
  step: string
  visible?: boolean
  hints?: Record<string, StepHintCopy>
}

export function StepHint({ step, visible = true, hints }: StepHintProps) {
  if (!visible) return null
  const hint =
    hints?.[step] ?? CREATE_STEP_HINTS[step as CreatePipelineStepId] ?? null
  if (!hint) return null
  return (
    <div className="onboarding-step-hint" role="note">
      <Text>
        <strong>Что это.</strong> {hint.what}
      </Text>
      <Text tone="muted">
        <strong>Зачем.</strong> {hint.why}
      </Text>
    </div>
  )
}
