"""SCAG tiefling heritage choices: catalog fields and one Alembic head."""

from __future__ import annotations

import importlib.util
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14tiefscag01_tiefling_scag_variants.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14tiefscag01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_tiefling_rows_carry_scag_heritage_choices() -> None:
    races = _load().load_touched_races()
    for slug in ("tiefling", "tiefling_feral"):
        choices = races[slug]["legacy_trait_choices"]
        assert [row["id"] for row in choices] == [
            "infernal_legacy",
            "devils_tongue",
            "hellfire",
            "winged",
        ]
        tongue = next(row for row in choices if row["id"] == "devils_tongue")
        assert [spell["spell_slug"] for spell in tongue["racial_spells"]] == [
            "vicious_mockery",
            "charm_person",
            "enthrall",
        ]
        hellfire = next(row for row in choices if row["id"] == "hellfire")
        assert [spell["spell_slug"] for spell in hellfire["racial_spells"]] == [
            "thaumaturgy",
            "burning_hands",
            "darkness",
        ]
        winged = next(row for row in choices if row["id"] == "winged")
        assert winged["racial_spells"] == []
        assert winged["movement"]["fly"] == 30
        assert winged["fly_armor_gate"] == "heavy"
    assert races["tiefling"]["ability_bonuses"] == {"cha": 2, "int": 1}
    assert races["tiefling_feral"]["ability_bonuses"] == {"dex": 2, "int": 1}
    assert races["tiefling"]["legacy_trait_label_ru"] == "Вариант наследия"


def test_revision_follows_race_immunities() -> None:
    mod = _load()
    assert mod.revision == "r14tiefscag01"
    assert mod.down_revision == "r14raceimm01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14tiefscag01"]
