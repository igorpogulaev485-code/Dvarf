import {
  LEGAL_CONTACT_EMAIL,
  PRODUCT_SITE_URL,
} from '../../shared/brand/creed20'
import { V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { Stack, Text } from '../../ui'
import { getAccessToken } from '../../shared/api/client'

export function V2LegalPage() {
  return (
    <V2ShellLayout
      title="Правовая информация"
      subtitle="Инструмент для настольной игры: лист персонажа и стол."
      forceGuest={!getAccessToken()}
      showCreate={false}
    >
      <Stack gap={12} className="v2-legal">
        <Text>
          Вопросы и замечания по сервису или материалам:{' '}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
        </Text>
        <Text tone="muted">Сайт: {PRODUCT_SITE_URL.replace(/^https?:\/\//, '')}</Text>
        <Text tone="muted">
          Материалы SRD используются на условиях{' '}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer noopener"
          >
            CC BY 4.0
          </a>{' '}
          (
          <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer noopener">
            dndbeyond.com/srd
          </a>
          ).
        </Text>
      </Stack>
    </V2ShellLayout>
  )
}
