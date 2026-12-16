"""Insert Giff (AAG/SAS) into the 2014 race catalog.

Revision ID: r17giff01
Revises: r16aarak01
Create Date: 2026-12-16

Adds the missing Astral Adventurer's Guide playable race next to hadozee /
plasmoid / thri-kreen / autognome. Naming from phb2014_race_naming.json is
merged into catalog data.naming on insert.
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r17giff01"
down_revision: Union[str, Sequence[str], None] = "r16aarak01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")
NAMING_SPEC = Path("data/races/phb2014_race_naming.json")
SLUG = "giff"
_RACE_ID_NS = uuid.UUID("c13a7e11-2014-4ace-9ace-0b08face0caf")


def _spec_path(path: Path) -> Path:
    if path.is_file():
        return path
    return Path(__file__).resolve().parents[2] / path


def race_entry_id(slug: str) -> str:
    return str(uuid.uuid5(_RACE_ID_NS, f"race:2014:{slug}"))


def load_giff() -> dict[str, Any]:
    payload = json.loads(_spec_path(SETTING_SPEC).read_text(encoding="utf-8"))
    for race in payload.get("races") or []:
        if race.get("slug") == SLUG:
            return dict(race)
    raise RuntimeError(f"setting race catalog missing slug {SLUG}")


def load_giff_naming() -> dict[str, Any] | None:
    payload = json.loads(_spec_path(NAMING_SPEC).read_text(encoding="utf-8"))
    by_slug = payload.get("by_slug") or {}
    naming = by_slug.get(SLUG)
    return dict(naming) if isinstance(naming, dict) else None


def _lookup_id(conn: Any, slug: str) -> str | None:
    row = conn.execute(
        sa.text(
            """
            SELECT id FROM catalog_entries
            WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
            """
        ),
        {"slug": slug},
    ).mappings().first()
    return str(row["id"]) if row else None


def upsert_giff(conn: Any) -> None:
    race = load_giff()
    naming = load_giff_naming()
    data = dict(race)
    if naming:
        data["naming"] = naming
    params = {
        "slug": SLUG,
        "name_ru": race.get("name_ru") or SLUG,
        "name_en": race.get("name_en"),
        "parent_id": None,
        "source": race.get("source") or "aag",
        "sort_order": int(race.get("sort_order") or 304),
        "data": json.dumps(data, ensure_ascii=False),
        "is_active": bool(race.get("selectable", True)),
    }
    existing = _lookup_id(conn, SLUG)
    if existing:
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET name_ru = :name_ru,
                    name_en = :name_en,
                    parent_id = CAST(:parent_id AS uuid),
                    source = :source,
                    sort_order = :sort_order,
                    data = CAST(:data AS jsonb),
                    is_active = :is_active,
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {**params, "id": existing},
        )
        return
    conn.execute(
        sa.text(
            """
            INSERT INTO catalog_entries (
                id, kind, slug, name_ru, name_en, rules_edition,
                parent_id, source, external_ref, data, sort_order, is_active
            ) VALUES (
                CAST(:id AS uuid),
                'race',
                :slug,
                :name_ru,
                :name_en,
                '2014',
                CAST(:parent_id AS uuid),
                :source,
                NULL,
                CAST(:data AS jsonb),
                :sort_order,
                :is_active
            )
            """
        ),
        {**params, "id": race_entry_id(SLUG)},
    )


def upgrade() -> None:
    upsert_giff(op.get_bind())


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET is_active = false, updated_at = now()
            WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
            """
        ),
        {"slug": SLUG},
    )
