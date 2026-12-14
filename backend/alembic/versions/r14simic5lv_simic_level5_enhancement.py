"""Refresh Simic Hybrid catalog row with the book animal enhancement lists.

Revision ID: r14simic5lv
Revises: r14tiefscag01
Create Date: 2026-12-14

Level 1: manta glide, nimble climber, underwater adaptation.
Level 5: a different enhancement, including grappling appendages, carapace,
and acid spit. The sheet asks for the second pick from level 5.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14simic5lv"
down_revision: Union[str, Sequence[str], None] = "r14tiefscag01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")
SLUG = "simic_hybrid"


def _spec_path() -> Path:
    if SETTING_SPEC.is_file():
        return SETTING_SPEC
    return Path(__file__).resolve().parents[2] / SETTING_SPEC


def load_simic_hybrid() -> dict[str, Any]:
    payload = json.loads(_spec_path().read_text(encoding="utf-8"))
    for race in payload.get("races", []):
        if race.get("slug") == SLUG:
            return race
    raise RuntimeError("setting race migration missing slug: simic_hybrid")


def upgrade() -> None:
    race = load_simic_hybrid()
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = CAST(:data AS jsonb),
                updated_at = now()
            WHERE kind = 'race'
              AND rules_edition = '2014'
              AND slug = :slug
            """
        ),
        {"slug": SLUG, "data": json.dumps(race, ensure_ascii=False)},
    )


def downgrade() -> None:
    return
