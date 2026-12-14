"""Races 2014 catalog data migration: slugs, fields, idempotent upsert."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from typing import Any

from alembic.config import Config
from alembic.script import ScriptDirectory

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/r13racecat01_races2014_catalog_data.py"
)


def _load():
    spec = importlib.util.spec_from_file_location("r13racecat01", MIGRATION)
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
        if "SELECT id FROM catalog_entries" in sql:
            slug = params["slug"]
            row = self.rows.get(slug)
            return _Result([{"id": row["id"]}] if row else [])
        if sql.strip().startswith("UPDATE catalog_entries") and "SET is_active" in sql and "data" not in sql:
            slug = params["slug"]
            if slug in self.rows:
                self.rows[slug]["is_active"] = "is_active = true" in sql
            return _Result([])
        if sql.strip().startswith("UPDATE catalog_entries"):
            slug = params["slug"]
            self.rows[slug].update(
                {
                    "name_ru": params["name_ru"],
                    "data": json.loads(params["data"]),
                    "is_active": params["is_active"],
                    "parent_id": params["parent_id"],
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
                "parent_id": params["parent_id"],
                "source": params["source"],
            }
            return _Result([])
        raise AssertionError(sql)


def _seed_existing(conn: FakeConn, mod: Any) -> None:
    races = mod.load_touched_races()
    for slug, race in races.items():
        if slug in mod.INSERT_SLUGS:
            continue
        conn.rows[slug] = {
            "id": f"existing-{slug}",
            "name_ru": "old",
            "data": {"stale": True},
            "is_active": slug not in mod.ACTIVATE_SLUGS,
            "parent_id": None,
            "source": "old",
        }
        # parent rows referenced by new inserts
    for parent in ("dwarf", "elf", "gnome", "aasimar"):
        conn.rows.setdefault(
            parent,
            {
                "id": f"existing-{parent}",
                "name_ru": parent,
                "data": {},
                "is_active": True,
                "parent_id": None,
                "source": "phb",
            },
        )


def test_spec_fields_match_book_fixes() -> None:
    mod = _load()
    races = mod.load_touched_races()
    assert races["duergar"]["source"] == "scag"
    assert races["duergar"]["racial_spells"]
    assert "duergar_mpmm" in races["duergar"]["alternate_slugs"]
    assert "холод" not in (races["sea_elf"].get("damage_resistances") or [])
    assert races["sea_elf_mpmm"]["damage_resistances"] == ["холод"]
    fairy = [row["spell_slug"] for row in races["fairy"]["racial_spells"]]
    assert fairy == ["druidcraft", "faerie_fire", "enlarge_reduce"]
    assert races["genasi_earth"]["racial_spells"][0]["spell_slug"] == "blade_ward"
    assert len(races["genasi_earth"]["racial_spells"]) == 1
    assert races["genasi_water"]["racial_spells"][-1]["spell_slug"] == "water_walk"
    assert races["hexblood"]["name_ru"] == "Хексблад"
    assert races["aasimar_protector"]["selectable"] is True
    assert races["aasimar_protector"]["ability_bonuses"]["wis"] == 1
    assert races["dragonborn_ravenite_egw"]["darkvision"] == 60
    assert races["tiefling_feral"]["damage_resistances"] == ["огонь"]
    assert races["mark_of_detection"]["racial_spells"][0]["casting_ability"] == "int"
    innate = [
        row["spell_slug"]
        for row in races["mark_of_scribing"]["racial_spells"]
        if row.get("grant") == "innate"
    ]
    assert "magic_mouth" in innate
    assert "illusory_script" not in innate
    assert races["half_elf_wood"]["speed"] == 30
    assert races["dhampir"]["skill_choices"]["count"] == 2
    assert races["rock_gnome"]["tool_proficiencies"] == ["Инструменты жестянщика"]


def test_upsert_is_idempotent_and_inserts_versions() -> None:
    mod = _load()
    conn = FakeConn()
    _seed_existing(conn, mod)
    mod.apply_catalog(conn)
    first = json.dumps({slug: conn.rows[slug]["data"] for slug in sorted(conn.rows)}, ensure_ascii=False)
    mod.apply_catalog(conn)
    second = json.dumps({slug: conn.rows[slug]["data"] for slug in sorted(conn.rows)}, ensure_ascii=False)
    assert first == second
    for slug in mod.INSERT_SLUGS:
        assert slug in conn.rows
        assert conn.rows[slug]["is_active"] is True
    for slug in mod.ACTIVATE_SLUGS:
        assert conn.rows[slug]["is_active"] is True
    assert conn.rows["duergar"]["data"]["source"] == "scag"
    assert conn.rows["duergar_mpmm"]["parent_id"] == "existing-dwarf"
    assert conn.rows["aasimar_vgtm"]["id"] == mod.race_entry_id("aasimar_vgtm")


def test_revision_is_single_head() -> None:
    mod = _load()
    assert mod.revision == "r13racecat01"
    assert mod.down_revision == "k19lrcxbow01"
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    script = ScriptDirectory.from_config(cfg)
    heads = script.get_heads()
    assert heads == ["r14racechoice01"]
