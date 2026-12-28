"""names-texts-low: Alembic b14text01 and JSON invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = (
    BACKEND / "alembic/versions/b14text01_classes2014_names_texts_low.py"
)
DATA = BACKEND / "data/classes/features"


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14text01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14text01"
    assert mod.down_revision == "b14bard01"


def test_alembic_single_head_is_b14text01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]


def test_wizard_school_features_use_master_prefix():
    payload = json.loads((DATA / "wizard_2014.json").read_text(encoding="utf-8"))
    abj = payload["subclasses"]["school_of_abjuration"]
    master = next(f for f in abj if "огражд" in (f.get("name_ru") or ""))
    assert master["name_ru"].startswith("Мастер ")


def test_no_feat_coming_soon_in_wave_class_packs():
    for slug in (
        "barbarian",
        "cleric",
        "monk",
        "paladin",
        "wizard",
        "bard",
        "sorcerer",
        "druid",
        "warlock",
        "artificer",
    ):
        raw = (DATA / f"{slug}_2014.json").read_text(encoding="utf-8")
        assert "feat_coming_soon" not in raw, slug


def test_cleric_nature_master_ru_text():
    payload = json.loads((DATA / "cleric_2014.json").read_text(encoding="utf-8"))
    nature = payload["subclasses"]["nature_domain"]
    master = next(f for f in nature if f["id"] == "master_of_nature")
    assert master["name_ru"] == "Мастер природы"
    assert "устно" in master["summary_ru"]
    assert "телепатически" not in master["summary_ru"]