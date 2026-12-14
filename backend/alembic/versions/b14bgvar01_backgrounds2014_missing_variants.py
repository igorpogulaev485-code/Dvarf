"""Insert missing 2014 background variants and Plane Shift roots.

Revision ID: b14bgvar01
Revises: r14setrace01
Create Date: 2026-12-14

Adds the T-09 records that were absent from the catalog: EGW adaptations,
SCAG City Watch investigator, thirteen Baldur's Gate variants, and the
Plane Shift roots Initiate, Vizier, Inquisitor plus two Dissenter variants.
Existing rows are left as they are. The revision is idempotent.
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14bgvar01"
down_revision: Union[str, Sequence[str], None] = "r14setrace01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SPEC_REL = Path("data/backgrounds/phb2014_background_catalog_spec.json")

NEW_SLUGS = (
    "city-watch-investigator",
    "luxonborn",
    "myriad-operative",
    "revelry-pirate",
    "cobalt-scholar",
    "augen-trust",
    "baldurs-gate-acolyte",
    "baldurs-gate-charlatan",
    "baldurs-gate-criminal",
    "baldurs-gate-entertainer",
    "baldurs-gate-folk-hero",
    "baldurs-gate-guild-artisan",
    "baldurs-gate-hermit",
    "baldurs-gate-noble",
    "baldurs-gate-outlander",
    "baldurs-gate-sage",
    "baldurs-gate-sailor",
    "baldurs-gate-soldier",
    "baldurs-gate-urchin",
    "amonkhet-initiate",
    "amonkhet-vizier",
    "innistrad-inquisitor",
    "amonkhet-initiate-dissenter",
    "amonkhet-vizier-dissenter",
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
    raise FileNotFoundError(f"spec not found: {rel}; tried {candidates}")


def load_new_backgrounds() -> dict[str, dict[str, Any]]:
    payload = json.loads(_find(SPEC_REL).read_text(encoding="utf-8"))
    out: dict[str, dict[str, Any]] = {}
    for row in payload.get("backgrounds") or []:
        slug = row.get("slug")
        if slug in NEW_SLUGS:
            out[str(slug)] = row
    missing = [slug for slug in NEW_SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"spec missing new backgrounds: {missing}")
    investigator = str((out["city-watch-investigator"].get("data") or {}).get("feature_text_ru") or "")
    if not investigator.startswith("Ваш опыт"):
        raise RuntimeError("city-watch-investigator feature text is truncated")
    soldier = str((out["baldurs-gate-soldier"].get("data") or {}).get("feature_text_ru") or "")
    if "Чутьё на честность" not in soldier or not soldier.rstrip().endswith("."):
        raise RuntimeError("baldurs-gate-soldier feature text is incomplete")
    return out


def _parent_slug(row: dict[str, Any]) -> str | None:
    raw = row.get("parent_slug") or (row.get("data") or {}).get("variant_of")
    if isinstance(raw, str) and raw.strip():
        return raw.strip()
    return None


def apply_catalog(conn: Any) -> None:
    rows = load_new_backgrounds()
    id_by_slug: dict[str, str] = {}

    for slug, row in rows.items():
        data = dict(row.get("data") or {})
        data["source"] = row.get("source") or data.get("source")
        existing = (
            conn.execute(
                sa.text(
                    """
                    SELECT id
                    FROM catalog_entries
                    WHERE kind = 'background'
                      AND slug = :slug
                      AND rules_edition = '2014'
                    LIMIT 1
                    """
                ),
                {"slug": slug},
            )
            .mappings()
            .first()
        )
        if existing:
            entry_id = str(existing["id"])
            conn.execute(
                sa.text(
                    """
                    UPDATE catalog_entries
                    SET name_ru = :name_ru,
                        name_en = :name_en,
                        source = :source,
                        data = CAST(:data AS jsonb),
                        sort_order = :sort_order,
                        is_active = true,
                        updated_at = now()
                    WHERE id = CAST(:id AS uuid)
                    """
                ),
                {
                    "id": entry_id,
                    "name_ru": row.get("name_ru") or slug,
                    "name_en": row.get("name_en"),
                    "source": row.get("source"),
                    "data": json.dumps(data, ensure_ascii=False),
                    "sort_order": int(row.get("sort_order") or 999),
                },
            )
        else:
            entry_id = str(
                row.get("id")
                or uuid.uuid5(uuid.NAMESPACE_URL, f"dvarf:background:2014:{slug}")
            )
            conn.execute(
                sa.text(
                    """
                    INSERT INTO catalog_entries (
                        id, kind, slug, name_ru, name_en, rules_edition,
                        parent_id, source, external_ref, data, sort_order, is_active
                    ) VALUES (
                        CAST(:id AS uuid),
                        'background',
                        :slug,
                        :name_ru,
                        :name_en,
                        '2014',
                        NULL,
                        :source,
                        NULL,
                        CAST(:data AS jsonb),
                        :sort_order,
                        true
                    )
                    """
                ),
                {
                    "id": entry_id,
                    "slug": slug,
                    "name_ru": row.get("name_ru") or slug,
                    "name_en": row.get("name_en"),
                    "source": row.get("source"),
                    "data": json.dumps(data, ensure_ascii=False),
                    "sort_order": int(row.get("sort_order") or 999),
                },
            )
        id_by_slug[slug] = entry_id

    for slug, row in rows.items():
        parent_slug = _parent_slug(row)
        parent_id = None
        if parent_slug:
            parent = (
                conn.execute(
                    sa.text(
                        """
                        SELECT id
                        FROM catalog_entries
                        WHERE kind = 'background'
                          AND slug = :slug
                          AND rules_edition = '2014'
                        LIMIT 1
                        """
                    ),
                    {"slug": parent_slug},
                )
                .mappings()
                .first()
            )
            if not parent:
                raise RuntimeError(f"parent {parent_slug} missing for {slug}")
            parent_id = str(parent["id"])
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET parent_id = CAST(:parent_id AS uuid),
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {"id": id_by_slug[slug], "parent_id": parent_id},
        )


def upgrade() -> None:
    apply_catalog(op.get_bind())


def downgrade() -> None:
    conn = op.get_bind()
    for slug in NEW_SLUGS:
        conn.execute(
            sa.text(
                """
                DELETE FROM catalog_entries
                WHERE kind = 'background'
                  AND slug = :slug
                  AND rules_edition = '2014'
                """
            ),
            {"slug": slug},
        )
