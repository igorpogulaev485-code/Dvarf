#!/usr/bin/env python3
"""names-texts-low: dnd.su names, RU text cleanup, feat picker labels. Run from repo root."""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
NAME_FIXES_PATH = ROOT / "backend/data/patches/classes2014_names_ru.json"

CLASS_PACKS = [
    "barbarian",
    "bard",
    "cleric",
    "druid",
    "monk",
    "paladin",
    "sorcerer",
    "warlock",
    "wizard",
    "artificer",
]

TS_NAME_FILES = [
    ROOT / "frontend/src/shared/dnd/warlockInvocations.ts",
    ROOT / "frontend/src/shared/dnd/artificerInfusions.ts",
    ROOT / "frontend/src/shared/dnd/sorcererMetamagic.ts",
    ROOT / "frontend/src/shared/dnd/monkElementalDisciplines.ts",
    ROOT / "frontend/src/shared/dnd/druidLandChoices.ts",
    ROOT / "frontend/src/shared/dnd/featureChoiceOptionLabel.ts",
]

TEXT_SUBSTRINGS: list[tuple[str, str]] = [
    ("(Божественный канал / доменное умение — см. PHB)", ""),
    (" (см. PHB)", ""),
    ("оглушён", "ошеломлён"),
    ("оглушен", "ошеломлён"),
    ("грома к", "звуком к"),
    ("+1к8 грома", "+1к8 урона звуком"),
    ("+2к8 грома", "+2к8 урона звуком"),
    ("телепатически", "устно"),
    ("звездами/растениями", "животными и растениями"),
    ("Large или", "Большим или"),
    ("Large≤ (Demigod)", "Большим или Огромным"),
    ("Demigod Size", "Demiurgic Colossus"),
    ("Размер полубога", "Демиург-колосс"),
    ("4 иллюзии; обмен реакцией", "до 4 копий; перемещение бонусным действием"),
    ("и Божественный канал", ""),
    ("Очки чародейства", "Единицы чародейства"),
    ("Гибкое колдовство", "Свободное заклинательство"),
    ("Чародейская универсальность", "Универсальность чародея"),
    ("Магическое наставление", "Волшебное указание"),
    ("Восстановление чародея", "Чародейское восстановление"),
    ("d6 (1), d8 (5), d10 (10), d12 (15)", "к6 (1 ур.), к8 (5), к10 (10), к12 (15)"),
    ("с Источник магии", "с Источником вдохновения"),
    ("d20≤9 → 10", "к20 ≤ 9 считается как 10"),
    ("Кость BI", "кость вдохновения"),
    ("кости BI", "кости вдохновения"),
    ("Бардовское вдохновение", "Вдохновение барда"),
    ("mage armor", "доспех мага"),
    ("eldritch blast", "мистический заряд"),
    ("feat_coming_soon", "feat"),
]


def load_name_fixes() -> dict[str, str]:
    fixes = json.loads(NAME_FIXES_PATH.read_text(encoding="utf-8"))
    extra = {
        "Иной покровитель": "Потусторонний покровитель",
        "Мистические воззвания": "Таинственные воззвания",
        "Дар договора": "Предмет договора",
        "Мистический арканум": "Таинственный арканум",
        "Мистический мастер": "Таинственный мастер",
        "Магическое мастерство": "Магический мастеровой",
        "Инфузия предмета": "Инфузирование предмета",
        "Знаток магических предметов": "Учёный по магическим предметам",
        "Контрчары": "Контрочарование",
        "Магические тайны": "Тайны магии",
        "Вневременное тело": "Безвременное тело",
        "Звериные заклинания": "Заклинания зверя",
        "Природное восстановление": "Естественное восстановление",
        "Поступь земли": "Тропами земли",
        "Страж природы": "Покровительство природы",
        "Возложение рук": "Наложение рук",
        "Мучительный заговор": "Мучительный взрыв",
        "Речь зверей": "Животная речь",
    }
    fixes.update(extra)
    return fixes


def apply_text_substrings(value: str) -> str:
    out = value
    for old, new in TEXT_SUBSTRINGS:
        if old in out:
            out = out.replace(old, new)
    return out


def walk_json(obj: Any, name_fixes: dict[str, str]) -> None:
    if isinstance(obj, dict):
        for key, val in obj.items():
            if isinstance(val, str):
                patched = name_fixes.get(val, val)
                patched = apply_text_substrings(patched)
                obj[key] = patched
            else:
                walk_json(val, name_fixes)
        choice = obj.get("choice")
        if isinstance(choice, dict):
            opts = choice.get("options")
            if isinstance(opts, list):
                choice["options"] = [
                    "feat" if o == "feat_coming_soon" else o for o in opts
                ]
    elif isinstance(obj, list):
        for item in obj:
            walk_json(item, name_fixes)


def patch_cleric_features(data: dict[str, Any]) -> None:
    by_id: dict[str, dict[str, Any]] = {}

    def collect(feat: dict[str, Any]) -> None:
        fid = feat.get("id")
        if fid:
            by_id[fid] = feat

    for feat in data.get("features", []):
        collect(feat)
    for feats in (data.get("subclasses") or {}).values():
        for feat in feats:
            collect(feat)

    if m := by_id.get("master_of_nature"):
        m["name_ru"] = "Мастер природы"
        m["summary_ru"] = (
            "Бонусным действием можешь устно указать очарованным животным и растениям, "
            "что они должны делать в свой следующий ход."
        )
        scale = m.get("scale") or {}
        scale["label_ru"] = "Очарованные животные и растения"
        by_level = scale.get("by_level") or {}
        if "17" in by_level:
            by_level["17"] = "устные команды бонусным действием"
        m["scale"] = scale

    if s := by_id.get("supreme_healing"):
        s["summary_ru"] = s.get("summary_ru", "").replace(
            "заклинаниями и Божественный канал", "заклинаниями"
        )
        if "Божественный канал" in s.get("summary_ru", ""):
            s["summary_ru"] = (
                "Лечение заклинаниями всегда использует максимум на костях."
            )

    if d := by_id.get("improved_duplicity"):
        d["name_ru"] = "Улучшенная двуличность"

    if t := by_id.get("motion_of_truth"):
        pass

    if e := by_id.get("embodiment_of_the_law"):
        e["summary_ru"] = (
            "С 6 ур.: добавляешь к одному подготовленному заклинанию Очарования (1+ круг) "
            "время «1 действие» в атрибут времени наложения."
        )
    if w := by_id.get("orders_wrath"):
        w["summary_ru"] = (
            "С 17 ур.: после урона заклинанием или Божественным ударом цель "
            "с Божественным ударом (гром/небесная кара и т.п.) совершает спасбросок Мудрости "
            "или получает оглушение до конца твоего следующего хода."
        )
    if ds := by_id.get("divine_strike_tempest"):
        ds["summary_ru"] = "Раз в ход +1к8 урона звуком к урону оружия (+2к8 с 14)."
    if tb := by_id.get("thunderbolt_strike"):
        tb["summary_ru"] = (
            "При уроне электричеством существу Большим или меньше — можно оттолкнуть на 10 фт."
        )

    vis = by_id.get("visions_of_the_past")
    if vis and "см. PHB" in vis.get("summary_ru", ""):
        vis["summary_ru"] = (
            "Медитация 1 мин.: читать историю предмета или места в пределах 30 фт."
        )


def patch_barbarian(data: dict[str, Any]) -> None:
    meta = data.get("meta") or {}
    src = meta.get("source", "")
    if isinstance(src, str) and "bmt" in src:
        meta["source"] = src.replace("bmt", "bigby")
        data["meta"] = meta
    giants = (data.get("subclasses") or {}).get("path_of_the_giant") or []
    for feat in giants:
        if feat.get("id") == "demigod_size":
            feat["id"] = "demiurgic_colossus"
            feat["name_en"] = "Demiurgic Colossus"
            feat["name_ru"] = "Демиург-колосс"
            feat["summary_ru"] = (
                "В ярости можешь стать Огромным или остаться Большим (+10 фт. досягаемости); "
                "Мощный бросок может метать существ Большого или меньше."
            )
        if feat.get("id") == "mighty_impel":
            scale = feat.get("scale") or {}
            by_level = scale.get("by_level") or {}
            by_level["14"] = "Большим или Огромным"
            scale["by_level"] = by_level
            feat["scale"] = scale


def patch_bard_notes(data: dict[str, Any]) -> None:
    meta = data.get("meta") or {}
    notes = meta.get("notes_ru", "")
    if notes:
        meta["notes_ru"] = apply_text_substrings(notes)
        data["meta"] = meta


def patch_sorcerer_meta(data: dict[str, Any]) -> None:
    meta = data.get("meta") or {}
    if meta.get("notes_ru"):
        meta["notes_ru"] = apply_text_substrings(meta["notes_ru"])
        data["meta"] = meta


def patch_class_pack(path: Path, name_fixes: dict[str, str]) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    walk_json(data, name_fixes)
    slug = path.stem.replace("_2014", "")
    if slug == "cleric":
        patch_cleric_features(data)
    if slug == "barbarian":
        patch_barbarian(data)
    if slug == "bard":
        patch_bard_notes(data)
    if slug == "sorcerer":
        patch_sorcerer_meta(data)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def patch_ts_name_files(name_fixes: dict[str, str]) -> None:
    pat = re.compile(r"(nameRu:\s*['\"])([^'\"]+)(['\"])")
    label_pat = re.compile(r"(labelRu:\s*['\"])([^'\"]+)(['\"])")
    for path in TS_NAME_FILES:
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        original = text

        def repl(m: re.Match[str]) -> str:
            val = m.group(2)
            return m.group(1) + name_fixes.get(val, val) + m.group(3)

        text = pat.sub(repl, text)
        text = label_pat.sub(repl, text)
        if text != original:
            path.write_text(text, encoding="utf-8")


def patch_class_grants() -> None:
    path = ROOT / "frontend/src/shared/dnd/classGrants.ts"
    text = path.read_text(encoding="utf-8")
    replacements = {
        "Сумка с компонентами": "Мешочек с компонентами",
        "Магический фокус": "Магическая фокусировка",
        "Фокус компонентов": "Мешочек или фокусировка",
    }
    for old, new in replacements.items():
        text = text.replace(f"item('{old}')", f"item('{new}')")
        text = text.replace(f"labelRu: '{old}'", f"labelRu: '{new}'")
    path.write_text(text, encoding="utf-8")


def patch_spells_arcane_sword() -> None:
    spells_path = ROOT / "frontend/public/spells-2014.json"
    spells = json.loads(spells_path.read_text(encoding="utf-8"))
    changed = False
    for row in spells:
        if row.get("slug") != "arcane_sword":
            continue
        row["is_active"] = False
        data = row.get("data") or {}
        classes = data.get("classes") or []
        data["classes"] = [c for c in classes if c != "bard"]
        row["data"] = data
        changed = True
    if changed:
        spells_path.write_text(
            json.dumps(spells, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )


def patch_catalog_equipment_labels() -> None:
    spec_path = ROOT / "backend/data/classes/phb2014_class_catalog_spec.json"
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    subs = {
        "Сумка с компонентами": "Мешочек с компонентами",
        "Магический фокус": "Магическая фокусировка",
        "Набор исследователя": "Набор путешественника",
    }
    for cls in spec.get("classes", []):
        if cls.get("slug") not in {"sorcerer", "warlock", "wizard"}:
            continue
        for pack in cls.get("starting_equipment", []):
            for key in ("summary_ru",):
                if pack.get(key):
                    for old, new in subs.items():
                        pack[key] = pack[key].replace(old, new)
            for it in pack.get("items") or []:
                name = it.get("name")
                if name in subs:
                    it["name"] = subs[name]
    spec_path.write_text(
        json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def main() -> None:
    name_fixes = load_name_fixes()
    for slug in CLASS_PACKS:
        for rel in (
            ROOT / f"frontend/src/shared/dnd/data/{slug}_2014.json",
            ROOT / f"backend/data/classes/features/{slug}_2014.json",
        ):
            if rel.is_file():
                patch_class_pack(rel, name_fixes)
    patch_ts_name_files(name_fixes)
    patch_class_grants()
    patch_catalog_equipment_labels()
    patch_spells_arcane_sword()
    print("patched classes2014 names-texts-low")


if __name__ == "__main__":
    main()