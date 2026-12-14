"""Trait cards and racial resource pools: specs, patch, single Alembic head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14racecnt01_race_trait_cards_resources.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14racecnt01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class _Mappings:
    def __init__(self, rows: list[dict[str, Any]]):
        self._rows = rows

    def first(self) -> dict[str, Any] | None:
        return self._rows[0] if self._rows else None


class _Result:
    def __init__(self, rows: list[dict[str, Any]]):
        self._rows = rows

    def mappings(self) -> _Mappings:
        return _Mappings(self._rows)


class FakeConn:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> _Result:
        sql = str(statement)
        params = params or {}
        if "SELECT id, data FROM catalog_entries" in sql:
            row = self.rows.get(params["slug"])
            return _Result([{"id": row["id"], "data": row["data"]}] if row else [])
        if sql.strip().startswith("UPDATE catalog_entries"):
            slug = next(
                (key for key, row in self.rows.items() if row["id"] == params["id"]),
                None,
            )
            assert slug
            self.rows[slug]["data"] = json.loads(params["data"])
            return _Result([])
        raise AssertionError(sql)


def test_specs_have_cards_and_key_pools() -> None:
    mod = _load()
    patches = mod.load_patches()
    assert patches["lightfoot_halfling"]["trait_cards"]
    ids = [card["id"] for card in patches["lightfoot_halfling"]["trait_cards"]]
    assert ids[:3] == ["lucky", "brave", "halfling_nimbleness"]
    assert "relentless_endurance" in {
        row["id"] for row in patches["half_orc"]["racial_resources"]
    }
    assert {row["id"] for row in patches["harengon"]["racial_resources"]} == {
        "lucky_footwork",
        "rabbit_hop",
    }
    assert "hidden_step" in {row["id"] for row in patches["firbolg"]["racial_resources"]}
    assert "draconic_cry" in {row["id"] for row in patches["kobold"]["racial_resources"]}
    missing = [
        slug
        for slug, patch in patches.items()
        if not patch.get("trait_cards")
    ]
    assert missing == []


def test_patch_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    conn.rows["half_orc"] = {
        "id": "half-orc",
        "data": {"traits_text": "old", "speed": 30},
    }
    conn.rows["harengon"] = {
        "id": "harengon",
        "data": {
            "racial_resources": [
                {"id": "rabbit_hop", "name_ru": "Кроличий прыжок", "max_from": "proficiency_bonus", "reset": "long"}
            ]
        },
    }
    mod.apply_patches(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_patches(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert conn.rows["half_orc"]["data"]["speed"] == 30
    assert conn.rows["half_orc"]["data"]["trait_cards"]
    assert conn.rows["harengon"]["data"]["racial_resources"][0]["id"] == "lucky_footwork"


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r14racecnt01"
    assert mod.down_revision == "r13racecat01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14racechoice01"]
