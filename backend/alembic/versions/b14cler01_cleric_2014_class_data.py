"""2014 cleric class data + TCE additional cleric spells (cleric-data slice).

Revision ID: b14cler01
Revises: b14barb01
Create Date: 2026-12-26

Validates cleric_2014 feature pack; syncs spell catalog tags for TCE Additional Cleric Spells.
Keep in sync with frontend/public/spells-2014.json and tceAdditionalClericSpells.ts.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text

revision: str = "b14cler01"
down_revision: Union[str, Sequence[str], None] = "b14barb01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TCE_ADDITIONAL_CLERIC_SPELL_SLUGS: tuple[str, ...] = (
    "aura_of_vitality",
    "aura_of_life",
    "spirit_shroud",
    "summon_celestial",
    "sunbeam",
    "sunburst",
    "circle_of_power",
    "death_ward",
)

REHOME_FROM_BASE: tuple[str, ...] = (
    "aura_of_vitality",
    "aura_of_life",
    "spirit_shroud",
    "summon_celestial",
    "death_ward",
    "circle_of_power",
)

SUN_ADD: tuple[str, ...] = ("sunbeam", "sunburst")

ARCANA_DOMAIN_SLUG = "arcana_domain"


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


def _load_cleric_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/cleric_2014.json")).read_text(encoding="utf-8"),
    )
    features = payload.get("features") or []
    by_id = {f.get("id"): f for f in features if isinstance(f, dict)}
    add = by_id.get("additional_cleric_spells")
    if not isinstance(add, dict) or add.get("optional") is not True:
        raise RuntimeError("additional_cleric_spells must be optional TCE feature")
    corona = by_id.get("corona_of_light")
    if isinstance(corona, dict) and corona.get("resource"):
        raise RuntimeError("corona_of_light must not have limited resource")
    arcana = (payload.get("subclasses") or {}).get(ARCANA_DOMAIN_SLUG) or []
    arcana_by_id = {f.get("id"): f for f in arcana if isinstance(f, dict)}
    for circle in (6, 7, 8, 9):
        fid = f"arcane_mastery_{circle}"
        row = arcana_by_id.get(fid)
        if not isinstance(row, dict):
            raise RuntimeError(f"missing {fid} in subclasses.{ARCANA_DOMAIN_SLUG}")
        choice = row.get("choice") if isinstance(row.get("choice"), dict) else None
        if not choice or choice.get("options_from") != f"cleric_arcane_mastery_wizard_{circle}":
            raise RuntimeError(f"{fid} choice options_from mismatch")
    return payload


def upgrade() -> None:
    _load_cleric_pack()
    conn = op.get_bind()

    # Add cleric + TCE marker (rehome slugs may already lack cleric in classes).
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              jsonb_set(
                COALESCE(data, '{}'::jsonb),
                '{classes}',
                COALESCE(data->'classes', '[]'::jsonb) || '"cleric"'::jsonb,
                true
              ),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"cleric"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'classes', '[]'::jsonb) ? 'cleric'
            """
        ),
        {"slugs": list(SUN_ADD)},
    )
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"cleric"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'tce_additional_classes', '[]'::jsonb) ? 'cleric'
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_CLERIC_SPELL_SLUGS)},
    )

    # Strip cleric from base list for rehome slugs; TCE gate is frontend + marker.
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
                WHERE value <> 'cleric'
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
                WHERE value <> 'cleric'
              ),
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_CLERIC_SPELL_SLUGS)},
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
                WHERE value <> 'cleric'
              ),
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:sun)
            """
        ),
        {"sun": list(SUN_ADD)},
    )
    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{classes}',
              COALESCE(data->'classes', '[]'::jsonb) || '"cleric"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'classes', '[]'::jsonb) ? 'cleric'
            """
        ),
        {"slugs": list(REHOME_FROM_BASE)},
    )