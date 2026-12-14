"""Rewrite 2014 race catalog data for the races2014 data slice.

Revision ID: r13racecat01
Revises: k19lrcxbow01
Create Date: 2026-12-13

Current slugs stay the 2014 / MToF / SCAG versions. MPMM alternates and the
VGtM aasimar root are inserted as separate rows. Existing characters keep
their slug; the sheet re-reads catalog fields it already syncs on open.
"""

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r13racecat01"
down_revision: Union[str, Sequence[str], None] = "k19lrcxbow01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

PHB_SPEC = Path("data/races/phb2014_race_catalog_spec.json")
MPMM_SPEC = Path("data/races/mpmm_race_catalog_spec.json")
SETTING_SPEC = Path("data/races/setting_race_catalog_spec.json")

_RACE_ID_NS = uuid.UUID("c13a7e11-2014-4ace-9ace-0b08face0caf")

# Slugs whose catalog_entries.data is replaced from the specs.
TOUCHED_SLUGS: tuple[str, ...] = (
    "dwarf",
    "duergar",
    "duergar_mpmm",
    "mark_of_warding",
    "eladrin",
    "eladrin_mpmm",
    "sea_elf",
    "sea_elf_mpmm",
    "shadar_kai",
    "shadar_kai_mpmm",
    "halfling",
    "lightfoot_halfling",
    "stout_halfling",
    "ghostwise_halfling",
    "mark_of_healing",
    "mark_of_hospitality",
    "mark_of_finding_human",
    "mark_of_making",
    "mark_of_passage",
    "rock_gnome",
    "deep_gnome",
    "deep_gnome_mpmm",
    "mark_of_scribing",
    "half_elf_wood",
    "mark_of_detection",
    "mark_of_storm",
    "mark_of_finding_half_orc",
    "tiefling_baalzebul",
    "tiefling_dispater",
    "tiefling_fierna",
    "tiefling_glasya",
    "tiefling_levistus",
    "tiefling_mammon",
    "tiefling_mephistopheles",
    "tiefling_zariel",
    "tiefling_feral",
    "aarakocra",
    "aasimar",
    "aasimar_vgtm",
    "aasimar_protector",
    "aasimar_scourge",
    "aasimar_fallen",
    "bugbear",
    "centaur",
    "fairy",
    "firbolg",
    "goliath",
    "kobold_draconic_sorcery",
    "tortle",
    "genasi_air",
    "genasi_earth",
    "genasi_fire",
    "genasi_water",
    "githyanki",
    "githzerai",
    "triton",
    "yuan_ti",
    "plasmoid",
    "autognome",
    "dhampir",
    "hexblood",
    "reborn",
    "genasi_air_eepc",
    "genasi_earth_eepc",
    "genasi_fire_eepc",
    "genasi_water_eepc",
    "dragonborn_draconblood_egw",
    "dragonborn_ravenite_egw",
)

INSERT_SLUGS: tuple[str, ...] = (
    "duergar_mpmm",
    "eladrin_mpmm",
    "sea_elf_mpmm",
    "shadar_kai_mpmm",
    "deep_gnome_mpmm",
    "aasimar_vgtm",
)

ACTIVATE_SLUGS: tuple[str, ...] = (
    "aasimar_protector",
    "aasimar_scourge",
    "aasimar_fallen",
)


def race_entry_id(slug: str) -> str:
    return str(uuid.uuid5(_RACE_ID_NS, f"race:2014:{slug}"))


def _find_spec(rel: Path) -> Path:
    candidates = [
        Path.cwd() / rel,
        Path.cwd() / "backend" / rel,
        Path(__file__).resolve().parents[2] / rel,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(f"race catalog spec not found; tried {candidates}")


def load_touched_races() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for rel in (PHB_SPEC, MPMM_SPEC, SETTING_SPEC):
        payload = json.loads(_find_spec(rel).read_text(encoding="utf-8"))
        for race in payload.get("races") or []:
            slug = race.get("slug")
            if isinstance(slug, str) and slug in TOUCHED_SLUGS:
                out[slug] = race
    missing = [slug for slug in TOUCHED_SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"race catalog spec missing slugs: {missing}")
    return out


def _lookup_id(conn: Any, slug: str) -> str | None:
    row = conn.execute(
        sa.text(
            """
            SELECT id FROM catalog_entries
            WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
            """
        ),
        {"slug": slug},
    ).mappings().first()
    return str(row["id"]) if row else None


def upsert_race(conn: Any, race: dict[str, Any]) -> None:
    slug = str(race["slug"])
    parent_slug = race.get("parent_slug")
    parent_id = _lookup_id(conn, parent_slug) if parent_slug else None
    data = dict(race)
    existing = _lookup_id(conn, slug)
    params = {
        "slug": slug,
        "name_ru": race.get("name_ru") or slug,
        "name_en": race.get("name_en"),
        "parent_id": parent_id,
        "source": race.get("source") or "phb",
        "sort_order": int(race.get("sort_order") or 999),
        "data": json.dumps(data, ensure_ascii=False),
        "is_active": bool(race.get("selectable", True)),
    }
    if existing:
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET name_ru = :name_ru,
                    name_en = :name_en,
                    parent_id = CAST(:parent_id AS uuid),
                    source = :source,
                    sort_order = :sort_order,
                    data = CAST(:data AS jsonb),
                    is_active = :is_active,
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {**params, "id": existing},
        )
        return
    conn.execute(
        sa.text(
            """
            INSERT INTO catalog_entries (
                id, kind, slug, name_ru, name_en, rules_edition,
                parent_id, source, external_ref, data, sort_order, is_active
            ) VALUES (
                CAST(:id AS uuid),
                'race',
                :slug,
                :name_ru,
                :name_en,
                '2014',
                CAST(:parent_id AS uuid),
                :source,
                NULL,
                CAST(:data AS jsonb),
                :sort_order,
                :is_active
            )
            """
        ),
        {**params, "id": race_entry_id(slug)},
    )


def apply_catalog(conn: Any) -> None:
    races = load_touched_races()
    # Roots first so parent_id resolves for new subraces.
    ordered = sorted(races.values(), key=lambda row: 0 if not row.get("parent_slug") else 1)
    for race in ordered:
        upsert_race(conn, race)
    for slug in ACTIVATE_SLUGS:
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET is_active = true, updated_at = now()
                WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
                """
            ),
            {"slug": slug},
        )


def upgrade() -> None:
    apply_catalog(op.get_bind())


def downgrade() -> None:
    conn = op.get_bind()
    for slug in INSERT_SLUGS:
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET is_active = false, updated_at = now()
                WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
                """
            ),
            {"slug": slug},
        )
    for slug in ACTIVATE_SLUGS:
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET is_active = false, updated_at = now()
                WHERE kind = 'race' AND rules_edition = '2014' AND slug = :slug
                """
            ),
            {"slug": slug},
        )
