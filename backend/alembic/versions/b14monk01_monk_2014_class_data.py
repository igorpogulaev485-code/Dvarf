"""2014 monk class data + subclass grants (monk-data slice).

Revision ID: b14monk01
Revises: b14pald01
Create Date: 2026-12-26

Validates monk_2014 feature pack; syncs Way of Mercy / Drunken Master sheet_grants in catalog.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14monk01"
down_revision: Union[str, Sequence[str], None] = "b14pald01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MERCY_SLUG = "way_of_mercy"
DRUNKEN_SLUG = "way_of_the_drunken_master"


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


def _load_monk_pack() -> dict[str, Any]:
    payload = json.loads(
        _find(Path("data/classes/features/monk_2014.json")).read_text(encoding="utf-8"),
    )
    features = payload.get("features") or []
    ki = next((f for f in features if f.get("id") == "ki"), None)
    if not ki or ki.get("kind") != "resource":
        raise RuntimeError("monk ki feature missing")
    drunk = None
    for f in (payload.get("subclasses") or {}).get(DRUNKEN_SLUG) or []:
        if f.get("id") == "drunkards_luck":
            drunk = f
            break
    if not drunk:
        raise RuntimeError("drunkards_luck missing")
    amount = (drunk.get("resource") or {}).get("linked_spend", {}).get("amount")
    if amount != 2:
        raise RuntimeError("drunkards_luck must cost 2 ki")
    flurry = None
    for f in (payload.get("subclasses") or {}).get(MERCY_SLUG) or []:
        if f.get("id") == "flurry_of_healing_and_harm":
            flurry = f
            break
    if flurry and flurry.get("resource"):
        raise RuntimeError("flurry_of_healing_and_harm must not have limited pool")
    disciplines = payload.get("subclasses", {}).get("way_of_shadow")
    if not disciplines:
        raise RuntimeError("way_of_shadow split features expected")
    if not any(f.get("id") == "shadow_arts_darkness" for f in disciplines):
        raise RuntimeError("shadow arts must be split on frontend/backend pack")
    return payload


def _patch_subclass(conn, slug: str, sheet_grants: dict[str, Any]) -> None:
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
        {"slug": slug},
    ).first()
    if row is None:
        raise RuntimeError(f"subclass {slug} missing from catalog")
    data = row[1] if isinstance(row[1], dict) else json.loads(row[1] or "{}")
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


def upgrade() -> None:
    _load_monk_pack()
    conn = op.get_bind()
    _patch_subclass(
        conn,
        MERCY_SLUG,
        {
            "skills_fixed": ["insight", "medicine"],
            "tools_fixed": ["herbalism_kit"],
        },
    )
    _patch_subclass(
        conn,
        DRUNKEN_SLUG,
        {
            "skills_fixed": ["performance"],
            "tools_fixed": ["brewers_supplies"],
        },
    )


def downgrade() -> None:
    conn = op.get_bind()
    _patch_subclass(
        conn,
        MERCY_SLUG,
        {
            "skill_choices": {"count": 1, "from": ["insight", "medicine", "religion"]},
            "tools_fixed": ["herbalism_kit"],
        },
    )
    _patch_subclass(
        conn,
        DRUNKEN_SLUG,
        {
            "skill_choices": {"count": 1, "from": ["performance"]},
            "tools_fixed": ["brewers_supplies"],
        },
    )