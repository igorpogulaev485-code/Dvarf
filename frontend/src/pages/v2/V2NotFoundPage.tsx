import { useNavigate } from 'react-router-dom'
import { V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { getAccessToken } from '../../shared/api/client'
import { ShellButton } from '../../ui/v2/ShellKit'

export function V2NotFoundPage() {
  const navigate = useNavigate()
  return (
    <V2ShellLayout
      title="Страница не найдена"
      subtitle="Такого адреса в летописи нет."
      activeNav="none"
      forceGuest={!getAccessToken()}
      showCreate={false}
    >
      <section className="v2-guest-invite">
        <p className="v2-not-found__code" aria-hidden="true">
          404
        </p>
        <h2 className="v2-guest-invite__title">Дорога обрывается</h2>
        <p className="v2-guest-invite__body">
          Проверьте адрес или вернитесь к своим персонажам. Возможно, страница переехала или её удалили.
        </p>
        <div className="v2-guest-invite__actions">
          <ShellButton onClick={() => navigate('/characters')}>К персонажам</ShellButton>
          <ShellButton tone="outline" onClick={() => navigate('/lobbies')}>
            В Лобби
          </ShellButton>
        </div>
      </section>
    </V2ShellLayout>
  )
}
