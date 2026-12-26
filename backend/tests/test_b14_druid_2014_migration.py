"""druid-data: Alembic b14drui01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
MIGRATION = BACKEND / "alembic/versions/b14drui01_druid_2014_class_data.py"
SPELLS_2014 = REPO / "frontend" / "public" / "spells-2014.json"
DRUID_FEATURES = BACKEND / "data/classes/features/druid_2014.json"

TCE_REHOME = (
    "aura_of_vitality",
    "elemental_weapon",
    "divination",
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14drui01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14drui01"
    assert mod.down_revision == "b14sorc01"


def test_alembic_single_head_is_b14drui01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14drui01"]


def test_additional_druid_spells_optional_feature():
    pack = json.loads(DRUID_FEATURES.read_text(encoding="utf-8"))
    row = next(f for f in pack["features"] if f["id"] == "additional_druid_spells")
    assert row["optional"] is True
    assert row["source_book"] == "tcoe"
    assert row["level"] == 1


def test_wild_shape_unlimited_from_level_20():
    pack = json.loads(DRUID_FEATURES.read_text(encoding="utf-8"))
    wild = next(f for f in pack["features"] if f["id"] == "wild_shape")
    assert wild["resource"]["unlimited_from_level"] == 20


@pytest.mark.parametrize("slug", TCE_REHOME)
def test_tce_additional_druid_spell_catalog(slug: str) -> None:
    rows = {row["slug"]: row for row in json.loads(SPELLS_2014.read_text(encoding="utf-8"))}
    row = rows[slug]
    data = row["data"]
    assert "druid" in data.get("tce_additional_classes", [])
    assert "druid" not in data.get("classes", [])