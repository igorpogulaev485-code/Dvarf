"""Refresh setting-race catalog rows left out of the races 2014 data slice.

Revision ID: r14setrace01
Revises: b14bgcat01
Create Date: 2026-12-14

Kalashtar, vedalken, Simic hybrid, grung, locathah, verdan, kender, leonin,
satyr musical instrument choice.
Existing characters pick up fixed languages, fixed skills, and darkvision
when the sheet opens. Chosen skills still need a new create.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14setrace01"
down_revision: Union[str, Sequence[str], None] = "b14bgcat01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")
MPMM_SPEC = Path("data/races/mpmm_race_catalog_spec.json")

TOUCHED_SLUGS: tuple[str, ...] = (
    "kalashtar",
    "vedalken",
    "simic_hybrid",
    "grung",
    "locathah",
    "verdan",
    "kender",
    "leonin",
    "satyr",
)


def _spec_path(path: Path) -> Path:
    if path.is_file():
        return path
    return Path(__file__).resolve().parents[2] / path


def load_touched_races() -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for spec in (SETTING_SPEC, MPMM_SPEC):
        payload = json.loads(_spec_path(spec).read_text(encoding="utf-8"))
        for race in payload.get("races", []):
            slug = race.get("slug")
            if slug in TOUCHED_SLUGS:
                found[str(slug)] = race
    missing = [slug for slug in TOUCHED_SLUGS if slug not in found]
    if missing:
        raise RuntimeError(f"setting race migration missing slugs: {missing}")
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
