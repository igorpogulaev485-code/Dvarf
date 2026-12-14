"""Refresh PHB and feral tiefling rows with SCAG heritage choices.

Revision ID: r14tiefscag01
Revises: r14raceimm01
Create Date: 2026-12-14

Devil's Tongue, Hellfire and Winged are create-time choices on the existing
race dialog. Feral stays its own SCAG subrace and receives the same heritage
list. MToF bloodlines are unchanged.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14tiefscag01"
down_revision: Union[str, Sequence[str], None] = "r14raceimm01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PHB_SPEC = Path("data/races/phb2014_race_catalog_spec.json")
TOUCHED_SLUGS: tuple[str, ...] = ("tiefling", "tiefling_feral")


def _spec_path(path: Path) -> Path:
    if path.is_file():
        return path
    here = Path(__file__).resolve()
    return here.parents[2] / path


def load_touched_races() -> dict[str, dict[str, Any]]:
    payload = json.loads(_spec_path(PHB_SPEC).read_text(encoding="utf-8"))
    found: dict[str, dict[str, Any]] = {}
    for race in payload.get("races", []):
        slug = race.get("slug")
        if slug in TOUCHED_SLUGS:
            found[str(slug)] = race
    missing = [slug for slug in TOUCHED_SLUGS if slug not in found]
    if missing:
        raise RuntimeError(f"tiefling scag migration missing slugs: {missing}")
    return found


def upgrade() -> None:
    conn = op.get_bind()
    for slug, race in load_touched_races().items():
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
            {"slug": slug, "data": json.dumps(race, ensure_ascii=False)},
        )


def downgrade() -> None:
    return
