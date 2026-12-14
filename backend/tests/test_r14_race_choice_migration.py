"""Race create-choice migration: slugs, fields, one Alembic head."""

from __future__ import annotations

import importlib.util
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14racechoice01_race_create_choices.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14racechoice01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_choice_specs_have_required_fields() -> None:
    mod = _load()
    races = mod.load_touched_races()
    high = races["half_elf_high"]
    choices = high["legacy_trait_choices"]
    assert [row["id"] for row in choices] == ["elf_weapon_training", "wizard_cantrip"]
    assert "weapon_proficiencies" not in high
    assert high["spell_choices"][0]["id"] == "wizard_cantrip"
    tools = races["warforged"]["tool_choices"]
    assert tools["count"] == 1
    assert "Инструменты кузнеца" in tools["from"]


def test_single_alembic_head_is_choice_revision() -> None:
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    heads = script.get_heads()
    assert heads == ["r14racechoice01"]
    rev = ScriptDirectory.from_config(
        Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    ).get_revision("r14racechoice01")
    assert rev is not None
    assert rev.down_revision == "r14yuanuses01"
