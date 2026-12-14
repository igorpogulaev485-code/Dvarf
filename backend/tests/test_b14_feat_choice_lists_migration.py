"""Feat choice-list migration: split picks, styles, moon labels, one head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/b14featch01_feat_choice_lists.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("b14featch01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class FakeConn:
    def __init__(self) -> None:
        self.updates: list[dict[str, str]] = []

    def execute(self, _statement: object, params: dict[str, str]) -> None:
        self.updates.append(params)


def test_choice_list_payloads() -> None:
    rows = _load().load_choice_feats()
    tool = rows["artificer_initiate"]["data"]["choices"][0]
    assert tool["skill_count"] == 0
    assert tool["tool_count"] == 1
    assert rows["eldritch_adept"]["data"]["choices"][0]["label_ru"] == "Воззвание колдуна"
    styles = [opt["id"] for opt in rows["fighting_initiate"]["data"]["choices"][0]["options"]]
    assert "unarmed_fighting" in styles
    assert "blind_fighting" in styles
    assert len(styles) == 11
    expert = next(
        choice
        for choice in rows["skill_expert"]["data"]["choices"]
        if choice["id"] == "proficiencies"
    )
    assert expert["skill_count"] == 1
    assert expert["tool_count"] == 0
    moon = rows["initiate_of_high_sorcery"]["data"]["choices"][0]["options"][0]["label_ru"]
    assert "Диссонирующий шёпот" in moon
    assert "dissonant" not in moon


def test_migration_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    mod.apply_choice_lists(conn)
    first = json.dumps(conn.updates, ensure_ascii=False, sort_keys=True)
    conn.updates.clear()
    mod.apply_choice_lists(conn)
    second = json.dumps(conn.updates, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert len(conn.updates) == 5


def test_revision_follows_background_feat_names() -> None:
    mod = _load()
    assert mod.revision == "b14featch01"
    assert mod.down_revision == "b14feattext01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14tiefscag01"]
