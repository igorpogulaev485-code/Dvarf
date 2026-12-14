"""Write full 2014 feat rules text into catalog benefits_ru.

Revision ID: b14feattext01
Revises: b14bgnames01
Create Date: 2026-12-14

Replaces the short paraphrase on 56 feats with the dnd.su rules text.
Names, sources, prerequisites, and grants stay as b14featcat01 left them.
The sheet refreshes a stored benefitsRu only when the one-shot catalog
heal for feats has not already been stamped.
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14feattext01"
down_revision: Union[str, Sequence[str], None] = "b14bgnames01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SPEC_FILES = (
    "phb2014_feat_catalog_spec.json",
    "xge2014_feat_catalog_spec.json",
    "tce2014_feat_catalog_spec.json",
    "sdq2014_feat_catalog_spec.json",
    "bpgg2014_feat_catalog_spec.json",
    "pam2014_feat_catalog_spec.json",
    "ftd2014_feat_catalog_spec.json",
    "erlw2014_feat_catalog_spec.json",
    "scc2014_feat_catalog_spec.json",
    "bmt2014_feat_catalog_spec.json",
    "ua2014_feat_catalog_spec.json",
)

FULL_TEXT_SLUGS = (
    "aberrant_dragonmark",
    "adept_of_the_black_robes",
    "adept_of_the_red_robes",
    "adept_of_the_white_robes",
    "agent_of_order",
    "artificer_initiate",
    "baleful_scion",
    "bountiful_luck",
    "cartomancer",
    "divinely_favored",
    "dragon_hide",
    "drow_high_magic",
    "dungeon_delver",
    "eldritch_adept",
    "ember_of_the_fire_giant",
    "fey_teleportation",
    "fey_touched",
    "fighting_initiate",
    "fury_of_the_frost_giant",
    "gift_of_the_metallic_dragon",
    "healer",
    "infernal_constitution",
    "initiate_of_high_sorcery",
    "keenness_of_the_stone_giant",
    "knight_of_the_crown",
    "knight_of_the_rose",
    "knight_of_the_sword",
    "lucky",
    "magic_initiate",
    "martial_adept",
    "metamagic_adept",
    "orcish_fury",
    "outlands_envoy",
    "planar_wanderer",
    "poisoner",
    "polearm_master",
    "prodigy",
    "righteous_heritor",
    "ritual_caster",
    "rune_shaper",
    "shadow_touched",
    "shield_master",
    "skill_expert",
    "skilled",
    "soul_of_the_storm_giant",
    "spell_sniper",
    "squire_of_solamnia",
    "strike_of_the_giants",
    "strixhaven_initiate",
    "strixhaven_mascot",
    "svirfneblin_magic",
    "telekinetic",
    "telepathic",
    "vigor_of_the_hill_giant",
    "war_caster",
    "wood_elf_magic",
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


def load_feats() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    root = _spec_dir()
    for name in SPEC_FILES:
        payload = json.loads((root / name).read_text(encoding="utf-8"))
        for row in payload.get("feats") or []:
            slug = row.get("slug")
            if not isinstance(slug, str) or not slug.strip():
                raise RuntimeError(f"{name}: feat without slug")
            if slug in out:
                raise RuntimeError(f"duplicate feat slug {slug}")
            source = row.get("source")
            data = dict(row.get("data") or {})
            if data.get("source") != source:
                raise RuntimeError(f"{slug}: source {source!r} != data.source {data.get('source')!r}")
            out[slug] = row
    if len(out) != 106:
        raise RuntimeError(f"expected 106 feats, got {len(out)}")
    missing = [slug for slug in FULL_TEXT_SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"missing full-text feats: {missing}")
    return out


def catalog_data(row: dict[str, Any]) -> dict[str, Any]:
    data = dict(row.get("data") or {})
    data["source"] = row.get("source")
    return data


def apply_catalog(conn: Any) -> None:
    for slug, row in load_feats().items():
        data = catalog_data(row)
        existing = (
            conn.execute(
                sa.text(
                    """
                    SELECT id
                    FROM catalog_entries
                    WHERE kind = 'feat'
                      AND rules_edition = '2014'
                      AND slug = :slug
                    LIMIT 1
                    """
                ),
                {"slug": slug},
            )
            .mappings()
            .first()
        )
        params = {
            "name_ru": row.get("name_ru") or slug,
            "name_en": row.get("name_en"),
            "source": row.get("source"),
            "data": json.dumps(data, ensure_ascii=False),
            "sort_order": int(row.get("sort_order") or 0),
        }
        if existing:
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
                    WHERE id = :id
                    """
                ),
                {**params, "id": str(existing["id"])},
            )
            continue
        entry_id = row.get("id") or str(
            uuid.uuid5(uuid.NAMESPACE_URL, f"dvarf:feat:2014:{slug}")
        )
        conn.execute(
            sa.text(
                """
                INSERT INTO catalog_entries (
                    id, kind, slug, name_ru, name_en, rules_edition,
                    parent_id, source, external_ref, data, sort_order, is_active
                ) VALUES (
                    CAST(:id AS uuid),
                    'feat',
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
            {**params, "id": str(entry_id), "slug": slug},
        )


def upgrade() -> None:
    apply_catalog(op.get_bind())


def downgrade() -> None:
    # Content repair. Previous short paraphrases are not restored.
    pass
