"""Rewrite 2014 background catalog data for the backgrounds data slice.

Revision ID: b14bgcat01
Revises: r14racechoice01
Create Date: 2026-12-14

Replaces catalog_entries.data for the 76 background rows from the spec,
updates feat prerequisites that pointed at the duplicate underscore slugs,
and deletes those four empty duplicate rows. Characters already created on
the empty rows are not rewritten.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14bgcat01"
down_revision: Union[str, Sequence[str], None] = "r14racechoice01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SPEC_REL = Path("data/backgrounds/phb2014_background_catalog_spec.json")
FEAT_SPECS = (
    Path("data/feats/sdq2014_feat_catalog_spec.json"),
    Path("data/feats/bpgg2014_feat_catalog_spec.json"),
)
DUPLICATE_SLUGS = (
    "mage_of_high_sorcery",
    "knight_of_solamnia",
    "giant_foundling",
    "runecarver",
)
FEAT_SLUGS = (
    "initiate_of_high_sorcery",
    "squire_of_solamnia",
    "strike_of_the_giants",
    "rune_shaper",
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


def load_backgrounds() -> dict[str, dict[str, Any]]:
    payload = json.loads(_find(SPEC_REL).read_text(encoding="utf-8"))
    out: dict[str, dict[str, Any]] = {}
    for row in payload.get("backgrounds") or []:
        slug = row.get("slug")
        if isinstance(slug, str) and slug.strip():
            out[slug] = row
    if len(out) < 76:
        raise RuntimeError(f"expected at least 76 backgrounds, got {len(out)}")
    city = str((out["city-watch"].get("data") or {}).get("feature_text_ru") or "")
    if not city.startswith("Ваш опыт"):
        raise RuntimeError("city-watch feature text is still truncated")
    return out


def load_feat_prereqs() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for rel in FEAT_SPECS:
        payload = json.loads(_find(rel).read_text(encoding="utf-8"))
        for feat in payload.get("feats") or []:
            slug = feat.get("slug")
            if slug in FEAT_SLUGS:
                data = feat.get("data") if isinstance(feat.get("data"), dict) else {}
                out[str(slug)] = data
    missing = [slug for slug in FEAT_SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"feat spec missing {missing}")
    return out


def apply_catalog(conn: Any) -> None:
    backgrounds = load_backgrounds()
    for slug, row in backgrounds.items():
        data = dict(row.get("data") or {})
        data["source"] = row.get("source") or data.get("source")
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET name_ru = :name_ru,
                    name_en = :name_en,
                    source = :source,
                    data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE kind = 'background'
                  AND rules_edition = '2014'
                  AND slug = :slug
                """
            ),
            {
                "slug": slug,
                "name_ru": row.get("name_ru") or slug,
                "name_en": row.get("name_en"),
                "source": row.get("source"),
                "data": json.dumps(data, ensure_ascii=False),
            },
        )

    feats = load_feat_prereqs()
    for slug, spec_data in feats.items():
        existing = (
            conn.execute(
                sa.text(
                    """
                    SELECT id, data
                    FROM catalog_entries
                    WHERE kind = 'feat'
                      AND rules_edition = '2014'
                      AND slug = :slug
                    """
                ),
                {"slug": slug},
            )
            .mappings()
            .first()
        )
        if not existing:
            continue
        merged = dict(existing["data"] or {})
        if "prerequisites" in spec_data:
            merged["prerequisites"] = spec_data["prerequisites"]
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE id = :id
                """
            ),
            {"id": str(existing["id"]), "data": json.dumps(merged, ensure_ascii=False)},
        )

    for slug in DUPLICATE_SLUGS:
        conn.execute(
            sa.text(
                """
                DELETE FROM catalog_entries
                WHERE kind = 'background'
                  AND rules_edition = '2014'
                  AND slug = :slug
                """
            ),
            {"slug": slug},
        )


def upgrade() -> None:
    apply_catalog(op.get_bind())


def downgrade() -> None:
    # Content repair. Duplicate rows are not restored.
    pass
