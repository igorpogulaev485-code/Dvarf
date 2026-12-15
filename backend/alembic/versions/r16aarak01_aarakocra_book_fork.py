"""Aarakocra: EEPC/POA as book fork under MPMM root (parent_slug + version_family).

Revision ID: r16aarak01
Revises: r15firblg01
Create Date: 2026-12-15

Removes duplicate combobox root «Ааракокра (EEPC)»; EEPC is chosen in RaceSetupDialog
next to MPMM. Updates catalog JSON on both rows and sets parent_id on aarakocra_eepc.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r16aarak01"
down_revision: Union[str, Sequence[str], None] = "r15firblg01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MPMM_SPEC = Path("data/races/mpmm_race_catalog_spec.json")
SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")


def _spec_path(path: Path) -> Path:
    if path.is_file():
        return path
    return Path(__file__).resolve().parents[2] / path


def _race_from_spec(spec: Path, slug: str) -> dict[str, Any]:
    payload = json.loads(_spec_path(spec).read_text(encoding="utf-8"))
    for race in payload.get("races", []):
        if race.get("slug") == slug:
            return race
    raise RuntimeError(f"race migration missing slug: {slug} in {spec}")


def _lookup_id(conn: Any, slug: str) -> str | None:
    row = conn.execute(
        sa.text(
            """
            SELECT id FROM catalog_entries
            WHERE kind = 'race'
              AND rules_edition = '2014'
              AND slug = :slug
            """
        ),
        {"slug": slug},
    ).fetchone()
    return str(row[0]) if row else None


def upgrade() -> None:
    conn = op.get_bind()
    root = _race_from_spec(MPMM_SPEC, "aarakocra")
    fork = _race_from_spec(SETTING_SPEC, "aarakocra_eepc")
    root_id = _lookup_id(conn, "aarakocra")
    if not root_id:
        raise RuntimeError("catalog missing race slug aarakocra")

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
        {"slug": "aarakocra", "data": json.dumps(root, ensure_ascii=False)},
    )
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = CAST(:data AS jsonb),
                parent_id = CAST(:parent_id AS uuid),
                updated_at = now()
            WHERE kind = 'race'
              AND rules_edition = '2014'
              AND slug = :slug
            """
        ),
        {
            "slug": "aarakocra_eepc",
            "data": json.dumps(fork, ensure_ascii=False),
            "parent_id": root_id,
        },
    )


def downgrade() -> None:
    return