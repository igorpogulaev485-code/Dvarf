"""2014 artificer class data slice (TCoE / ERftLW).

Revision ID: b14art01
Revises: b14wiz01
Create Date: 2026-12-26

Validates artificer_2014 feature pack; refreshes catalog subclass feature blurbs.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14art01"
down_revision: Union[str, Sequence[str], None] = "b14wiz01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

ARTIFICER_SPECIALISTS = ("alchemist", "artillerist", "battle_smith", "armorer")

FEATURES_BY_LEVEL: dict[str, dict[str, list[dict[str, str]]]] = {
    "alchemist": {
        "3": [
            {"title_ru": "Инструменты алхимика", "summary_ru": "Владение инструментами алхимика."},
            {"title_ru": "Экспериментальный эликсир", "summary_ru": "Бонусным: одна из шести смесей."},
        ],
        "5": [{"title_ru": "Доп. атака", "summary_ru": "Две атаки при действии Атака."}],
        "9": [{"title_ru": "Знаток алхимии", "summary_ru": "Бонус урона/лечения заклинаний + мод. Инт."}],
        "15": [
            {"title_ru": "Восстанавливающие реагенты", "summary_ru": "Вр. хиты при выпивании эликсира."},
            {"title_ru": "Химическое мастерство", "summary_ru": "Бесплатное малое восстановление."},
        ],
    },
    "artillerist": {
        "3": [
            {"title_ru": "Инструменты резчика", "summary_ru": "Владение инструментами резчика по дереву."},
            {"title_ru": "Мистическая пушка", "summary_ru": "Спутник-пушка: огнемёт, баллиста или защитник."},
        ],
        "5": [{"title_ru": "Магическое огнестрельное", "summary_ru": "Посох/жезл/иджезл как фокус; без инструментов резчика."}],
        "9": [{"title_ru": "Взрывная пушка", "summary_ru": "Детонация пушки при уроне."}],
        "15": [{"title_ru": "Укреплённая позиция", "summary_ru": "Укрытие наполовину рядом с пушкой."}],
    },
    "battle_smith": {
        "3": [
            {"title_ru": "Инструменты кузнеца", "summary_ru": "Владение; воинское оружие."},
            {"title_ru": "Готов к бою", "summary_ru": "Магическое оружие — Инт для атаки/урона."},
            {"title_ru": "Стальной защитник", "summary_ru": "Конструкт-спутник."},
        ],
        "5": [{"title_ru": "Доп. атака", "summary_ru": "Две атаки при действии Атака."}],
        "9": [{"title_ru": "Магический импульс", "summary_ru": "Мод. Инт раз / прод.: урон или лечение."}],
        "15": [{"title_ru": "Улучшенный защитник", "summary_ru": "Защитник +2 КД; отражение наносит урон."}],
    },
    "armorer": {
        "3": [
            {"title_ru": "Магический доспех", "summary_ru": "Доспех-фокус; без требования Силы."},
            {"title_ru": "Модель доспеха", "summary_ru": "Страж или Диверсант."},
        ],
        "5": [{"title_ru": "Доп. атака", "summary_ru": "Две атаки при действии Атака."}],
        "9": [{"title_ru": "Модификации доспеха", "summary_ru": "+2 инфузии только на части доспеха."}],
        "15": [{"title_ru": "Совершенный доспех", "summary_ru": "Реакция Стража или мерцание Диверсанта."}],
    },
}


def _find(rel: Path) -> Path:
    candidates = [
        Path.cwd() / rel,
        Path.cwd() / "backend" / rel,
        Path(__file__).resolve().parents[2] / rel,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(f"file not found: {rel}")


def _load_artificer_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/artificer_2014.json")).read_text(encoding="utf-8"),
    )
    inf = next((f for f in payload.get("features") or [] if f.get("id") == "infuse_item"), None)
    if not inf or not inf.get("choice"):
        raise RuntimeError("artificer infuse_item missing")
    return payload


def upgrade() -> None:
    _load_artificer_pack()
    conn = op.get_bind()
    for slug in ARTIFICER_SPECIALISTS:
        row = conn.execute(
            sa.text(
                """
                SELECT id, data FROM catalog_entries
                WHERE kind = 'subclass'
                  AND slug = :slug
                  AND rules_edition = '2014'
                LIMIT 1
                """
            ),
            {"slug": slug},
        ).first()
        if row is None:
            raise RuntimeError(f"subclass {slug} missing from catalog")
        data = row[1] if isinstance(row[1], dict) else json.loads(row[1] or "{}")
        data["features_by_level"] = FEATURES_BY_LEVEL.get(slug, {})
        data["detail_status"] = "detailed"
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb), updated_at = NOW()
                WHERE id = :id
                """
            ),
            {"id": row[0], "data": json.dumps(data, ensure_ascii=False)},
        )


def downgrade() -> None:
    pass