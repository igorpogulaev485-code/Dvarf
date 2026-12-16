"""Upsert aasimar VGtM + MPMM catalog rows; keep VGtM selectable.

Revision ID: r18aasiv01
Revises: r17giff01
Create Date: 2026-12-16

PR B: VGtM alongside MPMM. Sync heal text (= level), branch trait cards /
racial_resources, and force is_active/selectable for aasimar_vgtm forks
(in case prod still reflects historical b08race deactivation).
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r18aasiv01"
down_revision: Union[str, Sequence[str], None] = "r17giff01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MPMM_SPEC = Path("data/races/mpmm_race_catalog_spec.json")
SLUGS: tuple[str, ...] = (
    "aasimar",
    "aasimar_vgtm",
    "aasimar_protector",
    "aasimar_scourge",
    "aasimar_fallen",
)
_RACE_ID_NS = uuid.UUID("c13a7e11-2014-4ace-9ace-0b08face0caf")


def race_entry_id(slug: str) -> str:
    return str(uuid.uuid5(_RACE_ID_NS, f"race:2014:{slug}"))


def load_touched_races() -> dict[str, dict[str, Any]]:
    raw = json.loads(MPMM_SPEC.read_text(encoding="utf-8"))
    races = raw.get("races") if isinstance(raw, dict) else None
    if not isinstance(races, list):
        raise RuntimeError(f"invalid race catalog spec: {MPMM_SPEC}")
    out: dict[str, dict[str, Any]] = {}
    for row in races:
        if not isinstance(row, dict):
            continue
        slug = row.get("slug")
        if slug in SLUGS:
            out[str(slug)] = row
    missing = [slug for slug in SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"aasimar slugs missing from MPMM spec: {missing}")
    return out


def _lookup_id(conn: Any, slug: str) -> str | None:
    row = conn.execute(
        sa.text(
            """
            SELECT id FROM catalog_entries
            WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
            LIMIT 1
            """
        ),
        {"slug": slug},
    ).mappings().first()
    return str(row["id"]) if row else None


def upsert_race(conn: Any, race: dict[str, Any]) -> None:
    slug = str(race["slug"])
    parent_slug = race.get("parent_slug")
    parent_id = _lookup_id(conn, str(parent_slug)) if parent_slug else None
    if parent_slug and not parent_id:
        # Parent may be this batch; use deterministic id when inserting together.
        parent_id = race_entry_id(str(parent_slug))
    selectable = bool(race.get("selectable", True))
    params = {
        "slug": slug,
        "name_ru": race.get("name_ru") or slug,
        "name_en": race.get("name_en"),
        "parent_id": parent_id,
        "source": race.get("source") or "mpmm",
        "sort_order": int(race.get("sort_order") or 0),
        "data": json.dumps(race, ensure_ascii=False),
        "is_active": selectable,
    }
    existing = _lookup_id(conn, slug)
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
        {**params, "id": race_entry_id(slug)},
    )


def apply_catalog(conn: Any) -> None:
    races = load_touched_races()
    ordered = sorted(races.values(), key=lambda row: 0 if not row.get("parent_slug") else 1)
    for race in ordered:
        upsert_race(conn, race)
    # Explicit activate — mirrors r13 ACTIVATE_SLUGS after historical b08 deactivate.
    for slug in SLUGS:
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET is_active = true, updated_at = now()
                WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
                """
            ),
            {"slug": slug},
        )
        row = conn.execute(
            sa.text(
                """
                SELECT id, data FROM catalog_entries
                WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
                LIMIT 1
                """
            ),
            {"slug": slug},
        ).mappings().first()
        if not row:
            continue
        data = dict(row["data"] or {})
        if data.get("selectable") is False:
            data["selectable"] = True
            conn.execute(
                sa.text(
                    """
                    UPDATE catalog_entries
                    SET data = CAST(:data AS jsonb), updated_at = now()
                    WHERE id = CAST(:id AS uuid)
                    """
                ),
                {"id": str(row["id"]), "data": json.dumps(data, ensure_ascii=False)},
            )


def upgrade() -> None:
    apply_catalog(op.get_bind())


def downgrade() -> None:
    # Keep rows; do not hide VGtM again — heal/combat live in frontend.
    pass
