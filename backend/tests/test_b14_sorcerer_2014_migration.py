"""sorcerer-data: Alembic b14sorc01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
MIGRATION = BACKEND / "alembic/versions/b14sorc01_sorcerer_2014_class_data.py"
SPELLS_2014 = REPO / "frontend" / "public" / "spells-2014.json"
SORCERER_FEATURES = BACKEND / "data" / "classes" / "features" / "sorcerer_2014.json"

TCE_ADDITIONAL_SORCERER = (
    "grease",
    "flame_blade",
    "flaming_sphere",
    "magic_weapon",
    "vampiric_touch",
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14sorc01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14sorc01"
    assert mod.down_revision == "b14monk01"


def test_alembic_single_head_is_b14wlck01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14wlck01"]


def test_additional_sorcerer_spells_optional_feature():
    pack = json.loads(SORCERER_FEATURES.read_text(encoding="utf-8"))
    row = next(f for f in pack["features"] if f["id"] == "additional_sorcerer_spells")
    assert row["optional"] is True
    assert row["source_book"] == "tcoe"
    assert row["level"] == 1


def test_font_of_magic_pool_name_ru():
    pack = json.loads(SORCERER_FEATURES.read_text(encoding="utf-8"))
    font = next(f for f in pack["features"] if f["id"] == "font_of_magic")
    assert font["resource"]["pool_name_ru"] == "Единицы чародейства"


@pytest.mark.parametrize("slug", TCE_ADDITIONAL_SORCERER)
def test_tce_additional_sorcerer_spell_catalog(slug: str) -> None:
    rows = {row["slug"]: row for row in json.loads(SPELLS_2014.read_text(encoding="utf-8"))}
    row = rows[slug]
    data = row["data"]
    assert "sorcerer" in data.get("tce_additional_classes", [])
    assert "sorcerer" not in data.get("classes", [])