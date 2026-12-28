import { useEffect, useState } from 'react'
import { isV2Enabled } from '../v2shell/v2Flag'

/** Create-pipeline phone breakpoint (matches `14-create-pipeline.css`). */
export const CREATE_PIPELINE_PHONE_QUERY = '(max-width: 860px)'
/** v2: 768 — планшет со стеком каталог+деталь; телефон только <768. */
export const CREATE_PIPELINE_PHONE_QUERY_V2 = '(max-width: 767px)'

export function createPipelinePhoneQuery(): string {
  return isV2Enabled() ? CREATE_PIPELINE_PHONE_QUERY_V2 : CREATE_PIPELINE_PHONE_QUERY
}

function readPhone(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(createPipelinePhoneQuery()).matches
}

export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(readPhone)
  useEffect(() => {
    const mq = window.matchMedia(createPipelinePhoneQuery())
    const onChange = () => setPhone(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return phone
}
