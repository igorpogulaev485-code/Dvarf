import { useNavigate } from 'react-router-dom'
import site1 from '../../assets/v2/site-1.svg'
import site2 from '../../assets/v2/site-2.svg'
import site3 from '../../assets/v2/site-3.svg'
import site4 from '../../assets/v2/site-4.svg'
import site5 from '../../assets/v2/site-5.svg'
import { V2ShellLayout } from '../../features/v2shell/V2ShellLayout'
import { getAccessToken } from '../../shared/api/client'
import { ShellButton, ShellGlyph } from '../../ui/v2/ShellKit'

const ICONS = [site1, site2, site3, site4, site5]

const CHAPTERS = [
  {
    title: 'Глубины',
    body: 'Внизу дварфы добывают камень и кладут первые ряды. Кирки стучат ровно, опоры встают без щели: фундамент должен держать весь дом, когда через порог ступит первый гость.',
  },
  {
    title: 'Мастерская шестерёнок',
    body: 'Гномы-изобретатели собирают механизмы. Зубцы сходятся, пружины поют тихо. Здесь рождается то, чем потом будет удобно пользоваться — без лишнего скрипа и без загадок.',
  },
  {
    title: 'Свитки справочника',
    body: 'У высоких столов эльфы-писцы ведут строки справочника: правила, травы, звери, пометки на полях. Перо не спешит. Каждая буква ляжет так, чтобы путник нашёл нужную страницу с первого раза.',
  },
  {
    title: 'Горн, карты и баллада',
    body: 'В кузнице пышет горн: кузнецы куют петли, скобы и кольца для будущих врат. Рядом маг-картограф чертит дороги — от лобби к столу, от кабинета к книге. А в углу бард уже тихо подбирает балладу на тот вечер, когда створки распахнутся.',
  },
]

export function V2SitePage() {
  const navigate = useNavigate()
  return (
    <V2ShellLayout
      title="Сайт КриD20"
      subtitle="Официальный свод ещё готовится. Ниже — летопись того, что уже делается за створками."
      activeNav="site"
      forceGuest={!getAccessToken()}
      showCreate={false}
    >
      <article className="v2-site">
        <div className="v2-site__icons" aria-hidden="true">
          {ICONS.map((icon, index) => (
            <span key={icon} className="v2-site__icon">
              <ShellGlyph src={icon} className={index === 1 ? 'v2-site__glyph v2-site__glyph--wide' : 'v2-site__glyph'} />
              {index === 3 ? (
                <>
                  <i className="v2-site__spark" />
                  <i className="v2-site__spark" />
                  <i className="v2-site__spark" />
                </>
              ) : null}
            </span>
          ))}
        </div>
        <h2 className="v2-site__title">Пока куются врата</h2>
        <p className="v2-site__lead">
          За этими створками пахнет каменной пылью и тёплым металлом. Место уже задумано — его только доделывают.
        </p>
        {CHAPTERS.map((chapter) => (
          <section key={chapter.title} className="v2-site__chapter">
            <h3>{chapter.title}</h3>
            <p>{chapter.body}</p>
          </section>
        ))}
        <p className="v2-site__closing">Скоро врата откроются…</p>
        <div className="v2-row">
          <ShellButton size="card" tone="soft" onClick={() => navigate('/characters')}>
            Вернуться к персонажам
          </ShellButton>
          <ShellButton size="card" tone="outline" onClick={() => navigate('/lobbies')}>
            Пока загляните в Лобби
          </ShellButton>
        </div>
      </article>
    </V2ShellLayout>
  )
}
