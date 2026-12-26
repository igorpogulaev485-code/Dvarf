"""wizard-data: Alembic b14wiz01 (chain) / head b14art01 and feature pack invariants."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory

BACKEND = Path(__file__).resolve().parents[1]
MIGRATION = BACKEND / "alembic/versions/b14wiz01_wizard_2014_class_data.py"
REPO = BACKEND.parent

TCE_ADDITIONAL_WIZARD = (
    "booming_blade",
    "green_flame_blade",
    "lightning_lure",
    "mind_sliver",
    "sword_burst",
    "tasha_s_caustic_brew",
    "augury",
    "enhance_ability",
    "tasha_s_mind_whip",
    "intellect_fortress",
    "speak_with_dead",
    "spirit_shroud",
    "summon_fey",
    "summon_shadowspawn",
    "summon_undead",
    "divination",
    "summon_aberration",
    "summon_construct",
    "summon_elemental",
    "summon_fiend",
    "tasha_s_otherworldly_guise",
    "dream_of_the_blue_veil",
    "blade_of_disaster",
)


def test_migration_module_invariants() -> None:
    spec = importlib.util.spec_from_file_location("b14wiz01", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)
    assert mod.revision == "b14wiz01"
    assert mod.down_revision == "b14wlck01"
    assert len(mod.TCE_ADDITIONAL_WIZARD_SPELL_SLUGS) == 23


def test_alembic_single_head_is_b14art01():
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]


def test_wizard_pack_has_additional_spells_feature() -> None:
    path = REPO / "backend/data/classes/features/wizard_2014.json"
    payload = json.loads(path.read_text(encoding="utf-8"))
    feats = {f["id"]: f for f in payload.get("features", [])}
    add = feats["additional_wizard_spells"]
    assert add.get("optional") is True
    assert add.get("source_book") == "tcoe"


@pytest.mark.parametrize("slug", TCE_ADDITIONAL_WIZARD)
def test_tce_additional_wizard_spell_catalog(slug: str) -> None:
    path = REPO / "frontend/public/spells-2014.json"
    root = json.loads(path.read_text(encoding="utf-8"))
    spells = root["spells"] if isinstance(root, dict) else root
    row = next(s for s in spells if s.get("slug") == slug)
    data = row.get("data", row)
    assert "wizard" in data.get("tce_additional_classes", [])