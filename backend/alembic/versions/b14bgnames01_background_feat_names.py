"""Align 2014 background feat notes with the renamed feat catalog.

Revision ID: b14bgnames01
Revises: b14featcat01
Create Date: 2026-12-14

Rewrites catalog_entries.data for the backgrounds whose feat_note_ru or
feature text still named a feat differently from the catalog after
b14featcat01. The background «Хранитель врат» keeps that name. Feat grant
logic and character feat ledgers are not changed here.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14bgnames01"
down_revision: Union[str, Sequence[str], None] = "b14featcat01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SPEC_REL = Path("data/backgrounds/phb2014_background_catalog_spec.json")
SLUGS = (
    "lorehold-student",
    "prismari-student",
    "quandrix-student",
    "silverquill-student",
    "witherbloom-student",
    "planar-philosopher",
    "gate-warden",
)
STRIXHAVEN_NOTE = "Поступивший в Стриксхейвен"
OLD_STRIXHAVEN = "Посвящённый Стриксхейвена"
PLANAR_FEAT = "Наследник внешних планов"
OLD_PLANAR_FEAT = "Наследник Внешних Планов"


def _find(rel: Path) -> Path:
    candidates = [
        Path.cwd() / rel,
        Path.cwd() / "backend" / rel,
        Path(__file__).resolve().parents[2] / rel,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(f"spec not found: {rel}; tried {candidates}")


def load_named_backgrounds() -> dict[str, dict[str, Any]]:
    payload = json.loads(_find(SPEC_REL).read_text(encoding="utf-8"))
    out: dict[str, dict[str, Any]] = {}
    for row in payload.get("backgrounds") or []:
        slug = row.get("slug")
        if slug in SLUGS:
            out[str(slug)] = row
    missing = [slug for slug in SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"backgrounds missing: {missing}")

    for slug in SLUGS[:5]:
        note = str((out[slug].get("data") or {}).get("feat_note_ru") or "")
        if STRIXHAVEN_NOTE not in note or OLD_STRIXHAVEN in note:
            raise RuntimeError(f"{slug}: feat note still names the old feat")
        text = str((out[slug].get("data") or {}).get("feature_text_ru") or "")
        if STRIXHAVEN_NOTE not in text:
            raise RuntimeError(f"{slug}: feature text does not name {STRIXHAVEN_NOTE}")

    for slug in ("planar-philosopher", "gate-warden"):
        row = out[slug]
        if slug == "gate-warden" and row.get("name_ru") != "Хранитель врат":
            raise RuntimeError("gate-warden must stay «Хранитель врат»")
        data = row.get("data") or {}
        note = str(data.get("feat_note_ru") or "")
        text = str(data.get("feature_text_ru") or "")
        if PLANAR_FEAT not in note or PLANAR_FEAT not in text:
            raise RuntimeError(f"{slug}: feat name does not match catalog")
        if OLD_PLANAR_FEAT in text:
            raise RuntimeError(f"{slug}: old planar feat spelling remains")
    return out


def apply_catalog(conn: Any) -> None:
    for slug, row in load_named_backgrounds().items():
        data = dict(row.get("data") or {})
        data["source"] = row.get("source") or data.get("source")
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE kind = 'background'
                  AND rules_edition = '2014'
                  AND slug = :slug
                """
            ),
            {"slug": slug, "data": json.dumps(data, ensure_ascii=False)},
        )


def upgrade() -> None:
    apply_catalog(op.get_bind())


def downgrade() -> None:
    # Content repair. Previous feat notes are not restored.
    pass
