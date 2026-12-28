"""artificer-data: Alembic b14art01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = BACKEND / "alembic/versions/b14art01_artificer_2014_class_data.py"
REPO = BACKEND.parent


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14art01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14art01"
    assert mod.down_revision == "b14wiz01"


def test_alembic_single_head_is_b14art01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]


def _feat_index(features: list) -> dict:
    out: dict = {}
    for f in features:
        out[f["id"]] = f
        nested = f.get("features")
        if isinstance(nested, list):
            out.update(_feat_index(nested))
    return out


def test_artificer_pack_infuse_and_spell_storing():
    path = REPO / "backend/data/classes/features/artificer_2014.json"
    payload = json.loads(path.read_text(encoding="utf-8"))
    feats = _feat_index(payload["features"])
    for sub_feats in (payload.get("subclasses") or {}).values():
        feats.update(_feat_index(sub_feats))
    assert feats["infuse_item"]["name_ru"] == "Инфузирование предмета"
    assert feats["spell_storing_item"]["resource"]["uses_from"] == "twice_ability_modifier_min_2"
    assert feats["arcane_jolt"]["resource"]["uses_from"] == "ability_modifier"