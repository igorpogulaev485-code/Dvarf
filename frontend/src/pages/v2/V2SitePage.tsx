import { PRODUCT_SITE_URL } from '../../shared/brand/creed20'
import { V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { Button, Stack, Text } from '../../ui'
import { getAccessToken } from '../../shared/api/client'

export function V2SitePage() {
  return (
    <V2ShellLayout
      title="Сайт КриD20"
      subtitle="Витрина продукта. Раздел открыт без входа."
      activeNav="site"
      forceGuest={!getAccessToken()}
      showCreate={false}
    >
      <section className="v2-site-stub">
        <Stack gap={12}>
          <Text as="h2">Сайт КриD20</Text>
          <Text tone="muted">
            Заглушка оболочки: публичный сайт ещё собирается. Пока можно открыть текущий адрес
            продукта.
          </Text>
          <Button onClick={() => window.location.assign(PRODUCT_SITE_URL)}>Открыть creed20.tech</Button>
        </Stack>
      </section>
    </V2ShellLayout>
  )
}
