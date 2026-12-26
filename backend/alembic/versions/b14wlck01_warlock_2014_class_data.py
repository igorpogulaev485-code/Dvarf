"""2014 warlock class data + TCE additional warlock spells (warlock-data slice).

Revision ID: b14wlck01
Revises: b14drui01
Create Date: 2026-12-26

Validates warlock_2014 feature pack; syncs spell catalog tags for TCE Additional Warlock Spells.
Keep in sync with frontend/public/spells-2014.json and tceAdditionalWarlockSpells.ts.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text

revision: str = "b14wlck01"
down_revision: Union[str, Sequence[str], None] = "b14drui01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS: tuple[str, ...] = (
    "booming_blade",
    "green_flame_blade",
    "lightning_lure",
    "mind_sliver",
    "sword_burst",
    "intellect_fortress",
    "spirit_shroud",
    "summon_fey",
    "summon_shadowspawn",
    "summon_undead",
    "summon_aberration",
    "mislead",
    "planar_binding",
    "teleportation_circle",
    "summon_fiend",
    "tasha_s_otherworldly_guise",
    "dream_of_the_blue_veil",
    "blade_of_disaster",
    "gate",
    "weird",
)

REHOME_FROM_BASE: tuple[str, ...] = (
    "booming_blade",
    "green_flame_blade",
    "lightning_lure",
    "mind_sliver",
    "sword_burst",
    "intellect_fortress",
    "spirit_shroud",
    "summon_fey",
    "summon_shadowspawn",
    "summon_undead",
    "summon_aberration",
    "summon_fiend",
    "tasha_s_otherworldly_guise",
    "dream_of_the_blue_veil",
    "blade_of_disaster",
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


def _load_warlock_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/warlock_2014.json")).read_text(encoding="utf-8"),
    )
    features = payload.get("features") or []
    by_id = {f.get("id"): f for f in features if isinstance(f, dict)}
    add = by_id.get("additional_warlock_spells")
    if not isinstance(add, dict) or add.get("optional") is not True:
        raise RuntimeError("additional_warlock_spells must be optional TCE feature")
    inv = by_id.get("eldritch_invocations")
    if not inv or (inv.get("name_ru") or "") != "Таинственные воззвания":
        raise RuntimeError("eldritch_invocations must be named Таинственные воззвания")
    return payload


def upgrade() -> None:
    _load_warlock_pack()
    conn = op.get_bind()

    conn.execute(
        text(
            """
            UPDATE catalog_entries
            SET data = jsonb_set(
              COALESCE(data, '{}'::jsonb),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"warlock"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'tce_additional_classes', '[]'::jsonb) ? 'warlock'
            """
        ),
        {"slugs": list(TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS)},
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
                  WHERE value <> 'warlock'
                ),
                true
              ),
              '{tce_additional_classes}',
              COALESCE(data->'tce_additional_classes', '[]'::jsonb) || '"warlock"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:rehome)
              AND COALESCE(data->'classes', '[]'::jsonb) ? 'warlock'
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
              COALESCE(data->'classes', '[]'::jsonb) || '"warlock"'::jsonb,
              true
            ),
            updated_at = now()
            WHERE kind = 'spell'
              AND rules_edition = '2014'
              AND slug = ANY(:slugs)
              AND NOT COALESCE(data->'classes', '[]'::jsonb) ? 'warlock'
            """
        ),
        {
            "slugs": [
                s for s in TCE_ADDITIONAL_WARLOCK_SPELL_SLUGS if s not in REHOME_FROM_BASE
            ]
        },
    )


def downgrade() -> None:
    pass