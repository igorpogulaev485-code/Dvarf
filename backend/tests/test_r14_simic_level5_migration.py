"""Simic Hybrid level-5 animal enhancement catalog migration."""

from __future__ import annotations

import importlib.util
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14simic5lv_simic_level5_enhancement.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14simic5lv", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_simic_hybrid_enhancement_lists_match_book() -> None:
    race = _load().load_simic_hybrid()
    level1 = [row["id"] for row in race["variable_trait_choices"]]
    level5 = [row["id"] for row in race["variable_trait_choices_level5"]]
    assert level1 == ["manta_glide", "nimble_climber", "underwater_adaptation"]
    assert level5 == [
        "manta_glide",
        "nimble_climber",
        "underwater_adaptation",
        "grappling_appendages",
        "carapace",
        "acid_spit",
    ]
    climber = next(row for row in race["variable_trait_choices"] if row["id"] == "nimble_climber")
    swim = next(
        row for row in race["variable_trait_choices"] if row["id"] == "underwater_adaptation"
    )
    assert climber["movement"]["climb"] == "walk"
    assert swim["movement"]["swim"] == "walk"


def test_simic_level5_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r14simic5lv"
    assert mod.down_revision == "r14tiefscag01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r15firblg01"]
