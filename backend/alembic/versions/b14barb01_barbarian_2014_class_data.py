"""2014 barbarian class/subclass catalog sync for barbarian-data slice.

Revision ID: b14barb01
Revises: r18aasiv01
Create Date: 2026-12-26

Updates path_of_the_giant sheet_grants (Giant language) in the subclass catalog.
Feature pack content is loaded from backend/data/classes/features/barbarian_2014.json.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14barb01"
down_revision: Union[str, Sequence[str], None] = "r18aasiv01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

GIANT_SLUG = "path_of_the_giant"
GIANT_LANGUAGE = "Великаний"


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


def _load_barbarian_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/barbarian_2014.json")).read_text(encoding="utf-8"),
    )
    rage = next((f for f in payload.get("features") or [] if f.get("id") == "rage"), None)
    resource = rage.get("resource") if isinstance(rage, dict) else None
    if not isinstance(resource, dict) or resource.get("unlimited_from_level") != 20:
        raise RuntimeError("barbarian rage must have unlimited_from_level 20")
    return payload


def upgrade() -> None:
    _load_barbarian_pack()
    conn = op.get_bind()
    row = conn.execute(
        sa.text(
            """
            SELECT id, data FROM catalog_entries
            WHERE kind = 'subclass'
              AND slug = :slug
              AND rules_edition = '2014'
            LIMIT 1
            """
        ),
        {"slug": GIANT_SLUG},
    ).first()
    if row is None:
        raise RuntimeError(f"subclass {GIANT_SLUG} missing from catalog")
    data = row[1] if isinstance(row[1], dict) else json.loads(row[1] or "{}")
    sheet_grants = dict(data.get("sheet_grants") or {})
    langs = list(sheet_grants.get("languages_fixed") or [])
    if GIANT_LANGUAGE not in langs:
        langs.append(GIANT_LANGUAGE)
    sheet_grants["languages_fixed"] = langs
    data["sheet_grants"] = sheet_grants
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = CAST(:data AS jsonb), updated_at = NOW()
            WHERE id = :id
            """
        ),
        {"id": row[0], "data": json.dumps(data, ensure_ascii=False)},
    )


def downgrade() -> None:
    conn = op.get_bind()
    row = conn.execute(
        sa.text(
            """
            SELECT id, data FROM catalog_entries
            WHERE kind = 'subclass'
              AND slug = :slug
              AND rules_edition = '2014'
            LIMIT 1
            """
        ),
        {"slug": GIANT_SLUG},
    ).first()
    if row is None:
        return
    data = row[1] if isinstance(row[1], dict) else json.loads(row[1] or "{}")
    sheet_grants = dict(data.get("sheet_grants") or {})
    langs = [x for x in sheet_grants.get("languages_fixed") or [] if x != GIANT_LANGUAGE]
    sheet_grants["languages_fixed"] = langs
    data["sheet_grants"] = sheet_grants
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = CAST(:data AS jsonb), updated_at = NOW()
            WHERE id = :id
            """
        ),
        {"id": row[0], "data": json.dumps(data, ensure_ascii=False)},
    )