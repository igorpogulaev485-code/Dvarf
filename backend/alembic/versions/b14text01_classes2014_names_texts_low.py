"""2014 class names/texts low slice (dnd.su labels, RU cleanup).

Revision ID: b14text01
Revises: b14bard01
Create Date: 2026-12-26

Validates ten PHB/TCE class feature packs after names-texts-low patch; deactivates SRD arcane_sword duplicate.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14text01"
down_revision: Union[str, Sequence[str], None] = "b14bard01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

CLASS_SLUGS: tuple[str, ...] = (
    "barbarian",
    "bard",
    "cleric",
    "druid",
    "monk",
    "paladin",
    "sorcerer",
    "warlock",
    "wizard",
    "artificer",
)


def _find(rel: Path) -> Path:
    candidates = [
        Path.cwd() / rel,
        Path.cwd() / "backend" / rel,
        Path(__file__).resolve().parents[2] / rel,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(f"file not found: {rel}")


def _load_pack(slug: str) -> dict[str, Any]:
    return json.loads(
        _find(Path(f"data/classes/features/{slug}_2014.json")).read_text(encoding="utf-8"),
    )


def upgrade() -> None:
    for slug in CLASS_SLUGS:
        pack = _load_pack(slug)
        assert pack.get("features"), slug
        raw = json.dumps(pack)
        assert "feat_coming_soon" not in raw, slug

    conn = op.get_bind()
    conn.execute(
        sa.text(
            """
            UPDATE catalog_entries
            SET is_active = false,
                updated_at = NOW()
            WHERE kind = 'spell'
              AND slug = 'arcane_sword'
              AND rules_edition = '2014'
            """
        ),
    )


def downgrade() -> None:
    pass