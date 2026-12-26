"""barbarian-data: Alembic b14barb01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
from pathlib import Path

import sqlalchemy as sa

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = (
    BACKEND
    / "alembic/versions/b14barb01_barbarian_2014_class_data.py"
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14barb01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14barb01"
    assert mod.down_revision == "r18aasiv01"


def test_alembic_single_head_is_b14barb01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14barb01"]
    ancestor_ids = {
        rev.revision for rev in script.walk_revisions(base="base", head="b14barb01")
    }
    assert "r18aasiv01" in ancestor_ids
    assert "b14barb01" in ancestor_ids


def test_barbarian_json_rage_unlimited_from_level_20():
    import json

    path = BACKEND / "data/classes/features/barbarian_2014.json"
    payload = json.loads(path.read_text(encoding="utf-8"))
    rage = next(f for f in payload["features"] if f["id"] == "rage")
    assert rage["resource"]["unlimited_from_level"] == 20