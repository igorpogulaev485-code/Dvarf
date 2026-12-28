import type { ReactNode } from 'react'
import { V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { getAccessToken } from '../../shared/api/client'
import { Stack } from '../../ui'

export function V2AuthStatusPage({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <V2ShellLayout
      title={title}
      subtitle={subtitle}
      forceGuest={!getAccessToken()}
      showCreate={false}
    >
      <section className="v2-auth-status">
        <Stack gap={12}>{children}</Stack>
      </section>
    </V2ShellLayout>
  )
}
