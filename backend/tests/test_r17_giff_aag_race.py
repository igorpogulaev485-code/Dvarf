"""Giff AAG race migration: spec fields, upsert, single Alembic head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r17giff01_giff_aag_race.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r17giff01", MIGRATION)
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
        if "SELECT id FROM catalog_entries" in sql and "data" not in sql:
            slug = params["slug"]
            row = self.rows.get(slug)
            return _Result([{"id": row["id"]}] if row else [])
        if sql.strip().startswith("UPDATE catalog_entries"):
            slug = params["slug"]
            self.rows[slug].update(
                {
                    "name_ru": params["name_ru"],
                    "data": json.loads(params["data"]),
                    "is_active": params["is_active"],
                    "source": params["source"],
                }
            )
            return _Result([])
        if "INSERT INTO catalog_entries" in sql:
            self.rows[params["slug"]] = {
                "id": params["id"],
                "name_ru": params["name_ru"],
                "data": json.loads(params["data"]),
                "is_active": params["is_active"],
                "source": params["source"],
            }
            return _Result([])
        raise AssertionError(sql)


def test_giff_spec_matches_aag() -> None:
    mod = _load()
    race = mod.load_giff()
    assert race["slug"] == "giff"
    assert race["source"] == "aag"
    assert race["selectable"] is True
    assert race["speed"] == 30
    assert race["size"] == "medium"
    assert race["darkvision"] == 0
    assert race["ability_bonus_choices"]["preset"] == "tasha_flexible"
    assert race["weapon_proficiencies"] == ["Огнестрельное оружие"]
    assert race["languages"] == ["Общий"]
    assert race["languages_choose"] == 1
    ids = {row["id"] for row in race["trait_cards"]}
    assert ids == {"astral_spark", "firearms_mastery", "hippo_build"}
    assert race["racial_resources"][0]["id"] == "astral_spark"
    assert race["racial_resources"][0]["max_from"] == "proficiency_bonus"
    assert race["roll_bonuses"][0]["skills"] == ["athletics"]
    naming = mod.load_giff_naming()
    assert naming and naming.get("pools")


def test_upsert_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    mod.upsert_giff(conn)
    first = json.dumps(conn.rows["giff"]["data"], ensure_ascii=False, sort_keys=True)
    mod.upsert_giff(conn)
    second = json.dumps(conn.rows["giff"]["data"], ensure_ascii=False, sort_keys=True)
    assert first == second
    assert conn.rows["giff"]["is_active"] is True
    assert conn.rows["giff"]["data"]["naming"]["pools"]["company"]


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r17giff01"
    assert mod.down_revision == "r16aarak01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r18aasiv01"]
