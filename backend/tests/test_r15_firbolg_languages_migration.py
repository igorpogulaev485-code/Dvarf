"""Firbolg catalog languages migration."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r15firblg01_firbolg_racial_languages.py"
)
SPEC = Path(__file__).resolve().parents[1] / "data/races/mpmm_race_catalog_spec.json"
PHB = Path(__file__).resolve().parents[1] / "data/races/phb2014_race_catalog_spec.json"


def _load():
    spec = importlib.util.spec_from_file_location("r15firblg01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_firbolg_catalog_grants_giant() -> None:
    race = _load().load_firbolg()
    assert race["languages"] == ["Общий", "Эльфийский", "Великаний"]
    assert race["languages_choose"] == 1
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    row = next(item for item in spec["races"] if item["slug"] == "firbolg")
    assert row["languages"] == race["languages"]


def test_phb_races_keep_racial_languages() -> None:
    races = {
        row["slug"]: row
        for row in json.loads(PHB.read_text(encoding="utf-8"))["races"]
    }
    assert races["dwarf"]["languages"] == ["Общий", "Дварфийский"]
    assert races["elf"]["languages"] == ["Общий", "Эльфийский"]
    assert races["halfling"]["languages"] == ["Общий", "Полуросликов"]
    assert races["half_orc"]["languages"] == ["Общий", "Орочий"]


def test_firbolg_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r15firblg01"
    assert mod.down_revision == "b14fact01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r15firblg01"]
