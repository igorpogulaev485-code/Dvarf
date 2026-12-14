"""Write silver, platinum and Dimir second-guild kits into three backgrounds.

Revision ID: b14bggold01
Revises: b14bgvar01
Create Date: 2026-12-14

Haunted One keeps 0 gp and grants 1 sp in the wallet instead of an inventory
coin. Orzhov Representative grants 1 pp instead of 10 gp. Dimir Operative
asks for a second guild and grants that guild's starting kit and wallet.
Existing character sheets are not rewritten.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b14bggold01"
down_revision: Union[str, Sequence[str], None] = "b14bgvar01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SPEC_REL = Path("data/backgrounds/phb2014_background_catalog_spec.json")
SLUGS = ("haunted-one", "dimir-operative", "orzhov-representative")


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


def load_wallet_backgrounds() -> dict[str, dict[str, Any]]:
    payload = json.loads(_find(SPEC_REL).read_text(encoding="utf-8"))
    out: dict[str, dict[str, Any]] = {}
    for row in payload.get("backgrounds") or []:
        slug = row.get("slug")
        if slug in SLUGS:
            out[str(slug)] = row
    missing = [slug for slug in SLUGS if slug not in out]
    if missing:
        raise RuntimeError(f"wallet backgrounds missing: {missing}")

    haunted = (out["haunted-one"].get("data") or {}).get("starting_equipment") or []
    pack = haunted[0] if haunted else {}
    names = [item.get("name") for item in pack.get("items") or []]
    if pack.get("coinsSp") != 1 or pack.get("coinsGp") != 0 or "1 см" in names:
        raise RuntimeError("haunted-one must grant 1 sp and no coin item")

    orzhov = ((out["orzhov-representative"].get("data") or {}).get("starting_equipment") or [{}])[0]
    if orzhov.get("coinsPp") != 1 or orzhov.get("coinsGp") != 0:
        raise RuntimeError("orzhov-representative must grant 1 pp and 0 gp")

    dimir = out["dimir-operative"].get("data") or {}
    dimir_pack = (dimir.get("starting_equipment") or [{}])[0]
    dimir_names = [item.get("name") for item in dimir_pack.get("items") or []]
    choices = dimir.get("equipment_or_choices") or []
    guild = choices[0] if choices else {}
    grants = guild.get("grantsByOption") or {}
    if "Стартовое снаряжение второй гильдии" in dimir_names:
        raise RuntimeError("dimir stub is still in the pack")
    if guild.get("id") != "second_guild" or len(grants) != 9:
        raise RuntimeError("dimir second guild choice is incomplete")
    if (grants.get("Представитель Орзовов") or {}).get("coinsPp") != 1:
        raise RuntimeError("dimir orzhov wallet must be 1 pp")
    if (grants.get("Легионер Боросов") or {}).get("coinsGp") != 2:
        raise RuntimeError("dimir boros wallet must be 2 gp")
    return out


def apply_catalog(conn: Any) -> None:
    for slug, row in load_wallet_backgrounds().items():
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
    # Content repair. Previous coin fields are not restored.
    pass
