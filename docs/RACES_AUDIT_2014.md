# Аудит рас PHB 2014 (каталог → попап → apply/revoke → прод)

**SoT продукта (B2):** официальные книги 2014 + наша структура каталога.  
ttg.club / dnd.su — исторический gap-check / импорт, не SoT продукта.

Исторические зеркала аудита: [ttg.club / 5e14](https://5e14.ttg.club/races) · [dnd.su](https://dnd.su/race/).  
Прод tip: `cursor/race-level-unlocks-f10e` · http://201.34.132.252/ · alembic `m2b3c4d5e6f7`  
Гибкий ASI: `preset=tasha_flexible` (+2/+1 **или** три +1).

| Раса | ttg/dnd.su разновидности | В каталоге | Попап forks | Prod verify | Заметки |
|------|--------------------------|------------|-------------|-------------|---------|
| Дварф | 6: горный/холмовой PHB, дуэргар MTF, щитовой/золотой SCAG, метка опеки ERLW | ✅ 6 | ✅ `subrace_required` | ✅ | |
| Эльф | PHB 3 + MToF 3 + метка тени ERLW + бледный EGW + астральный AAG | ✅ 9 | ✅ | ✅ | `a0b1` |
| Полурослик | PHB 2 + SCAG + ERLW 2 + лотосден EGW | ✅ 6 | ✅ | ✅ | `a0b1` |
| Гном | PHB 2 + глубинный + метка письма | ✅ 4 | ✅ | ✅ | |
| Человек | PHB + variant + 5 меток ERLW | ✅ 6 | ✅ optional | ✅ | |
| Драконорождённый | PHB + 3 FTD | ✅ 3 | ✅ optional | ✅ | |
| Полуэльф | PHB + SCAG 4 + ERLW 2 | ✅ 6 | ✅ optional | ✅ | |
| Полуорк | PHB + метка поиска | ✅ 1 | ✅ optional | ✅ | |
| Тифлинг | PHB + MToF 8 + SCAG feral | ✅ 9 | ✅ optional | ✅ | |

## Волна 2 — MPMM (корни combobox)

Спека: `backend/data/races/mpmm_race_catalog_spec.json` (40 строк: 24 корня + forks).  
Без дублей PHB-подрас: дуэргар / эладрин / морской эльф / шадар-кай / глубинный гном — остаются forks у PHB-родителей.

| Раса | В каталоге | Попап forks | Prod verify | Заметки |
|------|------------|-------------|-------------|---------|
| Ааракокра, багбир, … (корни без forks) | ✅ | — | ✅ | flexible ASI + Common+1 |
| Дженази | ✅ parent + 4 | ✅ `subrace_required` | ✅ | воздух / земля / огонь / вода |
| Аасимар | ✅ root MPMM + `aasimar_vgtm` + forks | ✅ VGtM: защитник / каратель / падший | ✅ | MPMM: heal ПБк4, «Небесное откровение» с 3 ур.; VGtM: heal = уровень, ветки на Бою с 3 ур. (PR B) |
| Шифтер | ✅ parent + 4 | ✅ `subrace_required` | ✅ | зверошкур / длиннозуб / быстроног / дикий охотник |
| Гит | ✅ parent + 2 | ✅ `subrace_required` | ✅ | гитъянки / гитцерай (больше не два корня) |
| Кобольд | ✅ parent + 3 | ✅ `subrace_required` | ✅ | наследия: хитрость / неповиновение / драконье чародейство |

## Волна 3 — setting books (корни combobox)

Спека: `backend/data/races/setting_race_catalog_spec.json` (26 корней после B-08: + EEPC ааракокра/дженази ×4, + EGW драконокровный/равенит).  
Срез с dnd.su минус уже залитые PHB/MPMM; без UA/Plane Shift/homebrew.

**B-08 (2026-11-12):** эладрин / морской эльф / шадар-кай / дуэргар в PHB-спеке переведены на тексты MPMM; расовый полёт гейтится средним/тяжёлым доспехом; миграция `b08race9f4c2` (down `b07feat8d3a1`).

| Блок | Расы | Prod verify |
|------|------|-------------|
| SAS/AAG | хадози, плазмоид, три-крин, автогном, гифф | ✅ гифф — PR A (каталог + лист) |
| VRGtR | дампир, ведьмакровка, возрождённый | ✅ |
| ERLW | калаштар, кованый | ✅ |
| GGR | локсодон, ведалкен, гибрид Симик | ✅ |
| MOT/SCC | леонин, соволин | ✅ |
| Прочее | грунг, локата, вердан, кендер | ✅ |

## Чеклист на расу

1. Список разновидностей на ttg (или dnd.su как зеркало).
2. Строки в `backend/data/races/phb2014_race_catalog_spec.json` + alembic upsert.
3. В попапе: только корни в combobox; forks внутри Dialog с меткой source.
4. Apply/revoke ASI + ledger (`race_grant`).
5. Deploy + DB/UI: число children, `subrace_required`.
6. Уровневые/метовые заклинания: `racial_spells[].unlock_level` + `grant` (`innate` | `spell_list`).

## Расовые заклинания: innate vs список метки

| `grant` | Когда на лист | Подготовка |
|---------|---------------|------------|
| `innate` | `уровень ≥ unlock_level` | всегда готово, вне лимита подготовки |
| `spell_list` | есть Spellcasting/Pact Magic | чип «Метка»; игрок готовит как классовое |

Детект кастера (`characterHasCasterClass`):
1. Базовый класс с фичей Spellcasting/Pact (full/pact/half_up с 1 ур.; half-паладин/следопыт с 2 ур.).
2. Иначе архетип: EK / Arcane Trickster с 3 ур. класса (по тексту `subclass_name`).
3. Мультикласс: достаточно **одного** подходящего класса — пересинк на level-up / смене класса / подкласса / −1 уровня.

Пример: `mark_of_shadow` — малая иллюзия + невидимость@3 (innate); таблица 1–5 круга только кастеру (`spell_list`).

## Инфра-заметка

Prod tip: `cursor/race-level-unlocks-f10e` · alembic `m2b3c4d5e6f7`.
