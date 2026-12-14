"""Background wallet coins: silver, platinum, Dimir second guild, one head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/b14bggold01_background_wallet_coins.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("b14bggold01", MIGRATION)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


class FakeConn:
    def __init__(self) -> None:
        self.rows: dict[str, dict[str, Any]] = {}

    def execute(self, statement: Any, params: dict[str, Any] | None = None) -> None:
        params = params or {}
        sql = str(statement)
        if sql.strip().startswith("UPDATE catalog_entries"):
            self.rows[params["slug"]] = json.loads(params["data"])
            return
        raise AssertionError(sql)


def test_wallet_spec() -> None:
    rows = _load().load_wallet_backgrounds()
    haunted = rows["haunted-one"]["data"]["starting_equipment"][0]
    assert haunted["coinsSp"] == 1
    orzhov = rows["orzhov-representative"]["data"]["starting_equipment"][0]
    assert orzhov["coinsPp"] == 1
    grants = rows["dimir-operative"]["data"]["equipment_or_choices"][0]["grantsByOption"]
    assert grants["Легионер Боросов"]["coinsGp"] == 2
    assert grants["Представитель Орзовов"]["coinsPp"] == 1
    assert grants["Агент Голгари"]["equipment_or_choices"][0]["options"] == [
        "Питомец жук",
        "Паук",
    ]


def test_migration_rewrites_three_rows_and_is_idempotent() -> None:
    mod = _load()
    conn = FakeConn()
    mod.apply_catalog(conn)
    first = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    mod.apply_catalog(conn)
    second = json.dumps(conn.rows, ensure_ascii=False, sort_keys=True)
    assert first == second
    assert set(conn.rows) == set(mod.SLUGS)
    assert conn.rows["haunted-one"]["starting_equipment"][0]["coinsSp"] == 1


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "b14bggold01"
    assert mod.down_revision == "b14bgvar01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["r14tiefscag01"]
