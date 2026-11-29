"""TCE Additional Druid Spells — catalog tags + optional feature."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory

REPO = Path(__file__).resolve().parents[2]
SPELLS_2014 = REPO / "frontend" / "public" / "spells-2014.json"
DRUID_FEATURES = REPO / "backend" / "data" / "classes" / "features" / "druid_2014.json"
BACKEND = REPO / "backend"

TCE_ADDITIONAL_DRUID = (
    "protection_from_evil_and_good",
    "augury",
    "continual_flame",
    "aura_of_vitality",
    "elemental_weapon",
    "revivify",
    "speak_with_dead",
    "divination",
    "fire_shield",
    "contagion",
)


@pytest.mark.parametrize("slug", TCE_ADDITIONAL_DRUID)
def test_tce_additional_druid_spell_has_druid_class(slug: str) -> None:
    rows = {row["slug"]: row for row in json.loads(SPELLS_2014.read_text(encoding="utf-8"))}
    row = rows[slug]
    classes = row["data"]["classes"]
    assert "druid" in classes
    assert "druid" in row["data"].get("tce_additional_classes", [])


def test_revivify_is_druid_and_cleric() -> None:
    rows = {row["slug"]: row for row in json.loads(SPELLS_2014.read_text(encoding="utf-8"))}
    classes = rows["revivify"]["data"]["classes"]
    assert set(classes) >= {"druid", "cleric", "paladin", "artificer"}


def test_additional_druid_spells_optional_feature() -> None:
    pack = json.loads(DRUID_FEATURES.read_text(encoding="utf-8"))
    row = next(f for f in pack["features"] if f["id"] == "additional_druid_spells")
    assert row["optional"] is True
    assert row["source_book"] == "tcoe"
    assert row["level"] == 1
    assert "Revivify" in row["summary_ru"] or "revivify" in row["summary_ru"].lower()


def test_alembic_head_includes_k20() -> None:
    path = REPO / "backend" / "alembic" / "versions" / "k20druidtce01_tce_additional_druid_spells.py"
    assert path.is_file()
    text = path.read_text(encoding="utf-8")
    assert 'revision: str = "k20druidtce01"' in text
    assert "k19lrcxbow01" in text

    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["k20druidtce01"]
    tip = script.get_revision("k20druidtce01")
    assert tip is not None
    assert tip.down_revision == "k19lrcxbow01"
