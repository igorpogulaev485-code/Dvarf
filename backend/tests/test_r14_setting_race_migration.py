"""Setting-race catalog migration: slugs, fields, one Alembic head."""

from __future__ import annotations

import importlib.util
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14setrace01_setting_race_catalog.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14setrace01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_setting_race_specs_have_required_fields() -> None:
    races = _load().load_touched_races()
    assert races["kalashtar"]["languages"] == ["Общий", "Квори"]
    assert races["locathah"]["darkvision"] == 0
    assert races["locathah"]["languages"] == ["Общий", "Акван"]
    assert races["locathah"]["skill_proficiencies"] == ["athletics", "perception"]
    assert races["grung"]["skill_proficiencies"] == ["perception"]
    assert races["verdan"]["languages"] == ["Общий", "Гоблинский"]
    assert races["kender"]["skill_choices"]["count"] == 1
    assert races["vedalken"]["skill_choices"]["count"] == 1
    assert races["vedalken"]["tool_choices"]["count"] == 1
    choices = {row["id"] for row in races["simic_hybrid"]["variable_trait_choices"]}
    assert choices == {"grappling_appendages", "nimble_climber", "underwater_adaptation"}
    assert races["leonin"]["racial_resources"][0]["id"] == "daunting_roar"
    satyr_tools = races["satyr"]["tool_choices"]
    assert satyr_tools["count"] == 1
    assert "Лютня" in satyr_tools["from"]
    assert races["satyr"]["skill_proficiencies"] == ["performance", "persuasion"]


def test_setting_race_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r14setrace01"
    assert mod.down_revision == "b14bgcat01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["b14feattext01"]
