"""monk-data: Alembic b14monk01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
MIGRATION = BACKEND / "alembic/versions/b14monk01_monk_2014_class_data.py"
MONK_FEATURES = BACKEND / "data/classes/features/monk_2014.json"
MONK_FRONT = REPO / "frontend/src/shared/dnd/data/monk_2014.json"


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14monk01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14monk01"
    assert mod.down_revision == "b14pald01"


def test_alembic_single_head_is_b14wlck01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14wlck01"]


def test_frontend_backend_monk_pack_identical():
    assert MONK_FRONT.read_text(encoding="utf-8") == MONK_FEATURES.read_text(encoding="utf-8")


def test_breath_of_winter_discipline_exists():
    text = (REPO / "frontend/src/shared/dnd/monkElementalDisciplines.ts").read_text(encoding="utf-8")
    assert "breath_of_winter" in text


def test_drunkards_luck_costs_two_ki():
    pack = json.loads(MONK_FEATURES.read_text(encoding="utf-8"))
    drunk = next(
        f
        for f in pack["subclasses"]["way_of_the_drunken_master"]
        if f["id"] == "drunkards_luck"
    )
    assert drunk["resource"]["linked_spend"]["amount"] == 2