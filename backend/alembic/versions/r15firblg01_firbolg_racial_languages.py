"""Write firbolg racial languages onto the 2014 catalog row.

Revision ID: r15firblg01
Revises: b14fact01
Create Date: 2026-12-14

The selectable firbolg row lives in the MPMM spec. Its languages are Common,
Elvish and Giant. There is no separate 2014 firbolg slug.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r15firblg01"
down_revision: Union[str, Sequence[str], None] = "b14fact01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MPMM_SPEC = Path("data/races/mpmm_race_catalog_spec.json")
SLUG = "firbolg"


def _spec_path() -> Path:
    if MPMM_SPEC.is_file():
        return MPMM_SPEC
    return Path(__file__).resolve().parents[2] / MPMM_SPEC


def load_firbolg() -> dict[str, Any]:
    payload = json.loads(_spec_path().read_text(encoding="utf-8"))
    for race in payload.get("races", []):
        if race.get("slug") == SLUG:
            return race
    raise RuntimeError("mpmm race migration missing slug: firbolg")


def upgrade() -> None:
    race = load_firbolg()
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
