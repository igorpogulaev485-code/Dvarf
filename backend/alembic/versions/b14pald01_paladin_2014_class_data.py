"""2014 paladin class data + TCE additional paladin spells (paladin-data slice).

Revision ID: b14pald01
Revises: b14cler01
Create Date: 2026-12-26

Validates paladin_2014 feature pack; syncs spell catalog tags for TCE Additional Paladin Spells.
Keep in sync with frontend/public/spells-2014.json and tceAdditionalPaladinSpells.ts.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text

revision: str = "b14pald01"
down_revision: Union[str, Sequence[str], None] = "b14cler01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TCE_ADDITIONAL_PALADIN_SPELL_SLUGS: tuple[str, ...] = (
    "spirit_shroud",
    "summon_celestial",
    "gentle_repose",
    "prayer_of_healing",
    "warding_bond",
)

REHOME_FROM_BASE: tuple[str, ...] = (
    "spirit_shroud",
    "summon_celestial",
)

TCE_ONLY_ADD: tuple[str, ...] = (
    "gentle_repose",
    "prayer_of_healing",
    "warding_bond",
)


def _find(rel: Path) -> Path:
    candidates = [
        Path.cwd() / rel,
        Path.cwd() / "backend" / rel,
        Path(__file__).resolve().parents[2] / rel,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(f"file not found: {rel}; tried {candidates}")


def _load_paladin_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/paladin_2014.json")).read_text(encoding="utf-8"),
    )
    features = payload.get("features") or []
    by_id = {f.get("id"): f for f in features if isinstance(f, dict)}
    add = by_id.get("additional_paladin_spells")
    if not isinstance(add, dict) or add.get("optional") is not True:
        raise RuntimeError("additional_paladin_spells must be optional TCE feature")
    if by_id.get("aura_improvements"):
        raise RuntimeError("aura_improvements must be removed (T-C14)")
    return payload


def upgrade() -> None:
    _load_paladin_pack()
    conn = op.get_bind()

    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"paladin"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'tce_additional_classes', '[]'::jsonb) ? 'paladin'
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_PALADIN_SPELL_SLUGS)},
    )

    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{classes}',
              (
                SELECT COALESCE(jsonb_agg(value), '[]'::jsonb)
                FROM jsonb_array_elements_text(COALESCE(data->'classes', '[]'::jsonb)) AS value
                WHERE value <> 'paladin'
              ),
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
            """
        ),
        {"slugs": list(REHOME_FROM_BASE)},
    )


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              (
                SELECT COALESCE(jsonb_agg(value), '[]'::jsonb)
                FROM jsonb_array_elements_text(
                  COALESCE(data->'tce_additional_classes', '[]'::jsonb)
                ) AS value
                WHERE value <> 'paladin'
              ),
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_PALADIN_SPELL_SLUGS)},
    )
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{classes}',
              COALESCE(data->'classes', '[]'::jsonb) || '"paladin"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'classes', '[]'::jsonb) ? 'paladin'
            """
        ),
        {"slugs": list(REHOME_FROM_BASE)},
    )