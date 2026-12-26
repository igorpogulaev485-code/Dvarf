#!/usr/bin/env python3
"""One-off patch for bard-data slice; run from repo root."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FE = ROOT / "frontend/src/shared/dnd/data/bard_2014.json"
BE = ROOT / "backend/data/classes/features/bard_2014.json"
SPEC = ROOT / "backend/data/classes/phb2014_class_catalog_spec.json"
SEED = ROOT / "backend/data/classes/subclass_catalog_seed_2014.json"
SPELLS = ROOT / "frontend/public/spells-2014.json"

NAME_FIXES = {
    "Бардовское вдохновение": "Вдохновение барда",
    "Дополнительные заклинания барда": "Дополнительные заклинания",
    "Многогранность барда": "Многогранность барда",
    "Доп. владения": "Дополнительные навыки",
    "Доп. магические тайны": "Дополнительные магические тайны",
    "Расцвет клинка": "Росчерк клинка",
    "Теневые предания": "Знание тени",
    "Сказания извне": "Истории с того света",
}


def walk_names(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == "name_ru" and isinstance(v, str) and v in NAME_FIXES:
                obj[k] = NAME_FIXES[v]
            else:
                walk_names(v)
    elif isinstance(obj, list):
        for item in obj:
            walk_names(item)


def patch_bard_pack(path: Path) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    walk_names(data)
    for feat in data.get("features", []):
        if feat.get("id") == "bardic_inspiration" and feat.get("summary_ru"):
            feat["summary_ru"] = (
                "Бонусным действием дай союзнику кость вдохновения (число = мод. Хар., мин. 1). "
                "Кость: к6 (1 ур.), к8 (5), к10 (10), к12 (15). До 5 ур. сброс на прод. отдыхе; "
                "с Источником вдохновения — и на коротком."
            )
            res = feat.get("resource") or {}
            if res.get("pool_name_ru") == "Бардовское вдохновение":
                res["pool_name_ru"] = "Вдохновение барда"
        if feat.get("id") == "bardic_versatility":
            feat["summary_ru"] = (
                "TCE (опционально): при Увеличении характеристик можешь заменить одну компетентность "
                "на другой навык с владением (без компетентности) либо одно известное заклинание барда "
                "на другое того же круга."
            )
        choice = feat.get("choice")
        if choice and choice.get("options"):
            choice["options"] = [
                "feat" if o == "feat_coming_soon" else o for o in choice["options"]
            ]
        if feat.get("id") in ("expertise_bard_3", "expertise_bard_10"):
            c = feat.get("choice")
            if c:
                c["options_from"] = "expertise_skills"
    for sub_key, sub_feats in (data.get("subclasses") or {}).items():
        for feat in sub_feats:
            if sub_key == "college_of_lore" and feat.get("id") == "cutting_words":
                feat["name_ru"] = "Острое словцо"
            if feat.get("id") == "peerless_skill":
                feat["summary_ru"] = (
                    "При проверке характеристики: потрать вдохновение, брось кость вдохновения и "
                    "добавь к броску; после броска, до объявления результата."
                )
            if feat.get("id") == "blade_flourish":
                feat["summary_ru"] = (
                    "При действии Атака +10 фт. скорости до конца хода. 1×/ход при попадании оружием: "
                    "потрать вдохновение — доп. урон кости и Оборонительный, Режущий или Мобильный росчерк."
                )
                res = feat.get("resource") or {}
                if "flourish" in str(res.get("pool_name_ru", "")).lower():
                    res["pool_name_ru"] = "Росчерк клинка"
            if feat.get("id") == "cutting_words" and "слышит" in feat.get("summary_ru", ""):
                feat["summary_ru"] = feat["summary_ru"].replace("тебя слышит", "видишь")
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def patch_starting_equipment() -> None:
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    for row in spec.get("classes", []):
        if row.get("slug") != "bard":
            continue
        starts = row.get("starting_equipment") or []
        if any(s.get("id") == "c" for s in starts):
            break
        starts.insert(
            2,
            {
                "id": "c",
                "label_ru": "Вариант C",
                "summary_ru": "Любое простое оружие + дипломатский или артистский набор + лютня + кожаный + кинжал",
                "items": [
                    {"name": "Простое оружие (на выбор)", "qty": 1},
                    {"name": "Набор дипломата или артиста", "qty": 1},
                    {"name": "Лютня", "qty": 1},
                    {
                        "name": "Кожаный доспех",
                        "qty": 1,
                        "armor_kind": "light",
                        "base_ac": 11,
                    },
                    {"name": "Кинжал", "qty": 1},
                ],
            },
        )
        row["starting_equipment"] = starts
    SPEC.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def patch_subclass_seed() -> None:
    seed = json.loads(SEED.read_text(encoding="utf-8"))
    blurbs = {
        "college_of_glamour": [
            {"title_ru": "Мантия вдохновения", "summary_ru": "Вр. хиты союзникам и перемещение без провоцированных атак."},
            {"title_ru": "Завораживающее выступление", "summary_ru": "Очарование гуманоидов после выступления."},
        ],
        "college_of_whispers": [
            {"title_ru": "Психические клинки", "summary_ru": "Доп. психический урон оружием за кость вдохновения."},
        ],
        "college_of_eloquence": [
            {"title_ru": "Серебряный язык", "summary_ru": "Обман и Убеждение: d20≤9 → 10."},
        ],
        "college_of_creation": [
            {"title_ru": "Частица потенциала", "summary_ru": "Модификаторы броска кости вдохновения."},
        ],
        "college_of_spirits": [
            {"title_ru": "Истории с того света", "summary_ru": "Таблица к12 рассказов за кость вдохновения."},
        ],
    }
    for group in seed.get("classes", []):
        if group.get("parent_slug") != "bard":
            continue
        for sc in group.get("subclasses", []):
            slug = sc.get("slug")
            if slug in blurbs:
                sc["detail_status"] = "detailed"
                sc["features_by_level"] = {"3": blurbs[slug]}
            if slug == "college_of_glamour" and sc.get("notes_ru", "").startswith("Официальный"):
                sc["notes_ru"] = "Коллегия очарования (XGtE): мантия, завораживающее выступление, мантия величия."
    SEED.write_text(json.dumps(seed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def patch_arcane_sword_duplicate() -> None:
    spells = json.loads(SPELLS.read_text(encoding="utf-8"))
    for row in spells:
        if row.get("slug") != "arcane_sword":
            continue
        classes = row.get("data", {}).get("classes") or []
        row["data"]["classes"] = [c for c in classes if c != "bard"]
    SPELLS.write_text(json.dumps(spells, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    patch_bard_pack(FE)
    patch_bard_pack(BE)
    patch_starting_equipment()
    patch_subclass_seed()
    patch_arcane_sword_duplicate()
    print("patched bard 2014 data")


if __name__ == "__main__":
    main()