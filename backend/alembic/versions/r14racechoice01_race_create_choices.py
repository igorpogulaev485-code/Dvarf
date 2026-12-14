"""Refresh race catalog rows that gained create-time choice fields.

Revision ID: r14racechoice01
Revises: r14yuanuses01
Create Date: 2026-12-14

half_elf_high: one SCAG heritage trait instead of weapons plus cantrip.
warforged: tool proficiency choice for Specialized Design.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14racechoice01"
down_revision: Union[str, Sequence[str], None] = "r14yuanuses01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PHB_SPEC = Path("data/races/phb2014_race_catalog_spec.json")
SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")

TOUCHED_SLUGS: tuple[str, ...] = ("half_elf_high", "warforged")


def _spec_path(path: Path) -> Path:
    if path.is_file():
        return path
    here = Path(__file__).resolve()
    candidate = here.parents[2] / path
    return candidate


def load_touched_races() -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for spec in (PHB_SPEC, SETTING_SPEC):
        payload = json.loads(_spec_path(spec).read_text(encoding="utf-8"))
        for race in payload.get("races", []):
            slug = race.get("slug")
            if slug in TOUCHED_SLUGS:
                found[str(slug)] = race
    missing = [slug for slug in TOUCHED_SLUGS if slug not in found]
    if missing:
        raise RuntimeError(f"race choice migration missing slugs: {missing}")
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
    # Data-only refresh. Previous catalog snapshot is not stored.
    return
