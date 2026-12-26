"""2014 druid class data + TCE additional druid spells (druid-data slice).

Revision ID: b14drui01
Revises: b14sorc01
Create Date: 2026-12-26

Validates druid_2014 feature pack; syncs spell catalog tags for TCE Additional Druid Spells.
Keep in sync with frontend/public/spells-2014.json and tceAdditionalDruidSpells.ts.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text

revision: str = "b14drui01"
down_revision: Union[str, Sequence[str], None] = "b14sorc01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TCE_ADDITIONAL_DRUID_SPELL_SLUGS: tuple[str, ...] = (
    "protection_from_evil_and_good",
    "augury",
    "continual_flame",
    "enlarge_reduce",
    "summon_beast",
    "aura_of_vitality",
    "elemental_weapon",
    "revivify",
    "summon_fey",
    "divination",
    "fire_shield",
    "summon_elemental",
    "cone_of_cold",
    "flesh_to_stone",
    "symbol",
    "incendiary_cloud",
)

REHOME_FROM_BASE: tuple[str, ...] = (
    "aura_of_vitality",
    "elemental_weapon",
    "divination",
    "summon_beast",
    "summon_fey",
    "summon_elemental",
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


def _load_druid_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/druid_2014.json")).read_text(encoding="utf-8"),
    )
    features = payload.get("features") or []
    by_id = {f.get("id"): f for f in features if isinstance(f, dict)}
    add = by_id.get("additional_druid_spells")
    if not isinstance(add, dict) or add.get("optional") is not True:
        raise RuntimeError("additional_druid_spells must be optional TCE feature")
    wild = by_id.get("wild_shape") or {}
    resource = wild.get("resource") if isinstance(wild.get("resource"), dict) else {}
    if resource.get("unlimited_from_level") != 20:
        raise RuntimeError("wild_shape must have unlimited_from_level 20 for Archdruid")
    return payload


def upgrade() -> None:
    _load_druid_pack()
    conn = op.get_bind()

    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"druid"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'tce_additional_classes', '[]'::jsonb) ? 'druid'
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_DRUID_SPELL_SLUGS)},
    )

    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              jsonb_set(
                COALESCE(data, '{}'::jsonb),
                '{classes}',
                (
                  SELECT COALESCE(jsonb_agg(value), '[]'::jsonb)
                  FROM jsonb_array_elements_text(COALESCE(data->'classes', '[]'::jsonb)) AS value
                  WHERE value <> 'druid'
                ),
                true
              ),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"druid"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:rehome)
              AND COALESCE(data->'classes', '[]'::jsonb) ? 'druid'
            """
        ),
        {"rehome": list(REHOME_FROM_BASE)},
    )

    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{classes}',
              COALESCE(data->'classes', '[]'::jsonb) || '"druid"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'classes', '[]'::jsonb) ? 'druid'
            """
        ),
        {
            "slugs": [
                s
                for s in TCE_ADDITIONAL_DRUID_SPELL_SLUGS
                if s not in REHOME_FROM_BASE
            ]
        },
    )


def downgrade() -> None:
    pass