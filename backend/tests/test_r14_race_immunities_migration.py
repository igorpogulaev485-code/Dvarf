"""Race immunity fields: grung, warforged, idempotent patch, one Alembic head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r14raceimm01_race_immunities.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r14raceimm01", MIGRATION)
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


def test_specs_have_book_immunities() -> None:
    patches = _load().load_patches()
    assert patches["grung"]["damage_immunities"] == ["яд"]
    assert patches["grung"]["condition_immunities"] == ["отравленный"]
    assert patches["warforged"]["condition_immunities"] == ["болезнь"]
    assert "damage_immunities" not in patches["warforged"]


def test_patch_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    conn.rows["grung"] = {
        "id": "grung",
        "data": {"traits_text": "Иммунитет к яду", "speed": 25},
    }
    conn.rows["warforged"] = {
        "id": "warforged",
        "data": {"damage_resistances": ["яд"], "speed": 30},
    }
    mod.apply_patches(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_patches(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert conn.rows["grung"]["data"]["speed"] == 25
    assert conn.rows["grung"]["data"]["damage_immunities"] == ["яд"]
    assert conn.rows["warforged"]["data"]["damage_resistances"] == ["яд"]
    assert conn.rows["warforged"]["data"]["condition_immunities"] == ["болезнь"]


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r14raceimm01"
    assert mod.down_revision == "b14featch01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14tiefscag01"]
