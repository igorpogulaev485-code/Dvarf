"""2014 bard class data slice (colleges, catalog, duplicate spell list).

Revision ID: b14bard01
Revises: b14art01
Create Date: 2026-12-26

Validates bard_2014 feature pack; refreshes subclass catalog blurbs; drops bard from SRD arcane_sword.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14bard01"
down_revision: Union[str, Sequence[str], None] = "b14art01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

BARD_COLLEGES = (
    "college_of_lore",
    "college_of_valor",
    "college_of_glamour",
    "college_of_swords",
    "college_of_whispers",
    "college_of_eloquence",
    "college_of_creation",
    "college_of_spirits",
)

FEATURES_BY_LEVEL: dict[str, dict[str, list[dict[str, str]]]] = {
    "college_of_glamour": {
        "3": [
            {"title_ru": "Мантия вдохновения", "summary_ru": "Вр. хиты союзникам и перемещение без провоцированных атак."},
            {"title_ru": "Завораживающее выступление", "summary_ru": "Очарование гуманоидов после выступления."},
        ],
    },
    "college_of_whispers": {
        "3": [{"title_ru": "Психические клинки", "summary_ru": "Доп. психический урон оружием за кость вдохновения."}],
    },
    "college_of_eloquence": {
        "3": [{"title_ru": "Серебряный язык", "summary_ru": "Обман и Убеждение: d20≤9 → 10."}],
    },
    "college_of_creation": {
        "3": [{"title_ru": "Частица потенциала", "summary_ru": "Модификаторы броска кости вдохновения."}],
    },
    "college_of_spirits": {
        "3": [{"title_ru": "Истории с того света", "summary_ru": "Таблица к12 рассказов за кость вдохновения."}],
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


def _load_bard_pack() -> dict[str, Any]:
    return json.loads(
        _find(Path("data/classes/features/bard_2014.json")).read_text(encoding="utf-8"),
    )


def upgrade() -> None:
    _load_bard_pack()
    conn = op.get_bind()
    for slug in BARD_COLLEGES:
        if slug not in FEATURES_BY_LEVEL:
            continue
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
            continue
        data = row[1] if isinstance(row[1], dict) else json.loads(row[1] or "{}")
        data["features_by_level"] = FEATURES_BY_LEVEL.get(slug, data.get("features_by_level") or {})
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

    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
                data,
                '{classes}',
                COALESCE(
                    (
                        SELECT jsonb_agg(elem)
                        FROM jsonb_array_elements_text(COALESCE(data->'classes', '[]'::jsonb)) AS elem
                        WHERE elem <> 'bard'
                    ),
                    '[]'::jsonb
                ),
                true
            ),
            updated_at = NOW()
            WHERE kind = 'spell'
              AND slug = 'arcane_sword'
              AND rules_edition = '2014'
            """
        ),
    )


def downgrade() -> None:
    pass