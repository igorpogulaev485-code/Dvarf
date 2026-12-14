"""Write race damage and condition immunities onto catalog rows.

Revision ID: r14raceimm01
Revises: b14featch01
Create Date: 2026-12-14

Grung: immunity to poison damage and the poisoned condition.
Warforged: immunity to disease, as the catalog text already states.
Other catalog fields stay. The sheet reads the new lists from the grant.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14raceimm01"
down_revision: Union[str, Sequence[str], None] = "b14featch01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")
TOUCHED_SLUGS: tuple[str, ...] = ("grung", "warforged")
PATCH_KEYS = ("damage_immunities", "condition_immunities")


def _spec_path(path: Path) -> Path:
    candidates = [
        path,
        Path.cwd() / path,
        Path.cwd() / "backend" / path,
        Path(__file__).resolve().parents[2] / path,
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    raise RuntimeError(f"race spec not found: {path}")


def load_patches() -> dict[str, dict[str, Any]]:
    payload = json.loads(_spec_path(SETTING_SPEC).read_text(encoding="utf-8"))
    found: dict[str, dict[str, Any]] = {}
    for race in payload.get("races", []):
        slug = str(race.get("slug") or "")
        if slug not in TOUCHED_SLUGS:
            continue
        patch: dict[str, Any] = {}
        for key in PATCH_KEYS:
            value = race.get(key)
            if isinstance(value, list) and value:
                patch[key] = value
        if patch:
            found[slug] = patch
    missing = [slug for slug in TOUCHED_SLUGS if slug not in found]
    if missing:
        raise RuntimeError(f"race immunity migration missing slugs: {missing}")
    return found


def apply_patches(conn: Any) -> None:
    for slug, patch in load_patches().items():
        row = conn.execute(
            sa.text(
                """
                SELECT id, data FROM catalog_entries
                WHERE kind = 'race'
                  AND rules_edition = '2014'
                  AND slug = :slug
                LIMIT 1
                """
            ),
            {"slug": slug},
        ).mappings().first()
        if row is None:
            continue
        data = dict(row["data"] or {})
        data.update(patch)
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {"id": str(row["id"]), "data": json.dumps(data, ensure_ascii=False)},
        )


def upgrade() -> None:
    apply_patches(op.get_bind())


def downgrade() -> None:
    conn = op.get_bind()
    for slug in TOUCHED_SLUGS:
        row = conn.execute(
            sa.text(
                """
                SELECT id, data FROM catalog_entries
                WHERE kind = 'race'
                  AND rules_edition = '2014'
                  AND slug = :slug
                LIMIT 1
                """
            ),
            {"slug": slug},
        ).mappings().first()
        if row is None:
            continue
        data = dict(row["data"] or {})
        for key in PATCH_KEYS:
            data.pop(key, None)
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {"id": str(row["id"]), "data": json.dumps(data, ensure_ascii=False)},
        )
