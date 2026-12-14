"""Yuan-ti Animal Friendship: unlimited snake-only casts.

Revision ID: r14yuanuses01
Revises: r14racecnt01
Create Date: 2026-12-14

The sheet reads an explicit `uses` field. Animal Friendship is not a
long-rest counter; the note stays «только змеи».
"""

from __future__ import annotations

import json
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14yuanuses01"
down_revision: Union[str, Sequence[str], None] = "r14racecnt01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _patch_spells(data: dict[str, Any]) -> dict[str, Any]:
    spells = data.get("racial_spells")
    if not isinstance(spells, list):
        return data
    next_spells: list[Any] = []
    changed = False
    for item in spells:
        if not isinstance(item, dict) or item.get("id") != "animal_friendship":
            next_spells.append(item)
            continue
        row = dict(item)
        if row.get("uses") != "unlimited":
            row["uses"] = "unlimited"
            changed = True
        next_spells.append(row)
    if not changed:
        return data
    out = dict(data)
    out["racial_spells"] = next_spells
    return out


def upgrade() -> None:
    conn = op.get_bind()
    row = conn.execute(
        sa.text(
            """
            SELECT id, data FROM catalog_entries
            WHERE kind = 'race' AND rules_edition = '2014' AND slug = 'yuan_ti'
            """
        )
    ).mappings().first()
    if row is None:
        return
    data = dict(row["data"] or {})
    patched = _patch_spells(data)
    if patched is data:
        return
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = CAST(:data AS jsonb), updated_at = now()
            WHERE id = :id
            """
        ),
        {"id": str(row["id"]), "data": json.dumps(patched, ensure_ascii=False)},
    )


def downgrade() -> None:
    conn = op.get_bind()
    row = conn.execute(
        sa.text(
            """
            SELECT id, data FROM catalog_entries
            WHERE kind = 'race' AND rules_edition = '2014' AND slug = 'yuan_ti'
            """
        )
    ).mappings().first()
    if row is None:
        return
    data = dict(row["data"] or {})
    spells = data.get("racial_spells")
    if not isinstance(spells, list):
        return
    next_spells = []
    for item in spells:
        if isinstance(item, dict) and item.get("id") == "animal_friendship":
            row_spell = dict(item)
            row_spell.pop("uses", None)
            next_spells.append(row_spell)
        else:
            next_spells.append(item)
    data["racial_spells"] = next_spells
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET data = CAST(:data AS jsonb), updated_at = now()
            WHERE id = :id
            """
        ),
        {"id": str(row["id"]), "data": json.dumps(data, ensure_ascii=False)},
    )
