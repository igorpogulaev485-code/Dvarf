"""warlock-data: Alembic b14wlck01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
MIGRATION = BACKEND / "alembic/versions/b14wlck01_warlock_2014_class_data.py"
SPELLS_2014 = REPO / "frontend" / "public" / "spells-2014.json"
WARLOCK_FEATURES = BACKEND / "data" / "classes" / "features" / "warlock_2014.json"

TCE_ADDITIONAL_WARLOCK = (
    "mislead",
    "planar_binding",
    "teleportation_circle",
    "gate",
    "weird",
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14wlck01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14wlck01"
    assert mod.down_revision == "b14drui01"


def test_alembic_single_head_is_b14wlck01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14wlck01"]


def test_additional_warlock_spells_optional_feature():
    pack = json.loads(WARLOCK_FEATURES.read_text(encoding="utf-8"))
    row = next(f for f in pack["features"] if f["id"] == "additional_warlock_spells")
    assert row["optional"] is True
    assert row["source_book"] == "tcoe"
    assert row["level"] == 1


def test_eldritch_invocations_name_ru():
    pack = json.loads(WARLOCK_FEATURES.read_text(encoding="utf-8"))
    inv = next(f for f in pack["features"] if f["id"] == "eldritch_invocations")
    assert inv["name_ru"] == "Таинственные воззвания"


@pytest.mark.parametrize("slug", TCE_ADDITIONAL_WARLOCK)
def test_tce_additional_warlock_spell_catalog(slug: str) -> None:
    rows = {row["slug"]: row for row in json.loads(SPELLS_2014.read_text(encoding="utf-8"))}
    row = rows[slug]
    data = row["data"]
    assert "warlock" in data.get("tce_additional_classes", [])
    assert "warlock" not in data.get("classes", [])