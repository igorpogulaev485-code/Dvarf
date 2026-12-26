"""bard-data: Alembic b14bard01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = BACKEND / "alembic/versions/b14bard01_bard_2014_class_data.py"
REPO = BACKEND.parent


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14bard01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14bard01"
    assert mod.down_revision == "b14art01"


def test_alembic_single_head_is_b14text01_after_names_slice():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]


def test_bard_pack_has_expertise_skills_only():
    raw = json.loads(
        (REPO / "frontend/src/shared/dnd/data/bard_2014.json").read_text(encoding="utf-8"),
    )
    for fid in ("expertise_bard_3", "expertise_bard_10"):
        feat = next(f for f in raw["features"] if f["id"] == fid)
        assert feat["choice"]["options_from"] == "expertise_skills"


def test_asi_options_use_feat_not_coming_soon():
    raw = json.loads(
        (REPO / "frontend/src/shared/dnd/data/bard_2014.json").read_text(encoding="utf-8"),
    )
    for feat in raw["features"]:
        choice = feat.get("choice")
        if not choice or not choice.get("id", "").startswith("asi_"):
            continue
        assert "feat_coming_soon" not in (choice.get("options") or [])
        assert "feat" in (choice.get("options") or [])