"""Aasimar VGtM catalog upsert: heal text, selectable forks, single Alembic head."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r18aasiv01_aasimar_volo_heal_combat.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r18aasiv01", MIGRATION)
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
        if "SELECT id, data FROM catalog_entries" in sql:
            slug = params["slug"]
            row = self.rows.get(slug)
            if not row:
                return _Result([])
            return _Result([{"id": row["id"], "data": row["data"]}])
        if sql.strip().startswith("UPDATE catalog_entries") and "name_ru" in sql:
            slug = params["slug"]
            self.rows[slug].update(
                {
                    "name_ru": params["name_ru"],
                    "data": json.loads(params["data"]),
                    "is_active": params["is_active"],
                    "source": params["source"],
                    "parent_id": params.get("parent_id"),
                }
            )
            return _Result([])
        if "SET is_active = true" in sql:
            slug = params["slug"]
            if slug in self.rows:
                self.rows[slug]["is_active"] = True
            return _Result([])
        if "SET data = CAST(:data AS jsonb)" in sql and "name_ru" not in sql:
            target = None
            for row in self.rows.values():
                if str(row["id"]) == str(params["id"]):
                    target = row
                    break
            assert target is not None
            target["data"] = json.loads(params["data"])
            return _Result([])
        if "INSERT INTO catalog_entries" in sql:
            self.rows[params["slug"]] = {
                "id": params["id"],
                "name_ru": params["name_ru"],
                "data": json.loads(params["data"]),
                "is_active": params["is_active"],
                "source": params["source"],
                "parent_id": params.get("parent_id"),
            }
            return _Result([])
        raise AssertionError(sql)


def test_spec_vgtm_heal_and_branches() -> None:
    mod = _load()
    races = mod.load_touched_races()
    assert set(races) == set(mod.SLUGS)
    protector = races["aasimar_protector"]
    assert protector["ability_bonuses"]["cha"] == 2
    assert protector["ability_bonuses"]["wis"] == 1
    assert "ability_bonus_choices" not in protector
    healing = next(c for c in protector["trait_cards"] if c["id"] == "healing_hands")
    assert "уровн" in healing["summary_ru"].lower()
    assert any(r["id"] == "radiant_soul" for r in protector["racial_resources"])
    assert races["aasimar_vgtm"]["selectable"] is True
    assert races["aasimar_vgtm"]["subrace_required"] is True
    mpmm = races["aasimar"]
    assert mpmm["ability_bonus_choices"]["preset"] == "tasha_flexible"
    assert any(r["id"] == "celestial_revelation" for r in mpmm["racial_resources"])


def test_apply_activates_hidden_vgtm() -> None:
    mod = _load()
    conn = FakeConn()
    # Historical b08 state: forks present but inactive / selectable false.
    for slug in ("aasimar_protector", "aasimar_scourge", "aasimar_fallen", "aasimar_vgtm"):
        conn.rows[slug] = {
            "id": mod.race_entry_id(slug),
            "name_ru": slug,
            "data": {"slug": slug, "selectable": False},
            "is_active": False,
            "source": "vgtm",
            "parent_id": None,
        }
    mod.apply_catalog(conn)
    for slug in mod.SLUGS:
        assert slug in conn.rows
        assert conn.rows[slug]["is_active"] is True
        assert conn.rows[slug]["data"].get("selectable") is True
    assert "уровн" in json.dumps(conn.rows["aasimar_protector"]["data"], ensure_ascii=False).lower()


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r18aasiv01"
    assert mod.down_revision == "r17giff01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    assert script.get_heads() == ["v2appear01"]
