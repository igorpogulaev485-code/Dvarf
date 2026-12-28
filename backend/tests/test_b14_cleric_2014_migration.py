"""cleric-data: Alembic b14cler01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent
MIGRATION = BACKEND / "alembic/versions/b14cler01_cleric_2014_class_data.py"
SPELLS_2014 = REPO / "frontend" / "public" / "spells-2014.json"
CLERIC_FEATURES = BACKEND / "data" / "classes" / "features" / "cleric_2014.json"

TCE_ADDITIONAL_CLERIC = (
    "aura_of_vitality",
    "aura_of_life",
    "spirit_shroud",
    "summon_celestial",
    "sunbeam",
    "sunburst",
    "circle_of_power",
    "death_ward",
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("b14cler01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)
    return mod


def test_migration_revision_chain():
    mod = _load_migration()
    assert mod.revision == "b14cler01"
    assert mod.down_revision == "b14barb01"


def test_alembic_single_head_is_b14art01():
    from alembic.config import Config
    from alembic.script import ScriptDirectory

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]


def _all_features(pack: dict) -> list[dict]:
    out: list[dict] = list(pack.get("features") or [])
    raw = pack.get("subclasses") or {}
    if isinstance(raw, dict):
        for feats in raw.values():
            if not isinstance(feats, list):
                continue
            for feat in feats:
                if isinstance(feat, dict):
                    out.append(feat)
    return out


def test_corona_of_light_has_no_limited_resource():
    pack = json.loads(CLERIC_FEATURES.read_text(encoding="utf-8"))
    corona = next(f for f in _all_features(pack) if f.get("id") == "corona_of_light")
    assert "resource" not in corona


def test_additional_cleric_spells_optional_feature():
    pack = json.loads(CLERIC_FEATURES.read_text(encoding="utf-8"))
    row = next(f for f in pack["features"] if f["id"] == "additional_cleric_spells")
    assert row["optional"] is True
    assert row["source_book"] == "tcoe"
    assert row["level"] == 1


def test_load_cleric_pack_validates_arcane_mastery_in_arcana_domain():
    mod = _load_migration()
    mod._load_cleric_pack()


@pytest.mark.parametrize("slug", TCE_ADDITIONAL_CLERIC)
def test_tce_additional_cleric_spell_catalog(slug: str) -> None:
    rows = {row["slug"]: row for row in json.loads(SPELLS_2014.read_text(encoding="utf-8"))}
    row = rows[slug]
    data = row["data"]
    assert "cleric" in data.get("tce_additional_classes", [])
    if slug in {"sunbeam", "sunburst"}:
        assert "cleric" in data["classes"]
    if slug in {
        "aura_of_vitality",
        "aura_of_life",
        "spirit_shroud",
        "summon_celestial",
        "death_ward",
        "circle_of_power",
    }:
        assert "cleric" not in data["classes"]