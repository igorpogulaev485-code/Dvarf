"""paladin-data: Alembic b14pald01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
MIGRATION = BACKEND / "alembic/versions/b14pald01_paladin_2014_class_data.py"
SPELLS_2014 = REPO / "frontend" / "public" / "spells-2014.json"
PALADIN_FEATURES = BACKEND / "data/classes/features/paladin_2014.json"

TCE_ADDITIONAL_PALADIN = (
    "spirit_shroud",
    "summon_celestial",
    "gentle_repose",
    "prayer_of_healing",
    "warding_bond",
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14pald01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14pald01"
    assert mod.down_revision == "b14cler01"


def test_alembic_single_head_is_b14pald01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14pald01"]


def test_additional_paladin_spells_optional_feature():
    pack = json.loads(PALADIN_FEATURES.read_text(encoding="utf-8"))
    row = next(f for f in pack["features"] if f["id"] == "additional_paladin_spells")
    assert row["optional"] is True
    assert row["source_book"] == "tcoe"
    assert row["level"] == 1


def test_aura_improvements_removed():
    pack = json.loads(PALADIN_FEATURES.read_text(encoding="utf-8"))
    assert not any(f.get("id") == "aura_improvements" for f in pack["features"])


@pytest.mark.parametrize("slug", TCE_ADDITIONAL_PALADIN)
def test_tce_paladin_spell_gated_in_catalog(slug: str):
    spells = json.loads(SPELLS_2014.read_text(encoding="utf-8"))
    row = next(s for s in spells if s.get("slug") == slug)
    data = row["data"]
    classes = data.get("classes") or []
    tce = data.get("tce_additional_classes") or []
    assert "paladin" not in classes
    assert "paladin" in tce