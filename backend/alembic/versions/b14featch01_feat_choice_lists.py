"""Rewrite 2014 feat rows whose choice lists changed.

Revision ID: b14featch01
Revises: b14feattext01
Create Date: 2026-12-14

Updates catalog_entries.data for Artificer Initiate, Eldritch Adept,
Fighting Initiate, Skill Expert, and Initiate of High Sorcery. The feat
picker reads these choice fields. Character feat ledgers are not rewritten.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14featch01"
down_revision: Union[str, Sequence[str], None] = "b14feattext01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SLUGS = (
    "artificer_initiate",
    "eldritch_adept",
    "fighting_initiate",
    "skill_expert",
    "initiate_of_high_sorcery",
)

SPEC_FILES = (
    "tce2014_feat_catalog_spec.json",
    "sdq2014_feat_catalog_spec.json",
)


def _spec_dir() -> Path:
    candidates = [
        Path.cwd() / "data" / "feats",
        Path.cwd() / "backend" / "data" / "feats",
        Path(__file__).resolve().parents[2] / "data" / "feats",
    ]
    for path in candidates:
        if path.is_dir():
            return path
    raise FileNotFoundError(f"feat spec dir not found; tried {candidates}")


def load_choice_feats() -> dict[str, dict[str, Any]]:
    wanted = set(SLUGS)
    out: dict[str, dict[str, Any]] = {}
    root = _spec_dir()
    for name in SPEC_FILES:
        payload = json.loads((root / name).read_text(encoding="utf-8"))
        for row in payload.get("feats") or []:
            slug = row.get("slug")
            if slug in wanted:
                out[str(slug)] = row
    missing = wanted - set(out)
    if missing:
        raise RuntimeError(f"missing feat slugs: {sorted(missing)}")
    return out


def apply_choice_lists(conn: Any) -> None:
    for slug, row in load_choice_feats().items():
        data = dict(row.get("data") or {})
        data["source"] = row.get("source")
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE kind = 'feat'
                  AND rules_edition = '2014'
                  AND slug = :slug
                """
            ),
            {"slug": slug, "data": json.dumps(data, ensure_ascii=False)},
        )


def upgrade() -> None:
    apply_choice_lists(op.get_bind())


def downgrade() -> None:
    # Content repair. Previous choice payloads are not restored.
    pass
