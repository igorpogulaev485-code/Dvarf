"""Race trait cards and racial resource pools for the 2014 catalog.

Revision ID: r14racecnt01
Revises: r13racecat01
Create Date: 2026-12-14

Copies trait_cards and racial_resources from the three race specs onto
existing catalog rows. Other catalog fields stay as they are. Sheets
re-read both fields when the character is opened.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r14racecnt01"
down_revision: Union[str, Sequence[str], None] = "r13racecat01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SPECS = (
    Path("data/races/phb2014_race_catalog_spec.json"),
    Path("data/races/mpmm_race_catalog_spec.json"),
    Path("data/races/setting_race_catalog_spec.json"),
)

PATCH_KEYS = ("trait_cards", "racial_resources")


def _spec_path(rel: Path) -> Path:
    candidates = [
        Path.cwd() / rel,
        Path.cwd() / "backend" / rel,
        Path(__file__).resolve().parents[2] / rel,
    ]
    for path in candidates:
        if path.is_file():
            return path
    raise RuntimeError(f"race spec not found: {rel}")


def load_patches() -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for rel in SPECS:
        payload = json.loads(_spec_path(rel).read_text(encoding="utf-8"))
        for race in payload.get("races") or []:
            slug = str(race.get("slug") or "").strip()
            if not slug:
                continue
            patch: dict[str, Any] = {}
            cards = race.get("trait_cards")
            if isinstance(cards, list) and cards:
                patch["trait_cards"] = cards
            resources = race.get("racial_resources")
            if isinstance(resources, list) and resources:
                patch["racial_resources"] = resources
            if patch:
                out[slug] = patch
    if not out:
        raise RuntimeError("no race trait_cards in specs")
    return out


def apply_patches(conn: Any) -> None:
    patches = load_patches()
    for slug, patch in patches.items():
        row = conn.execute(
            sa.text(
                """
                SELECT id, data FROM catalog_entries
                WHERE kind = 'race'
                  AND rules_edition = '2014'
                  AND slug = :slug
                LIMIT 1
                """
            ),
            {"slug": slug},
        ).mappings().first()
        if row is None:
            continue
        data = dict(row["data"] or {})
        data.update(patch)
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {"id": str(row["id"]), "data": json.dumps(data, ensure_ascii=False)},
        )


def upgrade() -> None:
    apply_patches(op.get_bind())


def downgrade() -> None:
    conn = op.get_bind()
    # Cards and pools added by this slice. Harengon and astral elf pools
    # already existed before this revision and stay.
    keep_resources = {"harengon", "astral_elf"}
    for slug in load_patches():
        row = conn.execute(
            sa.text(
                """
                SELECT id, data FROM catalog_entries
                WHERE kind = 'race'
                  AND rules_edition = '2014'
                  AND slug = :slug
                LIMIT 1
                """
            ),
            {"slug": slug},
        ).mappings().first()
        if row is None:
            continue
        data = dict(row["data"] or {})
        if slug not in {
            "duergar",
            "eladrin",
            "sea_elf",
            "shadar_kai",
            "astral_elf",
            "aasimar",
            "aasimar_protector",
            "aasimar_scourge",
            "aasimar_fallen",
            "harengon",
            "lizardfolk",
            "leonin",
            "verdan",
            "aarakocra_eepc",
            "genasi_air_eepc",
            "genasi_earth_eepc",
            "genasi_fire_eepc",
            "genasi_water_eepc",
            "dragonborn_draconblood_egw",
            "dragonborn_ravenite_egw",
        }:
            data.pop("trait_cards", None)
        if slug not in keep_resources:
            data.pop("racial_resources", None)
        conn.execute(
            sa.text(
                """
                UPDATE catalog_entries
                SET data = CAST(:data AS jsonb),
                    updated_at = now()
                WHERE id = CAST(:id AS uuid)
                """
            ),
            {"id": str(row["id"]), "data": json.dumps(data, ensure_ascii=False)},
        )
