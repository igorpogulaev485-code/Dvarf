"""Yuan-ti Animal Friendship uses=unlimited migration."""

from __future__ import annotations

import importlib.util
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14yuanuses01_yuan_ti_animal_friendship_uses.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14yuanuses01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_patch_sets_unlimited_and_is_idempotent() -> None:
    mod = _load()
    data = {
        "racial_spells": [
            {"id": "poison_spray", "name_ru": "Ядовитые брызги"},
            {"id": "animal_friendship", "name_ru": "Дружба с животными", "notes_ru": "только змеи"},
        ]
    }
    patched = mod._patch_spells(data)
    friendship = next(row for row in patched["racial_spells"] if row["id"] == "animal_friendship")
    assert friendship["uses"] == "unlimited"
    assert friendship["notes_ru"] == "только змеи"
    again = mod._patch_spells(patched)
    assert again is patched


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r14yuanuses01"
    assert mod.down_revision == "r14racecnt01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14racechoice01"]
