# Dvarf UI Kit — контракт фронтенда

**Статус:** закрыт и обязателен для всей UI-разработки.  
**Доски:** [`boards/`](boards/) · сводная карта: [`boards/dvarf-ui-kit-catalog-final.jpg`](boards/dvarf-ui-kit-catalog-final.jpg)

Этот документ — **источник правды** по визуалу и паттернам. Любой агент / PR, который трогает `frontend/`, обязан ему следовать. Отклонения — только с явного ok Игоря и обновления этого файла + доски.

Skill для агентов: [`.cursor/skills/dvarf-ui-kit/SKILL.md`](../../.cursor/skills/dvarf-ui-kit/SKILL.md)

---

## 1. Токены

### Нейтрали (общие, не перекрашиваем темой)

| Token | Hex | Роль |
|-------|-----|------|
| `--ink` | `#2d2d2a` | основной текст |
| `--muted` | `#6f675c` | вторичный текст |
| `--panel` | `#fbf7ec` | фон панелей / пергамент |
| `--line` | `#e0d8c7` | бордеры |
| `--card` | `#fffdf8` | вложенные поверхности |
| `--danger` | `#b42318` | только деструктив |
| `--warn` | `#b54708` | предупреждение (мало хитов, уязвимость) |
| `--down` | `#b42318` | «вниз» / без сознания (совпадает с danger) |

### Тема аккаунта (`--accent` / `--accent-soft`)

Одна палитра = **и** 6 тем кабинета, **и** identity характеристик.

| id | Имя | Accent | Soft | = характеристика | Роль |
|----|-----|--------|------|------------------|------|
| `str` | Медь | `#9a4a32` | `#f3e0d6` | СИЛ | тёплая, не-зелёная |
| `dex` | Хвоя | `#3d6b5a` | `#dcece4` | ЛОВ | прохладный зелёный |
| `con` | Охра | `#8a6a2f` | `#f1e6c8` | ТЕЛ | земля |
| `int` | Чернила | `#3f5f8a` | `#dde6f2` | ИНТ | не-зелёная |
| `wis` | **Листва** | `#5a6b3d` | `#e5ecd4` | МДР | **дефолт новых аккаунтов** |
| `cha` | Слива | `#7a4a6e` | `#efe0ea` | ХАР | не-зелёная |

Тема меняет **только** `--accent` и `--accent-soft` (кнопки, tabs, filters, panel titles, hot-bar on, sticky chrome).  
Пергамент и danger **не** зависят от темы.

> Миграция: текущий прод-olive `#4c663d` при restyle сходится к дефолту **Листва** `#5a6b3d`.

### Типографика

- **Display:** `Source Serif 4` → `--font-display` (заголовки панелей, бренд, аббревиатуры СИЛ/ЛОВ/…)
- **UI:** `IBM Plex Sans` → интерфейс, кнопки, поля

Доска: [`boards/dvarf-ui-kit-spec.jpg`](boards/dvarf-ui-kit-spec.jpg)

---

## 2. Характеристики — всегда вариант A

> **LOCK (Wave A rail candy):** зафиксировано с Игорем — две строки, полные имена, клик по названию сворачивает, без ▾ в краю. Не откатывать без нового согласования.

## 2a. Рельс характеристик · высота колонки — LOCK

> **LOCK (Play Desk rail height):** одобрено Игорем **16.11.2026** («Идеально!!!!!») после [#483](https://github.com/igorpogulaev485-code/Dvarf/pull/483).  
> Не менять без нового явного согласования Игоря.

Breakpoint: **`min-width: 960px`** (широкий Play Desk). Ниже 960 — без вложенного скролла рельса; мобильное поведение **не менять**.

| Правило | Деталь |
|---------|--------|
| Высота левой | `min(своё содержимое, высота центральной колонки `.play-desk__stage`)` |
| Короче центра | колонка заканчивается по содержимому; **без** пустоты внутри и **без** вложенной прокрутки |
| Выше центра | высота фиксируется по **низу центра**; прокрутка **только** у списка характеристик (`.abil-column__list` / `play-desk-compact__list--scroll`) |
| Низ рельса | пассивы, владения, «Можно позже» остаются **видимы** под списком |
| Пересчёт | сворачивание/разворачивание карточек и смена содержимого/вкладок центра → высота пересчитывается |
| Центр / справа | не растягиваются из‑за левой (`align-items: start` на `.play-desk__body`) |

Реализация: `usePlayDeskRailCap` (`frontend/src/features/characters/minimalSheet/usePlayDeskRailCap.ts`) + CSS var `--play-desk-stage-h` / класс `is-rail-capped` в `21-ability-rail.css`.  
Selfcheck: `npm run selfcheck:abilities-rail-cap` (рядом `selfcheck:abilities-column-scroll`).  
Канон стола: [`../PLAY_DESK_SOURCE_OF_TRUTH.md`](../PLAY_DESK_SOURCE_OF_TRUTH.md) (п. «Rail характеристик»).

**Статус:** LOCK.

---

## 2b. Шапка стола — LOCK

> **LOCK (Wave A header):** зафиксировано с Игорем 2026-10-12 — «Идеал». Не откатывать без нового согласования.  
> **Эталон UIKIT-03 (принят Игорем 14.11.2026):** текущий вид шапки + ScrollRow хот/навыков — kit-компоненты в `frontend/src/ui/`. Витрина: `/dev/ui-kit-etalon`.

Компоненты / паттерны этого этапа (`PlayDeskHeader`, `deskIcons.tsx`):

| Компонент | Правило |
|-----------|---------|
| Who 3-row | 1) Имя · Раса · Мировоззрение · издание · 2) чипы классов · 3) XP-дорожка |
| XP band | под полоской: **floor** · **ещё N** · **nextThreshold** (`formatXp`) |
| Vital card | иконка · значение · подпись (КД / Скор. / Иниц. / БМ) |
| Speed modes | теги лаз./плав./полёт **друг под другом** (узкий блок) |
| Chip stack | Вдохн. / Истощ. столбиком |
| Tools stack | монеты / Отдых столбиком; death справа от HP **без прыжка** |
| HP | tabular-nums, запас под трёхзначные |
| Death | opaque `#fff` card + череп; не wash / не fade opacity |
| Coin tip | hover ≈ зм + разбивка; клик → pad |
| deskIcons | shield / boot / bolt / badge / coin / rest / spark / skull |

### CodeBlock (атом, W-API-13)

`CodeBlock` в `frontend/src/ui/CodeBlock.tsx` — `<pre><code>` для справки и примеров.
Варианты: `overflow="scroll"` (дефолт, горизонтальная прокрутка внутри рамки) и
`overflow="wrap"` (перенос длинных строк). Стили `.ui-code-block*` в `01-tokens-base.css`.
Страница `/help/world-import` использует `wrap`, чтобы на 390px curl/JSON читались целиком.
Без page-level CSS: длинный код не должен вылезать за край экрана.

### BarChart (атом, ADM-03 / ADM-08)

`BarChart` в `frontend/src/ui/BarChart.tsx` — столбцы по дням для раздела «Метрики».
Пропсы: `items` (`label`, `value`, опционально `title`), `height`, `caption`, `totalLabel`,
`labelEvery` (`auto` | число), `emptyLabel`. Над рядом — итог за период и подпись максимума;
слева ось 0…max; при наведении или тапе — подсказка из `title` (например «16.11 — 3 регистрации»).
Стили `.ui-bar-chart*` в `01-tokens-base.css`. Столбцы `flex: 1 1 0` без `min-width` — **30 дней
влезают в ширину рамки** (в т.ч. на 390); при `labelEvery="auto"` подписи дат — первая, последняя
и каждая 5-я. Цвет столбца — `var(--accent)`. Без page-level CSS админки.

### Pagination (атом, ADM-08)

`Pagination` в `frontend/src/ui/Pagination.tsx` — общий пагинатор списков админки.
В одну строку: «‹ Назад», номера с сокращением (`1 … 4 5 6 … 281`), «Вперёд ›», первая/последняя.
Инструменты в одну строку: «Перейти к [№] [Перейти] · На странице [20 ▾]» — компактный
`Input` (`type=number`, `narrow`, placeholder «№») и `Select`, без вертикального `Field`.
На `max-width: 390px` — компакт «‹ N / M ›» + та же строка инструментов.
Пропсы: `page`, `totalPages`, `total`, `pageSize`, `onPageChange`, `onPageSizeChange`.
Хелпер `buildPaginationItems`. Стили `.ui-pagination*` в `01-tokens-base.css`.
Номер страницы и размер хранит адрес (`?page=&page_size=`), не атом. Без page-level CSS.

### StatTile + MetricGrid (атомы, ADM-03)

`StatTile` — плитка: крупное число, мелкая подпись (`value`, `label`).
`MetricGrid` — сетка плиток с опциональным подзаголовком группы (`title`, `children`).
Сетка: 2 колонки по умолчанию (390), 3 с `min-width: 960px` (1024), 4 с `min-width: 1280px` (1440).
Стили `.ui-stat-tile*` / `.ui-metric-grid*` в `01-tokens-base.css`. Без CSS в фиче админки.

### Textarea (атом, ADM-04)

`Textarea` в `frontend/src/ui/Textarea.tsx` — многострочное поле на классах `ui-input ui-textarea`
и размерах `ui-input--sm/md/lg` (как `Input` / `Select`). Стиль `.ui-textarea` уже в
`02-cards-join-lobby.css` (resize, min-height). Для формы «Написать нам» в кабинете и
заметки админа в очереди обратной связи. Без page-level CSS.

### DiceFab + FloatingPanel + BottomSheet + Stepper (атомы, DICE-01)

Свободный бросок кубиков на готовом листе (не мастер, не лобби):

| Kit | Файл | Лицо |
|-----|------|------|
| `DiceFab` | `ui/DiceFab.tsx` | компактная кнопка d20, `is-on` когда панель открыта; класс `no-print` |
| `FloatingPanel` | `ui/FloatingPanel.tsx` | плавающая панель у якоря (≥960): Esc / клик мимо / ×; тело скроллится |
| `BottomSheet` | `ui/BottomSheet.tsx` | нижний лист на узком экране (частичная высота, body scroll lock) |
| `Stepper` | `ui/Stepper.tsx` | компактный − / число / + в одну высоту контроля; ширина по содержимому |

Стили `.ui-dice-fab*` / `.ui-floating-*` / `.ui-bottom-sheet*` / `.ui-stepper*` /
`.dice-roller-panel*` в `01-tokens-base.css`. FAB справа внизу; «хвост» только у
прокручиваемых списков заклинаний/атак и `::after` у `.play-desk__stage` (не у
`.play-desk__left` / рельса — LOCK §2a). Before-скрины 2014: `scripts/dice-before-from-main.sh`.
Фича: `frontend/src/features/diceRoller/`. Без page-level CSS и без правок `index.css`.

### intentionalActivate + «Только себе» (DICE-02a)

| Kit / helper | Файл | Лицо |
|--------------|------|------|
| `intentionalActivateProps` | `ui/intentionalActivate.ts` | pointer down/move/click: бросок только если сдвиг ≤10px (тап ≠ прокрутка) |
| `ToggleChip` «Только себе» | панель `DiceRollerPanel` | рядом с преим./помехой; виден только за открытым столом; on = броски не уходят в ленту |

Журнал панели — вкладка «Мои». Кнопка «броски» на листе открывает тот же журнал через
`openDiceJournal`.

### JournalTab + DiceFaces + RevealButton (DICE-02b)

| Kit | Файл | Лицо |
|-----|------|------|
| `JournalTab` | `ui/JournalTab.tsx` | вкладки «Мои» / «Стол» в журнале панели |
| `DiceFaces` | `ui/DiceFaces.tsx` | плашки костей (отброшенные приглушены, нат-20/нат-1) в ленте и панели |
| `RevealButton` | `ui/RevealButton.tsx` | «Раскрыть» скрытый бросок мастера |
| `ToggleChip` «Скрытый бросок» | `SessionDigitalRollPanel` | только у ведущих на странице сессии |

Стили `.ui-journal-tab*` / `.ui-dice-face*` / `.ui-reveal-btn` / `.session-digital-roll` в
`01-tokens-base.css`. За столом цифровой бросок считает сервер (`POST …/rolls/digital`);
живой куб по-прежнему `POST …/rolls`. Без page-level CSS.

### Эталон 14.11.2026 — kit atoms (не менять вид без ok)

| Kit | Файл | Лицо |
|-----|------|------|
| `ScrollRow` | `ui/ScrollRow.tsx` | одна строка, fade + круглая ‹ › только с стороны, куда можно крутить (хот + навыки) |
| `ResourcePips` | `ui/ResourcePips.tsx` | квадратики зарядов, gap 4px |
| `ChipStack` | `ui/ChipStack.tsx` | столбик равных плиток (Вдохн./Истощ. · зм/Отдых) |
| `ClassChip` / `ClassChipRow` | `ui/ClassChip.tsx` | класс над архетипом; мультикласс рядом; overflow → `+N` DetailsMenu (класс / архетип / ур.), без скролла |
| `XpTrack` | `ui/XpTrack.tsx` | полоса XP + подпись «… · до ур. N — X» |
| `VitalTile` / `VitalTileMenu` | `ui/VitalTile.tsx` | иконка над числом, подпись под; КД: IconShield + число + «Щит» (без «КД» на лице, title = Класс доспеха); `VitalTileMenu` — `+N` → `DetailsMenu` (телефон); десктоп: клик по плитке скорости → тот же body (`SpeedModesMenuBody`), лицо плитки без изменений |
| `Chip` + `DetailsMenu` | `ui/Chip.tsx`, `ui/DetailsMenu.tsx` | эффект «название + бонус», tip hover/tap; «+N» поповер |

Доска LOCK: [`desk-header-lock`](boards/dvarf-ui-kit-desk-header-lock.jpg) · состояния: [`header-states`](boards/dvarf-ui-kit-desk-header-states.jpg) · [`header-death`](boards/dvarf-ui-kit-desk-header-death.jpg) · [`header-dense`](boards/dvarf-ui-kit-desk-header-dense.jpg) · tip: [`coin-tip`](boards/dvarf-ui-kit-desk-coin-tip.jpg) · icons: [`desk-icons`](boards/dvarf-ui-kit-desk-icons.jpg)

---

## 2c. Заклинания стола — LOCK

> **LOCK (Wave A spells):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Compact = бой | список готовых, пипы spent, **Каст**, деталка по карточке |
| Настройки | диалог setup (не «полностью»): характеристика, Сл./атака (derived), ячейки макс., договор, Гримуар/Подготовить |
| Договор · ур. ячеек | **авто** по таблице колдуна PHB; вручную только макс. |
| Сл. спас. / Атака | `8+БМ+мод` / `БМ+мод` — только readout, не поля |
| По таблице | подставить макс. ячеек / договор / подготовку из PHB; spent не сбрасывать |
| Новые заклинания | только через **Гримуар** (без «Своё homebrew» в настройках) |
| Icons | `spellIcons.tsx` — книга / шляпа / ✨ / фокус / мешочек / конц. / ритуал |

Доски Wave A: [`spells`](boards/dvarf-ui-kit-spells.jpg) · [`spell-icons`](boards/dvarf-ui-kit-spell-icons.jpg)

### Wave MC (мультикласс) — на ok Игоря → LOCK

> Кадры с **реального** клона Квакка (Art15 / Warlock5). Wave A boards не удалять.  
> Полный LOCK Wave MC — после явного ok Игоря (этот блок = candidate).

| Правило MC | Смысл |
|------------|--------|
| Шапка профилей | Строка на класс: label · хар-ка · Сл · атака (merge только если итоги совпали) |
| Meta budgets | `Изобретатель n/n · Колдун n/n · Гримуар 3` — не безымянное `заг.` |
| Cast | DC/атака от `class_slug`; dual picker; rest labels на путях ячейки |
| Гримуар | Полки по классу + alone-max; глаголы §2.5 |
| Create | Обзор кастеров + «Выбрать заклинания» per class |
| Classic P3 | Таблица профилей при ≥2 кастерах |

Доски Wave MC (из кадров M3–M6):

| Доска | Файл |
|-------|------|
| Profiles | [`spells-mc-profiles`](boards/dvarf-ui-kit-spells-mc-profiles.jpg) |
| Rows | [`spells-mc-row`](boards/dvarf-ui-kit-spells-mc-row.jpg) |
| Cast | [`spells-mc-cast`](boards/dvarf-ui-kit-spells-mc-cast.jpg) |
| Budgets | [`spells-mc-budgets`](boards/dvarf-ui-kit-spells-mc-budgets.jpg) |
| Grimoire | [`spells-mc-grimoire`](boards/dvarf-ui-kit-spells-mc-grimoire.jpg) |
| Create | [`create-mc-spells`](boards/dvarf-ui-kit-create-mc-spells.jpg) |

План: [`MULTICLASS_SPELL_ABILITY_PLAN.md`](../MULTICLASS_SPELL_ABILITY_PLAN.md).

## 2d. Атаки стола — LOCK

> **LOCK (Wave A attacks):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Compact = бой | hit/dmg toast, удерж./взять, ресурсы, расходники |
| Настройки | диалог setup (не «полностью» на stage): оверрайды карточек + **Своё** |
| Официальное оружие | из **инвентаря** (сцена Исследование) → карточка атаки |
| Своё | кастомная атака без строки лута |
| Природное | с расы, в настройках read-only |
| Icons | `attackIcons.tsx` — ближнее / дальнее / ресурс / расходник |

Левый блок (`AbilitySkillsColumn`):

- у каждой характеристики **свой identity-цвет** (полоска + label + Сп on + навыки);
- identity **не** перекрашивается темой аккаунта;
- навык = pip + имя + число: кружок `нет → влад. → эксп.`; **число → бросок** (как LSS);
- Пр — число → бросок проверки; Сп — pip владения + число → бросок спасброска;
- название характеристики → разборка (бафы); ▾ сворачивает навыки;
- база → эффективный (`16 → 18`);
- шапка в две строки: полное название · число/`→eff` + Пр/Сп;
- пассивы — glance-карточки; CTA «Владения ▸» → drawer (скорости/ТЗ · снаряжение · языки/инструменты); вкладки ЕЩЁ нет;
- **высота колонки** — §2a LOCK (`min(контент, высота stage)` ≥960).

Доски: [`ability-rail-v2`](boards/dvarf-ui-kit-ability-rail-v2.jpg) · [`ability-colors` / вариант A](boards/dvarf-ui-kit-ability-colors.jpg) · [`themes-6`](boards/dvarf-ui-kit-themes-6.jpg)

---

## 3. Паттерны (обязательные)

| Паттерн | Правило |
|---------|---------|
| Panel | `--panel`, title Source Serif в `--accent` |
| Sticky toolbar | на полных панелях (Inventory / Attacks / Texts / Spells…) |
| Filters | chips; active = solid accent |
| Glance → expand | компактная строка → деталь |
| Cards | **только** для interaction; не декор в hero |
| Empty | muted one-liner + CTA soft |
| Danger | outline/confirm; не theme accent |
| Print | единственное место с hairlines / плотным бланком; abilities на бланке всё равно identity A |

Live-эталоны в продукте (уже близки к киту): Inventory, Attacks, Texts.

---

## 4. Карта досок

| Область | Доска |
|---------|-------|
| Foundations | `dvarf-ui-kit-spec.jpg` |
| 6 тем + rail A | `dvarf-ui-kit-themes-6.jpg`, `dvarf-ui-kit-cabinet-theme.jpg` |
| Desk chrome / header LOCK | `dvarf-ui-kit-desk-chrome.jpg`, `dvarf-ui-kit-desk-icons.jpg`, **`dvarf-ui-kit-desk-header-lock.jpg`**, `dvarf-ui-kit-desk-header-states.jpg`, `dvarf-ui-kit-desk-header-death.jpg`, `dvarf-ui-kit-desk-header-dense.jpg`, `dvarf-ui-kit-desk-coin-tip.jpg`, `dvarf-ui-kit-desk-speed-tip.jpg` |
| Pads / dialogs | `dvarf-ui-kit-dialogs-pads.jpg` |
| Rail | `dvarf-ui-kit-ability-rail-v2.jpg`, `dvarf-ui-kit-ability-colors.jpg` |
| Spells LOCK | `dvarf-ui-kit-spells.jpg`, `dvarf-ui-kit-spell-icons.jpg` |
| Spells Wave MC (candidate) | `dvarf-ui-kit-spells-mc-profiles.jpg`, `…-mc-row.jpg`, `…-mc-cast.jpg`, `…-mc-budgets.jpg`, `…-mc-grimoire.jpg`, `dvarf-ui-kit-create-mc-spells.jpg` |
| Combat attacks compact + settings | line icons in `attackIcons.tsx`; chrome = `desk-chrome` §E; setup = `AttacksSettingsDialog` (§2d) |
| Features / companions / attunement / ЕЩЁ | `dvarf-ui-kit-features-companions.jpg` |
| Rest / create / toast / list | `dvarf-ui-kit-rest-create-app.jpg` |
| Auth | `dvarf-ui-kit-auth.jpg` |
| Cabinet | `dvarf-ui-kit-cabinet.jpg` |
| AppHeader / lobbies / session | `dvarf-ui-kit-lobbies.jpg` |
| Classic print + sticky | `dvarf-ui-kit-print-sticky.jpg` |
| Сводный каталог | `dvarf-ui-kit-catalog-final.jpg` |

---

## 5. Порядок внедрения (зафиксировано)

**Сначала** — единый кит в **одном** цвете (дефолт Листва): токены, паттерны, rail A, панели/хром. ✅  
**Потом** — выбор темы в кабинете (`data-theme` / `--accent` swap) + режим цветов характеристик и сохранение на аккаунт (§2n).

Почему не наоборот: тема — тонкий слой над токенами. Пока UI на разнобое хардкодов, переключатель цвета даст кашу и двойную работу.

---

## 6. Как наполнять кит, если появится новое

1. Это **атом** (кнопка, chip, field, toast) или **новый паттерн**?
2. Атом → собрать из кита, доска не нужна.
3. Новый паттерн → одна доска: default / on / empty / disabled / danger; проверить на **Листве** и одной не-зелёной теме.
4. Добавить файл в `boards/` + строку в §4 и в `catalog-final`.
5. Согласование с Игорем → только потом код.

### 6a. Иконки — до кода блока

Когда берёмся за блок UI (инвентарь, магия, hot-bar, …):

1. Есть ли в ките / продукте **нужный набор иконок** для кнопок и ролей этого блока?
2. Если **нет** — сначала рисуем/добавляем иконки, кладём в кит (`boards/` + запись здесь), согласование.
3. Только потом верстка/логика chrome блока.

Сейчас есть: иконки под **инвентарь** (и частично texts); **шапка стола LOCK** — `deskIcons.tsx` + доска `desk-header-lock`; **магия LOCK** — `spellIcons.tsx` + доски `spells` / `spell-icons`; **атаки LOCK** — compact + `AttacksSettingsDialog` (§2d), `attackIcons.tsx`.  
**Hot-bar (2026-10-13):** line-icons на полосе (`IconConditions` / `IconConcentration` / `IconPouch` в `deskIcons.tsx`); Отдых в шапке. Каст→концентрация — BUG-019 ✅.  

## 2e. Состояния (hot dialog) — LOCK

> **LOCK (Wave A conditions dialog):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Вход | hot «Состояния» → диалог (не панель Ещё) |
| Секции | Истощение · На персонаже · Быстрый выбор + поиск/своё |
| Быстрый выбор | sheet-chips toggle on/off |
| Истощение | уровни 1–6 + текст отыгрыша стадии |
| Icons | `IconConditions` / `IconExhaustion` (`deskIcons.tsx`) |
| Hot chip | `is-on`, когда есть состояния / истощение; **фиксированная ширина** (`--states`), чипы что влезают + «+N» (только скрытые); клик / «+N» → тот же диалог |

## 2f. Исследование / инвентарь — LOCK

> **LOCK (Wave A explore inventory):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.  
> Паттерн по опыту Боя: **одна поверхность**, не компакт↔полностью.

| Компонент | Правило |
|-----------|---------|
| Stage | `InventoryPanel` сразу (glance→expand строки) |
| Без flip | нет «полностью» / «← компактно» на столе |
| Accordion | одна деталь открыта; expand плотнее (роль-поля + footer) |
| Добавить | Из справочника (`GearPickerDialog` kit) / Своя строка |
| ★ | избранное → расходники боя |
| Meta | ноша · КД · Настройка N/3 в summary |
| Настройка | только из summary → `AttunementDialog` (вкладки ЕЩЁ нет; тот же editor/sheet) |
| Монеты | readout → CoinPad (header wide / panel-local compact) |
| Без PHB-шаблона | броня из справочника или ручные поля; dropdown «Шаблон PHB» убран |
| Заклинания | split справа (как combat/social) |

**Статус:** Идеал / LOCK (ok Игоря 2026-10-13).

## 2g. Общение / тексты — LOCK

> **LOCK (Wave A social texts):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Stage | `TextBlocksPanel` сразу (glance→expand) |
| Без flip | нет «полностью» / «← компактно» |
| Title | `Panel title` (`ui-panel__title`) + lede — как Inventory |
| Expand | multi-open; toolbar `abil-column__toolbar` «Свернуть все / Развернуть все» |
| Порядок | `abil-block__drag` ⋮⋮ + `moveTextBlockBefore` (не стрелки ▲▼) |
| Добавить | sticky «Добавить блок» |
| Вставки | `parts[]`: text / resource / spoiler / divider (+ Вставка меню) |
| Пипсы → hot | ресурс заметки `onHot: false` по умолчанию; ☆ hot / ★ hot |
| Фильтры | Все / Личность / Умения / Заметки / С ресурсом / Скрытые |
| Заклинания | split справа |

**Статус:** Идеал / LOCK.

## 2h. Способности (сводка) — LOCK

> **LOCK (Wave A features summary):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Stage | `ClassFeaturesPanel` сразу (glance→expand строки) |
| Без flip | нет «полностью» / «← компактно» / `PlayDeskFeaturesCompact` |
| Expand | только строки с resource / choice / spend / summon; пассивные — static glance |
| Toolbar | свернуть/развернуть все — только если есть раскрываемые |
| Фильтры | Все / Класс / Подкласс / Черты / С ресурсом / Выбор |
| Строка | имя · роль · scale/ресурс/выбор · превью summary |
| Логика | spend / picks / slot_spend без изменений (контракт feature_resource) |
| Не дублировать | тексты-заметки Общения — отдельно; здесь unlock-движок |

**Статус:** Идеал / LOCK.

## 2i. Напарники — LOCK

> **LOCK (Wave A companions):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Stage | `CompanionsPanel` сразу (glance→expand) |
| Без flip | нет «полностью» / «← компактно» / `PlayDeskCompanionsCompact` |
| Expand | multi-open; toolbar свернуть/развернуть все |
| Добавить | sticky «+ Добавить» → развилка Спутник / Напарник (Dialog) |
| Фильтры | Все / Спутники / Призывы / От умения |
| Строка | имя · тип · КД/HP/скорость · основной |
| Логика | create/update/remove без изменений (`companions.ts`) |

**Статус:** Идеал / LOCK.

## 2j. Владения (rail drawer) — LOCK

> **LOCK (Wave A ownership drawer):** зафиксировано с Игорем 2026-10-13. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Вход | CTA «Владения ▸» под пассивами в ability rail |
| Drawer | скорости/ТЗ · `EquipmentProficienciesPanel` · `LanguagesToolsPanel` |
| Логика | снятие доспеха без владения — как раньше на stage |
| ЕЩЁ | вкладки `ownership` нет; владения не дублируются на stage |

**Статус:** Идеал / LOCK.

## 2k. Основное (IdentityDialog) — LOCK

> **LOCK (Wave A identity dialog):** зафиксировано с Игорем 2026-10-13; черта от мастера — 2026-10-14. Не откатывать без нового согласования.

| Компонент | Правило |
|-----------|---------|
| Вход | клик по аватарке (hint «основное») или строка шапки раса·мировоззрение |
| Dialog | `IdentityDialog` size xl: аватар upload/delete + сборка |
| Секции | Персонаж · Классы · **Черты** · Раса и прошлое |
| Черты | список грантов; CTA **«Мастер выдал черту»** → `FeatSetupDialog`; source `manual`; Убрать только у manual |
| ASI-черта | по-прежнему на 4/6/8… в повышении уровня, не дублировать сюда |
| Сцена ЕЩЁ | нет |

**Статус:** Идеал / LOCK.

## 2l. Hot-bar + концентрация — LOCK

> **LOCK (Wave A hot-bar / BUG-019):** зафиксировано с Игорем 2026-10-13.

| Компонент | Правило |
|-----------|---------|
| Полоса | состояния · концентрация · пипсы ресурсов (Отдых в шапке) |
| Icons | `IconConditions` / `IconConcentration` / `IconPouch` |
| Каст | компакт → `CastSpellDialog` → слот + концентрация атомарно |
| Смена | confirm «Сменить и кастовать», если уже есть другая конц. |
| Урон | HP pad → диалог «Удержал / Сорвалось» (Сл = max(10, урон/2)) |

**Статус:** Идеал / LOCK.

## 2m. Список персонажей (kit + LSS-ценное)

> Не копировать LSS 1:1. Доска: `dvarf-ui-kit-rest-create-app.jpg` §E.

| Компонент | Правило |
|-----------|---------|
| Карточка | glance: круглый аватар · имя (display) · раса · класс ур. · edition · HP-полоска · теги |
| CTA | «Открыть» / «Продолжить»; ⋯ (угол карточки) → классический лист / удалить; без json/clone/pdf |
| Размер | Большие / Средние / Компактные (`sheet-chip`, localStorage `dvarf.characterList.v1`) |
| Теги | цветные pills + фильтр OR; CRUD в диалоге; пока в браузере (account sync — later) |
| Chrome | счётчик в заголовке; Create + sizes + Теги в toolbar |

**Статус:** собрано под кит — **хватит на сейчас**. Ideal/LOCK / polish — **доделать, когда будет время** (не блокер).

## 2n. Личный кабинет · Оформление (Wave B)

> Доски: `dvarf-ui-kit-cabinet.jpg` · `dvarf-ui-kit-cabinet-theme.jpg` · `themes-6`.

| Компонент | Правило |
|-----------|---------|
| Тема аккаунта | 6 swatches → `theme_id` на user → `html[data-theme]` → только `--accent` / `--accent-soft` |
| Дефолт | `wis` Листва |
| Цвета характеристик | `ability_colors`: `identity` (уникальные A, дефолт) **или** `theme` (все блоки = accent) — угодить и «ребит», и «кайф» |
| Chrome кабинета | back-link · title · Panels; danger не theme accent |
| Persist | PATCH `/auth/me`; cache `dvarf.accountAppearance.v1` до getMe |

**Статус:** собираем.

## 2o. Create pipeline 2014 (kit)

> Доска: `dvarf-ui-kit-rest-create-app.jpg` §D. Порядок шагов — **продуктовый**, не иллюстрация на доске.

| Компонент | Правило |
|-----------|---------|
| Порядок | Раса → Черта? → Предыстория → Класс → Характеристики → Прокачка |
| Stepper | done = accent-soft · active = solid accent · locked muted; title Source Serif accent |
| Панели | left/right `--panel`; catalog cards `--card`, selected = accent-soft |
| Filters | chips; active = **solid** accent |
| Method-cards | Массив · Point buy · **Бросок 4d6dl1** · Вручную — крупные interaction cards |
| Бросок | кости на строке (младший в `[]`); «Ещё раз» / «Перебросить все» → `baseAbilities` |
| Footer | ← Назад · **Шаг N из M** · Далее/Готово |
| Empty | `EmptyState` «Пока пусто» |
| Setup | Race / Class / Background / Subclass — `Dialog` + `sheet-chip` / `sheet-chip--block`; логика грантов без изменений |

**Статус:** Идеал / LOCK (ok Игоря 2026-10-13).

## 2p. Что ещё на столе (не LOCK)

| Область | Статус |
|---------|--------|
| **Список персонажей Ideal** | polish когда будет время |
| **Классический бланк** | отдельный print-трек |
| **Теги списка** | sync на аккаунт (сейчас localStorage) |

### Сцены после 13.11 (SC-01 каркас → SC-02 карта)

Согласование Игоря 13.11.2026 (17:42 / 17:52 / 18:05): вернуть логику **сцена → набор функций**, не откатывая T/O/C. Эталон порядка на «Бое» — `a2ea6e18`.

| Уровень | Смысл | SC-02 на «Бое» |
|---------|--------|----------------|
| **А** | всегда видно в сцене | оружие; классовое «каждый ход» (Хитрое / Точное прицеливание / 2-е оружие) чипом у атак |
| **Б** | один клик | PHB/реакции в «Ещё»; укрытие и состояния цели — в окне атаки, свёрнуты за «+ Укрытие / состояние цели» |
| **В** | по контексту | отметки хода только при активном бое (узкая строка, не в «Ещё») |

LOCK-доски §2b–2l не переписываем; меняется порядок и уровень доступа.

### Сцены и плотность после 13.11 (SC-01…SC-07)

Цепочка: **SC-01** каркас → **SC-02** карта боя → **SC-03** остальные сцены → **SC-04** живой стол → **SC-05** тулбар мастера → **SC-06** телефон 390 → **SC-07** плотная шапка и единый ритм кнопок (`--control-h-sm/md/lg`). Состав блоков шапки §2b и смысл контролов не отменяются — только плотность mid/vitals и высоты кнопок/чипов.

### Контролы: размеры (юзабилити / UIKIT-01)

Эталон ритма — улучшения кита (Илья): токены `--control-h-sm/md/lg` (32 / 36 / 44) живут **только в ките** (`01-tokens-base.css`).

| Компонент | Prop / класс | Высота |
|-----------|--------------|--------|
| `Button` | `size="sm"` → `ui-button--sm` | 32 |
| `Button` | `size="md"` (дефолт) | 36 |
| `Button` | `size="lg"` → `ui-button--lg` | 44 |
| `Button` | `ui-button--icon` (квадрат под height size) | как size |
| `SegmentedControl` | `.ui-segmented` / `__item` / `--sm`; active = accent | md 36 / sm 32 |
| `Input` / `NumberInput` | `size`, `narrow`, классы `ui-input--sm/md/lg`, `--narrow`, `--touch`, `--title`, `--slot`, `--prep`, `--center` | по киту |
| `DetailsMenu` | `<details class="ui-menu">` · `__summary` · `__panel` (absolute popover) | summary = lg 44; панель поверх, без reflow тулбара |
| `Select` | native `<select class="ui-input ui-select ui-input--sm\|md\|lg">` | те же высоты, что Input |
| `ScrollRow` | `.ui-scroll-row` · `__edge` · `__chevron` | одна строка; стрелки только на scrollable стороне; fade без hit-area (клик — только ‹/›); у hot `padding-inline: 6px` + `scroll-padding` = ширина fade (snap) |
| `Chip` | `.ui-chip` · `__label` · `__dismiss` · `__tip` | gap label↔× в ките; tip hover / tap |
| `ToggleChip` | `.ui-toggle-chip` · `__main` · `__rest`; `role=checkbox` | двухстрочный выбираемый чип (имя / цена\|причина); on = **solid** `--accent` + белый текст (не soft fill) |
| `ResourcePips` | `.ui-resource-pips` / `.play-desk__pips` | квадрат 18px, gap 4px |

**HOT-01 (хот-панель листа):** карточки ресурсов — однострочное имя (ellipsis + `title`), одна высота; «Состояния»/`hot-label` = `0.78rem` как имена ресурсов; «Состояния» — фикс. ширина/высота + чипы/`+N` (пусто → приглушённое «нет»), клик → `HotConditionsDialog`; один пул класса = одна карточка (`syncFeatureResources` + `collapseSameClassPools`). Ресурсы: max ≤ 5 — квадратики; max > 5 — `текущее/макс` с −/+ (`RESOURCE_PIP_INLINE_MAX = 5`).

**SCN-01 (блок сцен):** «Новый ход» + «Кубики на столе» — в `SceneTurnControls` рядом с норм/преим./помеха/броски (не отдельная карточка). Компетентность на полоске навыков и в рельсе характеристик заметно сильнее владения (фон + ◆ / двойной pip); в title — «владение»/«компетентность». «Пассивы» в `rail-foot` — не sticky (не наезжают на навыки).

**LP-01 (левая панель / рельс):** владение = бледный `--abil-soft` + заполненный pip; компетентность = сплошной `--abil` + белый текст + ◆ / двойной pip (как до LSS-rail, с кружком). Служебные подсказки рельса — в кнопке «?», не абзацем. «Можно позже» свёрнут по умолчанию (`Можно позже · N`); пустой список не показывают. В сетке «Пассивы» — Внимат./Анализ/Прониц. и плитки чувств (`ТЗ` / `СЗ` / `ИЗ` / `ЧВ`, title+aria-label; ТЗ = `DarkvisionSense`, тот же `identity.darkvision`, клик → правка базы); без чувств — три плитки. Ниже — `OwnershipSummary` (Доспехи / Оружие / Инструменты / Языки; чипы wrap до 2 строк, затем `+N`, без обрезки до 1–2 букв). Клик по владениям → drawer «Владения» (без блока скоростей/ТЗ; карточки по высоте содержимого). Доп. скорости — `SpeedModesMenuBody`: телефон `+N`, десктоп клик по плитке скорости (лицо/сетка шапки не трогаем). В редакторе выбранные `.sheet-chip.is-on` = solid `--accent` + ✓; пояснения — в «?». Витрина: `/dev/ui-kit-etalon` § LP-01. **Высота рельса на десктопе (≥960)** — §2a LOCK (не `calc(100dvh…)`; `usePlayDeskRailCap`).

**Запрет:** в стилях страниц/фич нельзя писать `.something .ui-button { min-height/padding/font-size… }`. Нужен вариант — добавь в кит, на экране выбери пропом. Selfcheck: `npm run selfcheck:uikit-no-overrides`.

### UIKIT-02 (мелкий polish прода)

| Место | Правило |
|-------|---------|
| Карточка героя на столе | `.session-table-card__identity` — аватар + имя + ★ компактно; имя в одну строку с ellipsis + `title` |
| Строка оружия | hold = kit `Button` `size="sm"` в `.play-desk-compact__holds` (только раскладка) |
| «Сторона · …» у врага | kit `Button` `size="md"`, как у героя |
| Очередь инициативы | mobile: ellipsis + `title`; desktop ≥960: до 2 строк без обрезки «про…» |
| Тулбар «Награды» / «Ещё» | kit `DetailsMenu` — панель absolute, тулбар не перестраивается |
| Урон / лечение со стола | ряды: Число+тип → Урон+Лечение; `NumberInput`/`Select` size md; без наложений на 390 |
| Play Desk desktop | навыки свёрнуты по умолчанию; список abilities одна колонка; высота левой — §2a (`min(контент, stage)`); body `align-items: start` — центр не тянется из‑за рельса |

## 2r. Play Desk = единственный лист (LOCK)

> **LOCK (Play Desk source of truth):** зафиксировано с Игорем 2026-10-17 после инцидента с фейковым «листом» в превью агента.  
> Полный канон: [`../PLAY_DESK_SOURCE_OF_TRUTH.md`](../PLAY_DESK_SOURCE_OF_TRUTH.md).

| Правило | Деталь |
|---------|--------|
| Эталон | живой прод + доски §2b–2l + код `MinimalSheetEditor` / `PlayDeskHeader` / hot-bar |
| Запрет | второй layout листа; `/dev` mock-стол с самодельной шапкой; скрин фейка как «путь на проде» |
| Classic | только print (`/classic`), не digital Play Desk |
| Скрины для Игоря | `prod` \| `tip Play Desk` \| `dialog-only` \| `ui-kit board` — с подписью |
| ЛСС | референс поведения, **не** визуал стола Dvarf |

**Статус:** LOCK.

## 2q. Хаб лобби (A1) — LOCK

> **LOCK (Lobby Hub A1):** зафиксировано с Игорем 2026-10-15 (превью 8 игроков + скрины a1-roster).  
> **Инцидент 2026-10-16:** `index.css` от forms-adapt затёр блок A1→D1 — состав «поехал» (вертикальный список без карточек/табов).  
> Блок CSS помечен `UI KIT LOCK — Lobby Hub` в `frontend/src/styles/26-lobby-hub-lock.css` (подключён из `frontend/src/index.css`). **Не удалять и не «упрощать»** без ok Игоря + обновления этого § и preflight.

| Компонент | Правило |
|-----------|---------|
| Табы | `.lobby-hub-tabs` sticky; `.lobby-hub-tab` pill; **active = solid `--accent` + белый текст** |
| Состав | `.lobby-member-grid` → 1→2→3→4 колонки (640 / 1000 / 1280); ориентир **~8**, запас до 10 |
| Карточка | `.lobby-member-card`: HP-полоска сверху (ok/warn/down) · аватар-инициал · имя · ур./раса/класс · HP · «Лист/Смотреть» + «Убрать» |
| Ширина хаба | `.page.page--lobby-hub` расширяется media (1120→1560), не узкий 720 на desktop |
| Код комнаты | `.lobby-hub-code__value` mono, accent, копируется кликом |
| Доска / эталон | `boards/dvarf-ui-kit-lobbies.jpg` · артефакты `a1-roster-*-desktop.png` |
| Живой стол (LV-01) | Мобильные вкладки `.session-live-tabs` **подменяют** центр (`is-mobile-tab-*`); подпись третьей вкладки — **«Заметки»** (не «Ещё»). Карточка `.session-table-card` — `min-width` ≥240px, `overflow-wrap: break-word` (не `anywhere`). Десктоп ≥1000: три колонки, центр `minmax(320px, …)`. Кабинет в шапке на мобилке лобби — только в «…» (`app-header--lobby-shell`), не на `/characters`. |

Связанные блоки в том же LOCK-хвосте CSS (тоже священны): Session A2–A3, Journal A4, Chats A5, Notes A6, бой B1–B8, вики C1–C4, артефакты D1 (`.setting-wiki*`, `.setting-artifact*`).

**Статус:** Идеал / LOCK.

### 6b. Логика прода священна

Пиксельный restyle = CSS / className / обёртки.  
Не менять handlers, формулы бросков, cycle навыков, HP/слоты/spend, autosave.  
После слайса — скрин + smoke той же логики.

---

## 7. Запреты

- Не вводить параллельную палитру «на свой вкус».
- Не красить нейтрали и danger темой.
- Не перекрашивать identity характеристик темой аккаунта **по умолчанию** — только если пользователь явно выбрал `ability_colors=theme`.
- Не кодить UI «в обход» досок, если паттерн новый.
- Не возвращать purple-glow / default Inter-only / плоский white dashboard без пергамента.
- Не создавать альтернативный / упрощённый «лист персонажа» или fake Play Desk для демо (§2r).

---

## 8. КриD20 v2 · Этап 1 (фундамент, не прод-оболочка)

Пока прод-страницы живут на Wave A/B. Каркас v2 включается атрибутом `html[data-v2]`.

| Слой | Где |
|------|-----|
| Токены L3/I2, swatch/*, classic/* | `frontend/src/styles/32-v2-foundations.css` |
| Подложки + DiceFab эталон | `frontend/src/styles/33-v2-approved.css`, плитки `frontend/public/v2/bg/` |
| Атомы кита v2 | `frontend/src/ui/{Brand,HelpButton,UserChip,LobbyAvatar,AppearanceBgSwatch,AppearanceAccentSwatch,Sidebar,TabBar,PageHeader,FabCreate,CharacterTile,ClassArt}.tsx` |
| Гравюры 13 классов | `frontend/src/assets/classes-sprite.svg`, разметка в `frontend/src/ui/classSpriteSymbols.ts` |
| DiceFab v2 | `DiceFab` с `placement="float" \| "tab" \| "inline"` |
| AppShell | `frontend/src/features/v2shell/AppShell.tsx` |
| Витрина | `/dev/v2-kit` (только DEV), матрицы состояний в `frontend/src/features/v2shell/V2KitBoard.tsx` |

Брейкпоинты: ≥1440 sidebar 260 · 1024–1439 rail 72 с надписью КриD20 · ≤1023 без сайдбара, TabBar + к20 по центру, прокрутка вплотную к TabBar · 768 две колонки · 390 одна.
